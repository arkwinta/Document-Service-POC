import type { ReplaceChange, ReplaceChangeValidationResult } from "../types.js";

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validateReplaceChange(
  value: unknown,
  index: number,
): { ok: true; change: ReplaceChange } | { ok: false; error: string } {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: `changes[${index}] must be an object` };
  }

  const candidate = value as {
    find?: unknown;
    replaceWith?: unknown;
    replaceAll?: unknown;
    caseSensitive?: unknown;
  };

  if (!isNonEmptyString(candidate.find)) {
    return { ok: false, error: `changes[${index}].find must be a non-empty string` };
  }

  if (typeof candidate.replaceWith !== "string") {
    return { ok: false, error: `changes[${index}].replaceWith must be a string` };
  }

  if (candidate.replaceAll !== undefined && typeof candidate.replaceAll !== "boolean") {
    return { ok: false, error: `changes[${index}].replaceAll must be a boolean` };
  }

  if (candidate.caseSensitive !== undefined && typeof candidate.caseSensitive !== "boolean") {
    return { ok: false, error: `changes[${index}].caseSensitive must be a boolean` };
  }

  return {
    ok: true,
    change: {
      find: candidate.find,
      replaceWith: candidate.replaceWith,
      replaceAll: candidate.replaceAll,
      caseSensitive: candidate.caseSensitive,
    },
  };
}

export function validateReplaceChanges(value: unknown): ReplaceChangeValidationResult {
  if (!Array.isArray(value) || value.length === 0) {
    return { ok: false, error: "changes must be a non-empty array" };
  }

  const changes: ReplaceChange[] = [];

  for (const [index, change] of value.entries()) {
    const result = validateReplaceChange(change, index);

    if (!result.ok) {
      return result;
    }

    changes.push(result.change);
  }

  return { ok: true, changes };
}
