import { describe, expect, it } from "vitest";
import { applyReplacement } from "../src/services/change-service.js";

describe("applyReplacement", () => {
  it("replaces the first case-insensitive occurrence by default", () => {
    const result = applyReplacement("Hello world, hello again", {
      find: "hello",
      replaceWith: "hi",
    });

    expect(result).toEqual({
      content: "hi world, hello again",
      replacementsApplied: 1,
    });
  });

  it("replaces all case-insensitive occurrences when replaceAll is true", () => {
    const result = applyReplacement("Hello world, hello again", {
      find: "hello",
      replaceWith: "hi",
      replaceAll: true,
    });

    expect(result).toEqual({
      content: "hi world, hi again",
      replacementsApplied: 2,
    });
  });

  it("supports case-sensitive replacement", () => {
    const result = applyReplacement("Hello world, hello again", {
      find: "hello",
      replaceWith: "hi",
      caseSensitive: true,
    });

    expect(result).toEqual({
      content: "Hello world, hi again",
      replacementsApplied: 1,
    });
  });

  it("returns the original content when there is no match", () => {
    const result = applyReplacement("Hello world", {
      find: "goodbye",
      replaceWith: "hi",
    });

    expect(result).toEqual({
      content: "Hello world",
      replacementsApplied: 0,
    });
  });

  it("throws when find is empty", () => {
    expect(() =>
      applyReplacement("Hello world", {
        find: "   ",
        replaceWith: "hi",
      }),
    ).toThrowError("find must be a non-empty string");
  });

  it("replaces only exact-case matches when caseSensitive and replaceAll are true", () => {
    const result = applyReplacement("Hello HELLO hello", {
      find: "Hello",
      replaceWith: "hi",
      caseSensitive: true,
      replaceAll: true,
    });

    expect(result).toEqual({
      content: "hi HELLO hello",
      replacementsApplied: 1,
    });
  });
});
