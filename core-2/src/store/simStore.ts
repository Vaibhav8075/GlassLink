import { create } from "zustand";
import { buildPacket } from "../protocol/protocol";
import { StreamParser } from "../protocol/streamParser";
import type { ParsedPacket } from "../protocol/types";

export interface LogEntry {
  id: string;
  timestamp: string;
  direction: "app→device" | "device→app";
  hex: string;
  interpretation: string;
  isError: boolean;
}

export interface DeviceState {
  battery: number;
  charging: boolean;
  worn: boolean;
  ledBrightness: "low" | "medium" | "high" | null;
  lastActions: string[];
  latestPhoto: string | null; // "photo_only" | "photo_hd_upload"
}

export interface SimulatorStore {
  device: DeviceState;
  chaosMode: boolean;
  log: LogEntry[];

  // app → device
  sendSetLED: (level: "low" | "medium" | "high") => void;
  sendSyncTime: () => void;
  sendTakePhoto: (mode: "photo_only" | "photo_hd_upload") => void;

  // device → app
  deviceTakePhoto: () => void;
  deviceNod: () => void;
  deviceToggleCharging: () => void;
  deviceDrainBattery: () => void;
  deviceSendActionSync: () => void;

  setChaosMode: (on: boolean) => void;
  clearLog: () => void;
}

// stream parsers — one per direction
const appParser = new StreamParser();
const deviceParser = new StreamParser();

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join(" ");
}

function nowTs(): string {
  return new Date().toLocaleTimeString("en-US", { hour12: false });
}

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

/**
 * Apply chaos: randomly corrupt ~10% of packets.
 * Modes: flip random byte, truncate, bad CRC (overwrite last byte).
 */
function maybeCorrupt(raw: Uint8Array): Uint8Array {
  if (Math.random() > 0.1) return raw;
  const copy = new Uint8Array(raw);
  const mode = Math.floor(Math.random() * 3);
  if (mode === 0) {
    // flip a random byte (avoid header bytes to keep it findable)
    const idx = 2 + Math.floor(Math.random() * (copy.length - 2));
    copy[idx] ^= 0b10101010;
  } else if (mode === 1) {
    // truncate — return first ~60% of the packet
    return copy.slice(0, Math.max(3, Math.floor(copy.length * 0.6)));
  } else {
    // bad CRC
    copy[copy.length - 1] = (copy[copy.length - 1] + 1) & 0xff;
  }
  return copy;
}

