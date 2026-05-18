import { parsePacket, interpretPacket } from "./protocol";
import type { ParsedPacket } from "./types";

export interface StreamResult {
  packet: ParsedPacket;
  interpretation: string;
  rawBytes: Uint8Array;
}

/**
 * StreamParser handles real-world BLE weirdness:
 * - Packets fragmented across multiple notifications (BLE MTU is typically 20–247 bytes)
 * - Multiple packets arriving in a single chunk (device batches them)
 * - Corrupt/malformed data mid-stream (chaos mode)
 *
 * Strategy: maintain an internal byte buffer, scan for valid headers,
 * extract complete packets when length field is satisfied, discard
 * unrecognised leading bytes (with a sync limit to avoid infinite loops
 * on garbage streams).
 */
export class StreamParser {
  private buffer: number[] = [];

  /**
   * Feed raw bytes into the parser.
   * Returns all complete packets that could be extracted.
   */
  feed(chunk: Uint8Array): StreamResult[] {
    // append new bytes
    for (const b of chunk) {
      this.buffer.push(b);
    }

    const results: StreamResult[] = [];

    while (this.buffer.length >= 6) {
      const headerIdx = this.findNextHeader();

      if (headerIdx === -1) {
        // No valid header anywhere — keep last byte in case it's the
        // start of a split header (0xAB or 0xAC at the very end)
        const last = this.buffer[this.buffer.length - 1];
        this.buffer = last === 0xab || last === 0xac ? [last] : [];
        break;
      }

      if (headerIdx > 0) {
        // Discard garbage before the header
        this.buffer = this.buffer.slice(headerIdx);
      }

      if (this.buffer.length < 4) break; // need header(2) + length(2)

      // Read declared length field
      const declaredLength = (this.buffer[2] << 8) | this.buffer[3];
      if (declaredLength < 2) {
        // Bogus length — skip this header byte and rescan
        this.buffer = this.buffer.slice(1);
        continue;
      }

      const totalExpected = 2 + 2 + declaredLength;
      if (this.buffer.length < totalExpected) {
        // Packet incomplete — wait for more data
        break;
      }

      const rawSlice = new Uint8Array(this.buffer.slice(0, totalExpected));
      const parsed = parsePacket(rawSlice);

      if (parsed !== null) {
        results.push({
          packet: parsed,
          interpretation: interpretPacket(parsed),
          rawBytes: rawSlice,
        });
      }
      // Even if parse fails (bad CRC etc), we still advance past this packet
      // so we don't get stuck in a loop

      this.buffer = this.buffer.slice(totalExpected);
    }

    return results;
  }

  /** Clear internal state — call when connection resets */
  reset(): void {
    this.buffer = [];
  }

  get bufferedByteCount(): number {
    return this.buffer.length;
  }

  private findNextHeader(): number {
    for (let i = 0; i < this.buffer.length - 1; i++) {
      const b0 = this.buffer[i];
      const b1 = this.buffer[i + 1];
      if ((b0 === 0xab || b0 === 0xac) && b1 === 0x55) {
        return i;
      }
    }
    return -1;
  }
}
