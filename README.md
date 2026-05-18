# GlassLink G1 - BLE Communication Simulator

Built for the IoT & BLE Application Developer internship assignment.

---

## How to run

**Core-1 (protocol parser + tests)**
```bash
cd core-1
npm install
npm test           # runs 18 vitest tests
```

**Core-2 (React + Vite simulator)**
```bash
cd core-2
npm install
npm run dev        # opens at localhost:5173
```

**Bonus (voice classifier)**  
```bash
cd bonus
npm install
npm test          # runs classifier checks
npm run dev -- --port 5174
```

---

## What I built

### Core-1: Protocol parser

`buildPacket(cmd, data, direction?)` -> `Uint8Array`  
`parsePacket(raw)` -> `ParsedPacket | null`  
`interpretPacket(parsed)` -> `string`  
`StreamParser.feed(chunk)` -> `StreamResult[]`

The first three are straightforward. The interesting part is `StreamParser`.

**Why a stream parser?** BLE has an MTU of 20-247 bytes depending on negotiated parameters. A 15-byte packet fits fine, but if the device batches events or a notification fires mid-packet (common on some BLE stacks), you get either truncated or concatenated byte streams. The spec doesn't mention this but it's a real-world requirement. `StreamParser` maintains an internal buffer, scans for the `0xAB 0x55` / `0xAC 0x55` header, reads the length field, and only emits a packet once all declared bytes have arrived.

Edge cases handled:
- **Fragmented packets** - buffered until complete
- **Concatenated packets** - scanner extracts each one sequentially  
- **Garbage bytes before a valid header** - skipped, but last byte is kept if it could be the start of a split header
- **Bad CRC** - parsed and returned with `crcValid: false`, not discarded, so the UI can show the error
- **Malformed length field** (e.g., `0xFFFF`) - parser detects that expected bytes far exceed buffer size and skips
- **Empty data field** - spec says `0x00 if empty` but doesn't say whether that's a literal zero byte or zero bytes. I assumed zero-byte data is valid and tested for it.

**One spec gap I noticed:** the Length field covers `cmd + data + crc`, but what's the minimum valid length? I assumed 2 (cmd=1, crc=1, no data) which means `length >= 2` is the validity check. Any lower and the packet can't be structurally complete.

**CRC note:** The formula is `(cmd + sum(data)) & 0xFF`. This is weak because two different payloads can easily have the same CRC, but it's what the spec says, so that's what I implemented. In production I'd push for CRC-8/CCITT or similar.

### Core-2: Simulator

Three-panel layout: Device -> BLE transport -> App.

The React UI is plain JSX/JS (`App.jsx`, `components/*.jsx`, `simStore.js`) so it is easy to read and change. The shared protocol copy stays in TypeScript because it mirrors Core-1.

The state lives in a Zustand store (`simStore.js`). Each "send" action calls `buildPacket`, optionally runs chaos corruption, then feeds the bytes through the `StreamParser` for the receiving side. This means the simulator actually exercises the stream parser, not just the raw `parsePacket` function - same code path as a real BLE connection.

**Chaos mode** corrupts ~10% of outgoing packets using one of three methods randomly:
1. Flip a non-header byte (XOR with `0b10101010`)
2. Truncate to about 60% of original length
3. Overwrite CRC byte with `original + 1`

The receiving stream parser handles all three gracefully: corrupt CRC shows up as a logged error with `crcValid: false`, truncated packets wait in the buffer until more bytes arrive, and bad header bytes get skipped.

### Bonus: Voice Intent Classifier

Chose Option B. Implemented keyword matching with weighted scoring rather than a neural model.

**Why keyword matching?** The intent space is 5 classes and well-defined. An ML model would add 50MB of weights, require inference time, and be less explainable. Keyword matching is instant, works offline, and is easy to extend with new phrases. The tradeoff is it won't handle novel phrasings or significant typos.

**Language support:** Devanagari script (Hindi), Telugu script, and Roman transliteration for both. Detection uses Unicode range counting for script languages, and regex marker-word heuristics for Roman-script Hindi/Telugu. People often mix English commands even in Hindi/Telugu speech, so scoring checks both the detected language rules and English rules for every classification.

**Confidence score:** Normalized sum of matched keyword weights, capped at 1.0. Not a probability in a formal sense - more of a "how many signals fired" indicator. Low confidence = likely `none`, high confidence = strong match.

---

## What I'd do differently with more time

- **CRC:** Push for a proper CRC-8 variant rather than the checksum-style formula specified
- **Fragmented packet timeout:** Right now truncated packets stay in the stream buffer forever. A real implementation would flush stale incomplete packets after a timeout (e.g., 5 seconds with no continuation)
- **Action sync polling:** Currently event-driven. Real glasses probably send action sync on a timer. I'd add a simulated polling interval
- **Voice classifier:** A small transformer fine-tuned on command utterances would handle typos and code-switching better. Could probably run in-browser with ONNX Runtime Web
- **BLE MTU simulation:** The simulator currently sends complete packets. It would be more realistic to fragment them at a configurable MTU boundary before feeding to the stream parser

---

## Assumptions

- Empty data field = zero bytes in the packet (not a literal `0x00` byte)
- `Get battery` (0x17) is sent as a request from app with no data; the reply comes back as a separate `device_to_app` packet with the same command byte
- Action sync flags are boolean (0 or 1) even though the spec just says "9 bytes"
- Year in sync time is 16-bit big-endian (year_hi, year_lo), sensible given 2025+ use case
- CRC is computed before appending the CRC byte itself (not over the full packet including CRC)
