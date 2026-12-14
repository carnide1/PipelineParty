import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeAnswer } from "@/lib/normalizeAnswer";

describe("normalizeAnswer", () => {
  it("lowercases and trims", () => {
    assert.equal(normalizeAnswer("  Krebs Cycle  "), "krebs cycle");
  });

  it("strips punctuation and collapses spaces", () => {
    assert.equal(normalizeAnswer("T.C.A. cycle!!!"), "t c a cycle");
  });

  it("removes apostrophes", () => {
    assert.equal(normalizeAnswer("Parkinson's"), "parkinsons");
  });
});
