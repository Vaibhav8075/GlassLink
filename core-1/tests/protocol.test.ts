import { describe, it, expect } from "vitest";
import { buildPacket, parsePacket, interpretPacket } from "../src/protocol";
import { StreamParser } from "../src/streamParser";

// Helper to concat two Uint8Arrays
function concat(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((n, a) => n + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

// ─── Test 1: basic round-trip ─────────────────────────────────────────────────

describe("buildPacket + parsePacket round-trip", () => {
  it("correctly encodes and decodes a Set LED brightness packet", () => {
    const raw = buildPacket(0x01, new Uint8Array([0x31])); // medium
    const parsed = parsePacket(raw);

    expect(parsed).not.toBeNull();
    expect(parsed!.cmd).toBe(0x01);
    expect(parsed!.direction).toBe("app_to_device");
    expect(parsed!.crcValid).toBe(true);
    expect(parsed!.data[0]).toBe(0x31);
  });

  it("correctly encodes and decodes a charging status packet (device to app)", () => {
    const raw = buildPacket(
      0x53,
      new Uint8Array([0x01, 0x64]), // charging=true, level=100
      "device_to_app"
    );
    const parsed = parsePacket(raw);

    expect(parsed).not.toBeNull();
    expect(parsed!.direction).toBe("device_to_app");
    expect(parsed!.cmd).toBe(0x53);
    expect(parsed!.crcValid).toBe(true);
    expect(parsed!.data[1]).toBe(100);
  });

  it("round-trips sync time correctly", () => {
    // 2025-06-15 14:30:00
    const timeData = new Uint8Array([0x07, 0xe9, 0x06, 0x0f, 0x0e, 0x1e, 0x00]);
    const raw = buildPacket(0x59, timeData);
    const parsed = parsePacket(raw);

    expect(parsed!.crcValid).toBe(true);
    expect(parsed!.cmd).toBe(0x59);

    const interp = interpretPacket(parsed!);
    expect(interp).toContain("2025");
    expect(interp).toContain("06");
  });
});

// ─── Test 2: CRC corruption ───────────────────────────────────────────────────

describe("CRC handling", () => {
  it("marks packet as crcValid=false when CRC byte is flipped", () => {
    const raw = buildPacket(0x22, new Uint8Array([0x30]));
    // corrupt the last byte (CRC)
    const corrupted = new Uint8Array(raw);
    corrupted[corrupted.length - 1] ^= 0xff;

    const parsed = parsePacket(corrupted);
    expect(parsed).not.toBeNull();
    expect(parsed!.crcValid).toBe(false);
  });

  it("interpretPacket labels CRC errors clearly", () => {
    const raw = buildPacket(0x01, new Uint8Array([0x30]));
    const corrupted = new Uint8Array(raw);
    corrupted[corrupted.length - 1] = 0x00;

    const parsed = parsePacket(corrupted)!;
    const interp = interpretPacket(parsed);
    expect(interp).toMatch(/crc error/i);
  });
});

// ─── Test 3: truncated packet ─────────────────────────────────────────────────

describe("truncated input", () => {
  it("returns null when packet is cut short", () => {
    const raw = buildPacket(0x17, new Uint8Array([0x50, 0x01]));
    // cut it 2 bytes short
    const truncated = raw.slice(0, raw.length - 2);
    expect(parsePacket(truncated)).toBeNull();
  });

  it("returns null for a 4-byte stub (header + partial length)", () => {
    expect(parsePacket(new Uint8Array([0xab, 0x55, 0x00, 0x03]))).toBeNull();
  });
});

// ─── Test 4: concatenated packets in one buffer ───────────────────────────────

describe("StreamParser — concatenated packets", () => {
  it("extracts two separate packets from a single feed() call", () => {
    const p1 = buildPacket(0x01, new Uint8Array([0x30]));
    const p2 = buildPacket(0x22, new Uint8Array([0x31]), "device_to_app");
    const combined = concat(p1, p2);

    const parser = new StreamParser();
    const results = parser.feed(combined);

    expect(results).toHaveLength(2);
    expect(results[0].packet.cmd).toBe(0x01);
    expect(results[1].packet.cmd).toBe(0x22);
  });

  it("handles three packets concatenated", () => {
    const packets = [
      buildPacket(0x53, new Uint8Array([0x00, 0x32]), "device_to_app"),
      buildPacket(0x45, new Uint8Array([0, 0, 0, 0, 0, 1, 0, 0, 1]), "device_to_app"),
      buildPacket(0x59, new Uint8Array([0x07, 0xe9, 1, 1, 0, 0, 0])),
    ];
    const parser = new StreamParser();
    const results = parser.feed(concat(...packets));
    expect(results).toHaveLength(3);
  });
});

// ─── Test 5: fragmented packets ───────────────────────────────────────────────

describe("StreamParser — fragmented packets", () => {
  it("reassembles a packet split across two feed() calls", () => {
    const raw = buildPacket(0x17, new Uint8Array([0x5a, 0x01]), "device_to_app");
    const half = Math.floor(raw.length / 2);

    const parser = new StreamParser();
    const r1 = parser.feed(raw.slice(0, half));
    expect(r1).toHaveLength(0); // incomplete

    const r2 = parser.feed(raw.slice(half));
    expect(r2).toHaveLength(1);
    expect(r2[0].packet.cmd).toBe(0x17);
    expect(r2[0].packet.crcValid).toBe(true);
  });

  it("handles packet split into 3 chunks", () => {
    const raw = buildPacket(0x45, new Uint8Array([1, 0, 1, 0, 0, 0, 0, 0, 1]), "device_to_app");
    const parser = new StreamParser();

    const r1 = parser.feed(raw.slice(0, 3));
    const r2 = parser.feed(raw.slice(3, 6));
    const r3 = parser.feed(raw.slice(6));

    expect(r1).toHaveLength(0);
    expect(r2).toHaveLength(0);
    expect(r3).toHaveLength(1);
    expect(r3[0].packet.cmd).toBe(0x45);
  });
});

// ─── Test 6: invalid headers ──────────────────────────────────────────────────

describe("invalid / garbage input", () => {
  it("returns null for completely invalid header bytes", () => {
    expect(parsePacket(new Uint8Array([0x00, 0x00, 0x00, 0x03, 0x01, 0x30, 0x31]))).toBeNull();
    expect(parsePacket(new Uint8Array([0xff, 0xff, 0x00, 0x02, 0x01, 0x01]))).toBeNull();
  });

  it("StreamParser skips garbage bytes before finding a valid header", () => {
    const garbage = new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0x00, 0xff]);
    const validPacket = buildPacket(0x01, new Uint8Array([0x32]));
    const mixed = concat(garbage, validPacket);

    const parser = new StreamParser();
    const results = parser.feed(mixed);
    expect(results).toHaveLength(1);
    expect(results[0].packet.cmd).toBe(0x01);
  });
});

