import { describe, expect, it } from "vitest";
import { classifyIntent } from "./classifier";

describe("voice intent classifier", () => {
  it("classifies English capture commands", () => {
    const result = classifyIntent("Hey glass, take a photo");
    expect(result.intent).toBe("capture");
    expect(result.confidence).toBeGreaterThan(0);
  });

  it("classifies Roman Hindi exit commands", () => {
    const result = classifyIntent("band karo");
    expect(result.intent).toBe("exit");
    expect(result.language).toBe("hi");
  });

  it("classifies Roman Telugu chat commands", () => {
    const result = classifyIntent("cheppu idi emiti");
    expect(result.intent).toBe("chat");
    expect(result.language).toBe("te");
  });

  it("returns none for unrelated text", () => {
    const result = classifyIntent("the weather is nice today");
    expect(result.intent).toBe("none");
    expect(result.confidence).toBe(0);
  });
});
