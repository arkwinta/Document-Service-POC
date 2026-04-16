import type { PatchLimits } from "./types.js";

function parsePositiveInteger(value: string | undefined, fallback: number): number {
  if (value === undefined) {
    return fallback;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}

export function getPatchLimits(): PatchLimits {
  return {
    maxPatchChanges: parsePositiveInteger(process.env.MAX_PATCH_CHANGES, 100),
    maxPatchContentBytes: parsePositiveInteger(
      process.env.MAX_PATCH_CONTENT_BYTES,
      2 * 1024 * 1024,
    ),
    maxPatchRequestBytes: parsePositiveInteger(
      process.env.MAX_PATCH_REQUEST_BYTES,
      512 * 1024,
    ),
  };
}

export { parsePositiveInteger };
