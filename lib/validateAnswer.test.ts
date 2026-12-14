import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateAnswer } from "@/lib/validateAnswer";

describe("validateAnswer", () => {
  const aliases = ["Krebs cycle", "citric acid cycle", "TCA cycle"];

  it("accepts an alias ignoring case", () => {
    const result = validateAnswer({
      input: "CITRIC ACID CYCLE",
      acceptedAliases: aliases,
      usedNormalized: [],
    });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.normalized, "citric acid cycle");
  });

  it("rejects empty", () => {
    const result = validateAnswer({
      input: "   ",
      acceptedAliases: aliases,
      usedNormalized: [],
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, "empty");
  });

  it("rejects used answers", () => {
    const result = validateAnswer({
      input: "krebs cycle",
      acceptedAliases: aliases,
      usedNormalized: ["krebs cycle"],
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, "used");
  });

  it("rejects unknown answers", () => {
    const result = validateAnswer({
      input: "glycolysis",
      acceptedAliases: aliases,
      usedNormalized: [],
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, "invalid");
  });
});
