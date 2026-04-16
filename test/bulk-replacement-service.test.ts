import { describe, expect, it } from "vitest";
import { applyReplacementBatch } from "../src/services/bulk-replacement-service.js";

describe("applyReplacementBatch", () => {
  it("applies ordered changes and returns total plus per-change counts", () => {
    const result = applyReplacementBatch("Hello world, hello again", [
      { find: "hello", replaceWith: "hi" },
      { find: "world", replaceWith: "earth" },
    ]);

    expect(result).toEqual({
      content: "hi earth, hello again",
      replacementsApplied: 2,
      changeResults: [
        { index: 0, replacementsApplied: 1 },
        { index: 1, replacementsApplied: 1 },
      ],
    });
  });

  it("lets later changes match text introduced by earlier changes", () => {
    const result = applyReplacementBatch("foo", [
      { find: "foo", replaceWith: "bar" },
      { find: "bar", replaceWith: "baz" },
    ]);

    expect(result).toEqual({
      content: "baz",
      replacementsApplied: 2,
      changeResults: [
        { index: 0, replacementsApplied: 1 },
        { index: 1, replacementsApplied: 1 },
      ],
    });
  });

  it("returns zero counts for valid changes that do not match", () => {
    const result = applyReplacementBatch("hello world", [
      { find: "goodbye", replaceWith: "hi" },
    ]);

    expect(result).toEqual({
      content: "hello world",
      replacementsApplied: 0,
      changeResults: [{ index: 0, replacementsApplied: 0 }],
    });
  });
});
