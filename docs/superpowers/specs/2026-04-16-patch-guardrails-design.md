# Patch Guardrails and Shared Validation Design

Date: 2026-04-16
Status: Draft for review

## Overview

This document proposes a focused follow-up to the bulk replacement work. The goal is to make the `PATCH /documents/:id` write path cleaner and safer without broadening the API surface.

The current bulk patch implementation works, but three follow-ups are worth addressing together:

- replacement validation logic is still route-local even though the replacement contract now lives in shared types
- the API does not enforce guardrails on patch workload size
- the README does not yet describe `changeResults`, ordered execution semantics, or patch size limits clearly enough

This design keeps the current canonical `changes` request model and adds a shared validation helper plus configurable request and content limits.

## Goals

- Centralize replacement validation in one shared helper
- Enforce configurable patch guardrails with sensible defaults
- Return `413` for patch requests that exceed configured size limits
- Document `changeResults`, ordered bulk behavior, and patch limits in the README
- Keep the implementation small and aligned with the existing codebase

## Non-Goals

- Reintroducing backward compatibility for the old `{ find, replaceWith }` patch shape
- Changing search behavior or search indexing
- Adding concurrency control or versioning
- Adding `dryRun`, occurrence targeting, or partial-success semantics
- Building a full app-wide configuration framework beyond what this patch path needs

## Configuration

Patch limits should be configurable through environment variables with conservative defaults:

- `MAX_PATCH_CHANGES`, default `100`
- `MAX_PATCH_CONTENT_BYTES`, default `2097152` (`2MB`)
- `MAX_PATCH_REQUEST_BYTES`, default `524288` (`512KB`)

These defaults are intentionally below the earlier aspirational `10MB+` discussion because the current codebase has not yet been validated with true large-document performance testing. The README should note that larger limits are configurable, but raising them should be paired with additional validation and performance testing.

## API Behavior

### Validation errors

Shape and type errors remain `400` responses with the existing JSON error body:

```ts
type ErrorBody = {
  error: string;
  code: number;
};
```

Examples:

- missing or empty `changes`
- `changes[i].find` is empty
- `changes[i].replaceWith` is not a string
- `changes[i].replaceAll` is not a boolean
- `changes[i].caseSensitive` is not a boolean

### Size and workload guardrails

Limit violations should return `413 Payload Too Large` with the same JSON error shape.

Cases:

- request body exceeds `MAX_PATCH_REQUEST_BYTES`
- `changes.length` exceeds `MAX_PATCH_CHANGES`
- the existing stored document content exceeds `MAX_PATCH_CONTENT_BYTES`

Representative error messages:

- `patch request body exceeds configured limit`
- `patch change count exceeds configured limit`
- `document content exceeds configured patch limit`

The purpose of these guardrails is to keep the patch path predictable for this in-memory POC. They are not meant to be perfect production tuning, only a clear safety baseline.

## Shared Validation Design

Replacement validation should move out of `src/routes/documents.ts` into a focused shared helper.

Recommended shape:

- create a new helper module such as `src/services/replacement-validation.ts`
- keep the replacement contract in `src/types.ts`
- have the helper accept unknown input and return either validated `ReplaceChange[]` or a specific error string

Example conceptual API:

```ts
type ReplaceChangeValidationResult =
  | { ok: true; changes: ReplaceChange[] }
  | { ok: false; error: string };

function validateReplaceChanges(value: unknown): ReplaceChangeValidationResult;
```

This keeps the route thin and reduces drift between the declared replacement types and the runtime validation rules.

## Request Limit Enforcement

### Request body size

`MAX_PATCH_REQUEST_BYTES` should be enforced at app construction time through Fastify configuration rather than manual route logic. This is the cleanest way to reject oversized JSON payloads before route handling.

The app should continue returning JSON for these cases. If Fastify surfaces oversized-body errors through the global error handler, the app should translate them to:

```json
{
  "error": "patch request body exceeds configured limit",
  "code": 413
}
```

### Patch change count and stored content size

`MAX_PATCH_CHANGES` and `MAX_PATCH_CONTENT_BYTES` should be enforced in the document patch route before replacement execution.

Recommended order:

1. load document or return `404`
2. reject if stored content exceeds `MAX_PATCH_CONTENT_BYTES`
3. validate `changes`
4. reject if validated `changes.length` exceeds `MAX_PATCH_CHANGES`
5. execute ordered batch replacement
6. save once if content changed

This order keeps the behavior explicit and avoids doing replacement work for requests that are already outside the configured bounds.

## Documentation Updates

The README should be updated to describe:

- the response shape for patch requests, including `changeResults`
- that `changes` are applied in order and later changes can match text introduced by earlier changes
- the new environment variables and their defaults
- `413` responses for patch size-limit violations
- that larger configured limits should be paired with additional large-file validation

This is especially important because the request shape is now canonical bulk form, and callers should not have to infer response details from the test suite.

## Testing Strategy

The follow-up implementation should include:

### Shared validation tests

- accepts valid `changes`
- rejects missing or empty `changes`
- rejects invalid nested `find`
- rejects invalid nested `replaceWith`
- rejects invalid nested `replaceAll`
- rejects invalid nested `caseSensitive`

### Route-level limit tests

- returns `413` when `changes.length` exceeds `MAX_PATCH_CHANGES`
- returns `413` when stored document content exceeds `MAX_PATCH_CONTENT_BYTES`
- returns `413` when request body exceeds `MAX_PATCH_REQUEST_BYTES`
- preserves existing `400` behavior for shape/type validation failures

### Regression coverage

- existing bulk patch happy-path tests should continue to pass
- existing no-match patch behavior should continue to pass
- `npm test` and `npm run typecheck` remain the final verification gate

## Implementation Notes

- Keep this follow-up focused. The goal is not to redesign configuration for the whole app.
- A small env parsing helper inside `src/app.ts` or a tiny config utility is acceptable if it keeps the code readable.
- The route should continue returning `changeResults` both when replacements occur and when they do not.
- This design intentionally does not address the hard breaking change from the old patch request shape. That rollout question should be handled separately if existing clients need compatibility.

## Future Extensions

After this follow-up, the patch path will be in a better place for:

- documenting or adding `dryRun`
- occurrence targeting
- adding a compatibility layer for the old patch shape if needed
- revisiting higher default limits after real large-file validation