export const useSimStore = create<SimulatorStore>((set, get) => {
  // Process outgoing app→device packet through stream parser
  function dispatchToDevice(raw: Uint8Array) {
    const { chaosMode } = get();
    const bytes = chaosMode ? maybeCorrupt(raw) : raw;
    const results = deviceParser.feed(bytes);

    const entries: LogEntry[] = [];

    if (results.length === 0 && bytes.length > 0) {
      entries.push({
        id: uid(),
        timestamp: nowTs(),
        direction: "app→device",
        hex: toHex(bytes),
        interpretation: chaosMode
          ? "⚡ Chaos: packet swallowed (truncated/corrupt)"
          : "Parse error",
        isError: true,
      });
    }

    for (const r of results) {
      entries.push({
        id: uid(),
        timestamp: nowTs(),
        direction: "app→device",
        hex: toHex(r.rawBytes),
        interpretation: r.interpretation,
        isError: !r.packet.crcValid,
      });
    }

    if (entries.length > 0) {
      set((s) => ({ log: [...s.log, ...entries] }));
    }
  }

  // Process outgoing device→app packet
  function dispatchToApp(raw: Uint8Array) {
    const { chaosMode } = get();
    const bytes = chaosMode ? maybeCorrupt(raw) : raw;
    const results = appParser.feed(bytes);

    const entries: LogEntry[] = [];

    if (results.length === 0 && bytes.length > 0) {
      entries.push({
        id: uid(),
        timestamp: nowTs(),
        direction: "device→app",
        hex: toHex(bytes),
        interpretation: chaosMode
          ? "⚡ Chaos: packet dropped"
          : "Parse error",
        isError: true,
      });
    }

    for (const r of results) {
      // Apply state changes based on what device sent
      applyDevicePacket(r.packet);

      entries.push({
        id: uid(),
        timestamp: nowTs(),
        direction: "device→app",
        hex: toHex(r.rawBytes),
        interpretation: r.interpretation,
        isError: !r.packet.crcValid,
      });
    }

    if (entries.length > 0) {
      set((s) => ({ log: [...s.log, ...entries] }));
    }
  }

  function applyDevicePacket(packet: ParsedPacket) {
    if (!packet.crcValid) return;
    const d = packet.data;

    switch (packet.cmd) {
      case 0x53: // Charging status
        if (d.length >= 2) {
          set((s) => ({
            device: { ...s.device, charging: d[0] === 0x01, battery: d[1] },
          }));
        }
        break;

      case 0x45: // Action sync
        if (d.length >= 9) {
          const flags = ["photo","recording","mic","vol+","vol-","nod","shake","music","worn"];
          const active = flags.filter((_, i) => d[i] === 0x01);
          set((s) => ({
            device: { ...s.device, lastActions: active, worn: d[8] === 0x01 },
          }));
        }
        break;

      case 0x17: // Battery reply
        if (d.length >= 2) {
          set((s) => ({
            device: { ...s.device, battery: d[0], charging: d[1] === 0x01 },
          }));
        }
        break;

      case 0x22: // photo taken
        set((s) => ({
          device: {
            ...s.device,
            latestPhoto: d[0] === 0x31 ? "photo_hd_upload" : "photo_only",
          },
        }));
        break;
    }
  }

  // Handle app→device LED commands updating local device display state
  function applyAppPacket(raw: Uint8Array) {
    // just parse locally for state — no need for stream parser here
    // (app sends complete packets directly)
    const cmd = raw[4];
    const data = raw.slice(5, raw.length - 1);
    if (cmd === 0x01) {
      const levelMap: Record<number, "low" | "medium" | "high"> = {
        0x30: "low", 0x31: "medium", 0x32: "high",
      };
      const level = levelMap[data[0]];
      if (level) {
        set((s) => ({ device: { ...s.device, ledBrightness: level } }));
      }
    }
  }

  return {
    device: {
      battery: 75,
      charging: false,
      worn: true,
      ledBrightness: null,
      lastActions: [],
      latestPhoto: null,
    },
    chaosMode: false,
    log: [],

    sendSetLED: (level) => {
      const lvlByte = { low: 0x30, medium: 0x31, high: 0x32 }[level];
      const raw = buildPacket(0x01, new Uint8Array([lvlByte]));
      applyAppPacket(raw);
      dispatchToDevice(raw);
    },

    sendSyncTime: () => {
      const now = new Date();
      const year = now.getFullYear();
      const data = new Uint8Array([
        (year >> 8) & 0xff,
        year & 0xff,
        now.getMonth() + 1,
        now.getDate(),
        now.getHours(),
        now.getMinutes(),
        now.getSeconds(),
      ]);
      const raw = buildPacket(0x59, data);
      dispatchToDevice(raw);
    },

    sendTakePhoto: (mode) => {
      const raw = buildPacket(0x22, new Uint8Array([mode === "photo_hd_upload" ? 0x31 : 0x30]));
      dispatchToDevice(raw);
    },

    deviceTakePhoto: () => {
      const raw = buildPacket(0x22, new Uint8Array([0x31]), "device_to_app");
      dispatchToApp(raw);
    },

    deviceNod: () => {
      // nod = index 5 in action sync array
      const payload = new Uint8Array([0, 0, 0, 0, 0, 1, 0, 0, 1]); // nod + worn
      const raw = buildPacket(0x45, payload, "device_to_app");
      dispatchToApp(raw);
    },

    deviceToggleCharging: () => {
      const { device } = get();
      const newCharging = !device.charging;
      const raw = buildPacket(
        0x53,
        new Uint8Array([newCharging ? 0x01 : 0x00, device.battery]),
        "device_to_app"
      );
      dispatchToApp(raw);
    },

    deviceDrainBattery: () => {
      const { device } = get();
      const newLevel = Math.max(0, device.battery - 10);
      const raw = buildPacket(
        0x53,
        new Uint8Array([device.charging ? 0x01 : 0x00, newLevel]),
        "device_to_app"
      );
      dispatchToApp(raw);
    },

    deviceSendActionSync: () => {
      // send a realistic-ish action sync: mic on, worn
      const payload = new Uint8Array([0, 0, 1, 0, 0, 0, 1, 0, 1]); // mic + shake + worn
      const raw = buildPacket(0x45, payload, "device_to_app");
      dispatchToApp(raw);
    },

    setChaosMode: (on) => set({ chaosMode: on }),
    clearLog: () => set({ log: [] }),
  };
});
