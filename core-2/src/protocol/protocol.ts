import {
  HEADER_APP_TO_DEVICE,
  HEADER_DEVICE_TO_APP,
  type Direction,
  type ParsedPacket,
  type InterpretedPayload,
} from "./types";

// CRC is defined as (cmd + sum(data)) & 0xFF
function computeCRC(cmd: number, data: Uint8Array): number {
  let sum = cmd;
  for (const byte of data) {
    sum += byte;
  }
  return sum & 0xff;
}

/**
 * Build a well-formed BLE packet.
 * direction defaults to app_to_device.
 */
export function buildPacket(
  cmd: number,
  data: Uint8Array,
  direction: Direction = "app_to_device"
): Uint8Array {
  const crc = computeCRC(cmd, data);
  // length field = cmd(1) + data(N) + crc(1)
  const length = 1 + data.length + 1;

  const buf = new Uint8Array(2 + 2 + 1 + data.length + 1);
  const header =
    direction === "app_to_device" ? HEADER_APP_TO_DEVICE : HEADER_DEVICE_TO_APP;

  buf[0] = header[0];
  buf[1] = header[1];
  buf[2] = (length >> 8) & 0xff; // big-endian high byte
  buf[3] = length & 0xff; // big-endian low byte
  buf[4] = cmd;
  buf.set(data, 5);
  buf[5 + data.length] = crc;

  return buf;
}

/**
 * Parse a single complete packet from a Uint8Array.
 * Returns null on any malformed/corrupt input — never throws.
 *
 * Assumption: input starts at byte 0 of the packet.
 * For stream parsing (fragmented/concatenated), use StreamParser.
 */
export function parsePacket(raw: Uint8Array): ParsedPacket | null {
  try {
    if (raw.length < 6) return null; // minimum viable packet size

    // Check header
    let direction: Direction;
    if (raw[0] === 0xab && raw[1] === 0x55) {
      direction = "app_to_device";
    } else if (raw[0] === 0xac && raw[1] === 0x55) {
      direction = "device_to_app";
    } else {
      return null;
    }

    // Length field (big-endian) covers cmd + data + crc
    const declaredLength = (raw[2] << 8) | raw[3];
    if (declaredLength < 2) return null; // need at least cmd(1) + crc(1)

    const expectedTotal = 2 + 2 + declaredLength;
    if (raw.length < expectedTotal) return null; // truncated

    const cmd = raw[4];
    // length field = cmd(1) + data(N) + crc(1)
    // so data occupies bytes 5 to (5 + N - 1), where N = declaredLength - 2
    // crc is at index 2 + 2 + declaredLength - 1 = 3 + declaredLength
    const dataBuf = raw.slice(5, 3 + declaredLength); // = bytes 5...(N+4)
    const crc = raw[3 + declaredLength];

    const expectedCRC = computeCRC(cmd, dataBuf);
    const crcValid = crc === expectedCRC;

    return { direction, cmd, data: dataBuf, crc, crcValid };
  } catch {
    return null;
  }
}

/**
 * Turn a parsed packet into a human-readable string.
 * Returns a generic fallback for unknown commands.
 */
export function interpretPacket(packet: ParsedPacket): string {
  if (!packet.crcValid) {
    return `[CRC ERROR] cmd=0x${packet.cmd.toString(16).padStart(2, "0")} — packet corrupted`;
  }

  const d = packet.data;

  switch (packet.cmd) {
    case 0x01: {
      const levels: Record<number, string> = {
        0x30: "low",
        0x31: "medium",
        0x32: "high",
      };
      const level = levels[d[0]] ?? `unknown(0x${d[0]?.toString(16)})`;
      return `Set LED brightness → ${level}`;
    }

    case 0x17: {
      if (d.length < 2) return "Get battery — incomplete payload";
      return `Battery: ${d[0]}% | Charging: ${d[1] === 0x01 ? "yes" : "no"}`;
    }

    case 0x22: {
      const mode = d[0] === 0x31 ? "photo + HD upload" : "photo only";
      return `Take photo → ${mode}`;
    }

    case 0x45: {
      if (d.length < 9) return "Action sync — incomplete payload";
      const flags = [
        "photo",
        "recording",
        "mic",
        "vol+",
        "vol-",
        "nod",
        "shake",
        "music",
        "worn",
      ];
      const active = flags.filter((_, i) => d[i] === 0x01);
      return `Action sync: [${active.length ? active.join(", ") : "none"}]`;
    }

    case 0x53: {
      if (d.length < 2) return "Charging status — incomplete payload";
      return `Charging: ${d[0] === 0x01 ? "true" : "false"} | Battery: ${d[1]}%`;
    }

    case 0x59: {
      if (d.length < 7) return "Sync time — incomplete payload";
      const year = (d[0] << 8) | d[1];
      const [month, day, hour, min, sec] = [d[2], d[3], d[4], d[5], d[6]];
      const pad = (n: number) => String(n).padStart(2, "0");
      return `Sync time → ${year}-${pad(month)}-${pad(day)} ${pad(hour)}:${pad(min)}:${pad(sec)}`;
    }

    default:
      return `Unknown command: 0x${packet.cmd.toString(16).padStart(2, "0")} (${d.length} data bytes)`;
  }
}

/**
 * Typed interpretation — useful if you need structured access to the fields
 * rather than just a display string.
 */
export function interpretPacketTyped(
  packet: ParsedPacket
): InterpretedPayload | null {
  if (!packet.crcValid) return null;
  const d = packet.data;

  switch (packet.cmd) {
    case 0x01: {
      const levelMap: Record<number, "low" | "medium" | "high"> = {
        0x30: "low",
        0x31: "medium",
        0x32: "high",
      };
      const level = levelMap[d[0]];
      if (!level) return null;
      return { cmd: 0x01, level };
    }
    case 0x17: {
      if (d.length < 2) return null;
      return { cmd: 0x17, level: d[0], charging: d[1] === 0x01 };
    }
    case 0x22: {
      return {
        cmd: 0x22,
        mode: d[0] === 0x31 ? "photo_hd_upload" : "photo_only",
      };
    }
    case 0x45: {
      if (d.length < 9) return null;
      return {
        cmd: 0x45,
        photo: d[0] === 1,
        recording: d[1] === 1,
        mic: d[2] === 1,
        volUp: d[3] === 1,
        volDown: d[4] === 1,
        nod: d[5] === 1,
        shake: d[6] === 1,
        music: d[7] === 1,
        worn: d[8] === 1,
      };
    }
    case 0x53: {
      if (d.length < 2) return null;
      return { cmd: 0x53, charging: d[0] === 0x01, level: d[1] };
    }
    case 0x59: {
      if (d.length < 7) return null;
      return {
        cmd: 0x59,
        year: (d[0] << 8) | d[1],
        month: d[2],
        day: d[3],
        hour: d[4],
        minute: d[5],
        second: d[6],
      };
    }
    default:
      return null;
  }
}
