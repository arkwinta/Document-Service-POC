# Bulk Replacement Design

Date: 2026-04-16
Status: Draft for review

## Overview

This document proposes a bulk replacement extension for the document service POC. The goal is to keep the current document write path simple while making it possible to apply multiple ordered text replacements to a single document in one request.

The design intentionally keeps bulk replacement on the existing `PATCH /documents/:id` endpoint. A patch request becomes an ordered list of text changes, where a single replacement is represented as a one-item list. This keeps the API compact, preserves a clean mental model, and leaves room for follow-on extensions such as `dryRun`, occurrence targeting, or optimistic concurrency.

## Goals

- Support multiple replacement operations in one request against a single document
- Keep the API surface small by reusing `PATCH /documents/:id`
- Make replacement order explicit and deterministic
- Preserve atomic behavior for invalid requests
- Return useful result metadata for each requested change
- Keep the implementation small by building on the existing single-change replacement logic

## Non-Goals

- Bulk replacement across multiple documents in one request
- Partial-success semantics for invalid requests
- Occurrence targeting, character ranges, or contextual matching
- Optimistic concurrency or version checks
- Search indexing or search behavior changes

## API Design

### Endpoint

- `PATCH /documents/:id`

### Request shape

The request body becomes canonical bulk form:

```json
{
  "changes": [
    {
      "find": "Hello",
      "replaceWith": "Hi",
      "replaceAll": true,
      "caseSensitive": false
    },
    {
      "find": "world",
      "replaceWith": "team"
    }
  ]
}
```

Each item in `changes` has the same semantics as the current single-change request:

```ts
type ReplaceChange = {
  find: string;
  replaceWith: string;
  replaceAll?: boolean;
  caseSensitive?: boolean;
};
```

The `changes` array must be non-empty. Single replacement requests are represented as `changes` with one item.

### Response shape

```json
{
  "document": {
    "id": "doc_123",
    "title": "Project Notes",
    "content": "Hi team. Hi again.",
    "createdAt": "2026-04-16T12:00:00.000Z",
    "updatedAt": "2026-04-16T12:05:00.000Z"
  },
  "replacementsApplied": 3,
  "changeResults": [
    { "index": 0, "replacementsApplied": 2 },
    { "index": 1, "replacementsApplied": 1 }
  ]
}
```

`replacementsApplied` is the total across the entire ordered request. `changeResults` reports how many replacements each requested change produced after being applied to the current working copy of the document.

## Behavior

### Ordered execution

Changes are applied sequentially. The output of one change becomes the input to the next change.

Example:

```json
{
  "changes": [
    { "find": "alpha", "replaceWith": "beta" },
    { "find": "beta", "replaceWith": "gamma" }
  ]
}
```

If the first change introduces text that the second change matches, the second change should apply to the updated content. This behavior is intentional and should be documented clearly in the README and tests.

### Atomicity

The request is atomic with respect to validation and persistence:

- If the target document does not exist, return `404`
- If the request body is invalid, return `400`
- If validation fails, do not apply or persist any changes
- If validation succeeds, execute all changes against an in-memory working copy and persist once at the end if the content changed

This keeps the runtime behavior easy to reason about and avoids partial writes caused by malformed input.

### No-match behavior

If the document exists and the request is valid, but one or more changes find no match:

- the request still returns `200`
- the document remains unchanged for those specific changes
- each unmatched change reports `replacementsApplied: 0`

If all changes are valid but none match, the response returns:

- the unchanged document
- total `replacementsApplied: 0`
- `changeResults` with zero counts for every item

The document should only be saved and receive a new `updatedAt` value when the final content differs from the stored content.

## Validation

The route should validate the request body before applying any changes.

Required checks:

- `changes` must exist
- `changes` must be an array
- `changes` must contain at least one item
- each `changes[i].find` must be a non-empty string
- each `changes[i].replaceWith` must be a string
- each optional `changes[i].replaceAll` must be a boolean when present
- each optional `changes[i].caseSensitive` must be a boolean when present

Error messages should point to the specific invalid item when possible. Examples:

- `changes must be a non-empty array`
- `changes[0].find must be a non-empty string`
- `changes[1].replaceWith must be a string`
- `changes[2].replaceAll must be a boolean`

This validation strategy intentionally sets up future extensions cleanly. For example, if a later change adds `occurrence`, the route can reject invalid combinations such as `occurrence` together with `replaceAll`.

## Implementation Approach

The preferred implementation keeps the current single-change replacement logic as the primitive operation.

Recommended structure:

- keep `applyReplacement(content, options)` as the core single-change utility
- add a bulk orchestration function that:
  - accepts `content` and `changes`
  - loops through changes in order
  - applies each change to a working string
  - accumulates per-change results and total replacements
  - returns final content plus result metadata
- update the document patch route to validate `changes`, call the bulk orchestrator, and save once if the final content changed

This approach is preferred over adding a second endpoint or supporting multiple request formats. It minimizes API surface area, keeps the migration simple inside this repo, and makes likely follow-on features easier to implement.

## Testing Strategy

The implementation should include route-level and service-level coverage for:

- one-item `changes` requests
- multiple ordered changes
- later changes matching text introduced by earlier changes
- no-match changes reporting zero counts
- total `replacementsApplied` matching the sum of per-change counts
- invalid nested change items returning `400`
- missing documents returning `404`
- unchanged document responses preserving `updatedAt`

README examples should be updated to show the canonical `changes` request body for both single and bulk replacement.

## Future Extensions

This design intentionally leaves several clean next steps:

- `dryRun` as a top-level request flag on the same endpoint
- `occurrence` as a per-change option for replacing a specific match
- per-change metadata beyond counts, such as status or preview details
- version or `If-Match` support for stale-write protection

These extensions fit naturally because the write path is now modeled as an ordered list of change operations rather than a one-off mutation shape.
