import { describe, expect, it } from "vitest";
import type { ReplaceChangeValidationResult } from "../src/types.js";

async function loadValidator() {
  return import("../src/services/replacement-validation.js");
}

describe("validateReplaceChanges", () => {
  it("accepts valid change arrays", async () => {
    const { validateReplaceChanges } = await loadValidator();

    const result = validateReplaceChanges([
      {
        find: "hello",
        replaceWith: "hi",
      },
      {
        find: "world",
        replaceWith: "team",
        replaceAll: true,
        caseSensitive: false,
      },
    ]) as ReplaceChangeValidationResult;

    expect(result).toEqual({
      ok: true,
      changes: [
        {
          find: "hello",
          replaceWith: "hi",
        },
        {
          find: "world",
          replaceWith: "team",
          replaceAll: true,
          caseSensitive: false,
        },
      ],
    });
  });

  it("rejects missing changes", async () => {
    const { validateReplaceChanges } = await loadValidator();

    expect(validateReplaceChanges(undefined)).toEqual({
      ok: false,
      error: "changes must be a non-empty array",
    });
  });

  it("rejects empty changes", async () => {
    const { validateReplaceChanges } = await loadValidator();

    expect(validateReplaceChanges([])).toEqual({
      ok: false,
      error: "changes must be a non-empty array",
    });
  });

  it("rejects invalid nested find fields", async () => {
    const { validateReplaceChanges } = await loadValidator();

    expect(
      validateReplaceChanges([
        {
          find: "   ",
          replaceWith: "hi",
        },
      ]),
    ).toEqual({
      ok: false,
      error: "changes[0].find must be a non-empty string",
    });
  });

  it("rejects invalid nested replaceWith fields", async () => {
    const { validateReplaceChanges } = await loadValidator();

    expect(
      validateReplaceChanges([
        {
          find: "hello",
          replaceWith: 123,
        },
      ]),
    ).toEqual({
      ok: false,
      error: "changes[0].replaceWith must be a string",
    });
  });

  it("rejects invalid nested replaceAll fields", async () => {
    const { validateReplaceChanges } = await loadValidator();

    expect(
      validateReplaceChanges([
        {
          find: "hello",
          replaceWith: "hi",
          replaceAll: "yes",
        },
      ]),
    ).toEqual({
      ok: false,
      error: "changes[0].replaceAll must be a boolean",
    });
  });

  it("rejects invalid nested caseSensitive fields", async () => {
    const { validateReplaceChanges } = await loadValidator();

    expect(
      validateReplaceChanges([
        {
          find: "hello",
          replaceWith: "hi",
          caseSensitive: "yes",
        },
      ]),
    ).toEqual({
      ok: false,
      error: "changes[0].caseSensitive must be a boolean",
    });
  });
});