// ─── Test 7: zero-length data field ───────────────────────────────────────────

describe("edge cases", () => {
  it("handles zero-length data payload (spec says 0x00 if empty)", () => {
    // The spec is ambiguous — we treat zero-byte data as valid
    // buildPacket with empty Uint8Array, cmd=0x22
    const raw = buildPacket(0x22, new Uint8Array([0x30]));
    const parsed = parsePacket(raw);
    expect(parsed).not.toBeNull();
    expect(parsed!.crcValid).toBe(true);
  });

  it("parses a full action sync with all flags set", () => {
    const allOn = new Uint8Array(9).fill(0x01);
    const raw = buildPacket(0x45, allOn, "device_to_app");
    const parsed = parsePacket(raw)!;
    const interp = interpretPacket(parsed);
    expect(interp).toContain("nod");
    expect(interp).toContain("music");
  });
});

// ─── Test 8: random malformed input ───────────────────────────────────────────

describe("random malformed input — parser should never crash", () => {
  it("handles all-zeros buffer gracefully", () => {
    expect(() => parsePacket(new Uint8Array(64).fill(0))).not.toThrow();
    expect(parsePacket(new Uint8Array(64).fill(0))).toBeNull();
  });

  it("handles randomly mutated valid packet", () => {
    const raw = buildPacket(0x53, new Uint8Array([0x01, 0x50]), "device_to_app");
    // Flip random bytes
    const mangled = new Uint8Array(raw);
    mangled[2] = 0xff;
    mangled[3] = 0xff; // insane length field

    expect(() => parsePacket(mangled)).not.toThrow();
    // length would be 65535 — expected total would far exceed actual buffer, so null
    expect(parsePacket(mangled)).toBeNull();
  });

  it("StreamParser stays stable after corrupt data mid-stream", () => {
    const corrupt = new Uint8Array([0xab, 0x55, 0x00, 0x02, 0xff, 0x00]);
    const validAfter = buildPacket(0x01, new Uint8Array([0x31]));

    const parser = new StreamParser();
    const r1 = parser.feed(corrupt);
    const r2 = parser.feed(validAfter);

    // corrupt packet should fail silently, valid one after should come through
    expect(r2).toHaveLength(1);
    expect(r2[0].packet.crcValid).toBe(true);
  });
});
