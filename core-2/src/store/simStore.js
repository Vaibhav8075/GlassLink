import { create } from "zustand";
import { buildPacket } from "../protocol/protocol";
import { StreamParser } from "../protocol/streamParser";

const appParser = new StreamParser();
const deviceParser = new StreamParser();

function toHex(bytes) {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0").toUpperCase())
    .join(" ");
}

function nowTs() {
  return new Date().toLocaleTimeString("en-US", { hour12: false });
}

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function maybeCorrupt(raw) {
  if (Math.random() > 0.1) return raw;

  const copy = new Uint8Array(raw);
  const mode = Math.floor(Math.random() * 3);

  if (mode === 0) {
    const index = 2 + Math.floor(Math.random() * (copy.length - 2));
    copy[index] ^= 0b10101010;
    return copy;
  }

  if (mode === 1) {
    return copy.slice(0, Math.max(3, Math.floor(copy.length * 0.6)));
  }

  copy[copy.length - 1] = (copy[copy.length - 1] + 1) & 0xff;
  return copy;
}

function makeLogEntry(direction, bytes, interpretation, isError = false) {
  return {
    id: uid(),
    timestamp: nowTs(),
    direction,
    hex: toHex(bytes),
    interpretation,
    isError,
  };
}

export const useSimStore = create((set, get) => {
  function applyDevicePacket(packet) {
    if (!packet.crcValid) return;
    const data = packet.data;

    if (packet.cmd === 0x53 && data.length >= 2) {
      set((state) => ({
        device: { ...state.device, charging: data[0] === 0x01, battery: data[1] },
      }));
    }

    if (packet.cmd === 0x45 && data.length >= 9) {
      const flags = ["photo", "recording", "mic", "vol+", "vol-", "nod", "shake", "music", "worn"];
      const active = flags.filter((_, index) => data[index] === 0x01);
      set((state) => ({
        device: { ...state.device, lastActions: active, worn: data[8] === 0x01 },
      }));
    }

    if (packet.cmd === 0x17 && data.length >= 2) {
      set((state) => ({
        device: { ...state.device, battery: data[0], charging: data[1] === 0x01 },
      }));
    }

    if (packet.cmd === 0x22) {
      set((state) => ({
        device: {
          ...state.device,
          latestPhoto: data[0] === 0x31 ? "photo_hd_upload" : "photo_only",
        },
      }));
    }
  }

  function applyAppPacket(raw) {
    const cmd = raw[4];
    const data = raw.slice(5, raw.length - 1);

    if (cmd !== 0x01) return;

    const levels = { 0x30: "low", 0x31: "medium", 0x32: "high" };
    const level = levels[data[0]];

    if (level) {
      set((state) => ({ device: { ...state.device, ledBrightness: level } }));
    }
  }

  function dispatch(raw, direction, parser, onPacket) {
    const bytes = get().chaosMode ? maybeCorrupt(raw) : raw;
    const results = parser.feed(bytes);
    const entries = [];

    if (results.length === 0 && bytes.length > 0) {
      entries.push(
        makeLogEntry(
          direction,
          bytes,
          get().chaosMode ? "Chaos changed this packet before it could be parsed." : "Parse error",
          true
        )
      );
    }

    for (const result of results) {
      onPacket?.(result.packet);
      entries.push(
        makeLogEntry(
          direction,
          result.rawBytes,
          result.interpretation,
          !result.packet.crcValid
        )
      );
    }

    if (entries.length > 0) {
      set((state) => ({ log: [...state.log, ...entries] }));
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
      const byte = { low: 0x30, medium: 0x31, high: 0x32 }[level];
      const raw = buildPacket(0x01, new Uint8Array([byte]));
      applyAppPacket(raw);
      dispatch(raw, "app to device", deviceParser);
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
      dispatch(buildPacket(0x59, data), "app to device", deviceParser);
    },

    sendTakePhoto: (mode) => {
      const data = new Uint8Array([mode === "photo_hd_upload" ? 0x31 : 0x30]);
      dispatch(buildPacket(0x22, data), "app to device", deviceParser);
    },

    deviceTakePhoto: () => {
      const raw = buildPacket(0x22, new Uint8Array([0x31]), "device_to_app");
      dispatch(raw, "device to app", appParser, applyDevicePacket);
    },

    deviceNod: () => {
      const payload = new Uint8Array([0, 0, 0, 0, 0, 1, 0, 0, 1]);
      const raw = buildPacket(0x45, payload, "device_to_app");
      dispatch(raw, "device to app", appParser, applyDevicePacket);
    },

    deviceToggleCharging: () => {
      const { device } = get();
      const charging = !device.charging;
      const payload = new Uint8Array([charging ? 0x01 : 0x00, device.battery]);
      const raw = buildPacket(0x53, payload, "device_to_app");
      dispatch(raw, "device to app", appParser, applyDevicePacket);
    },

    deviceDrainBattery: () => {
      const { device } = get();
      const payload = new Uint8Array([
        device.charging ? 0x01 : 0x00,
        Math.max(0, device.battery - 10),
      ]);
      const raw = buildPacket(0x53, payload, "device_to_app");
      dispatch(raw, "device to app", appParser, applyDevicePacket);
    },

    deviceSendActionSync: () => {
      const payload = new Uint8Array([0, 0, 1, 0, 0, 0, 1, 0, 1]);
      const raw = buildPacket(0x45, payload, "device_to_app");
      dispatch(raw, "device to app", appParser, applyDevicePacket);
    },

    setChaosMode: (on) => set({ chaosMode: on }),
    clearLog: () => set({ log: [] }),
  };
});
