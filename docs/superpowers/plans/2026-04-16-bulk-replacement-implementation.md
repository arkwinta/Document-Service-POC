# Bulk Replacement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add canonical bulk replacement support on `PATCH /documents/:id` using a `changes` array, with atomic validation, per-change counts, and updated documentation.

**Architecture:** Keep the existing single-change replacement logic in `src/services/change-service.ts` as the primitive operation. Add a focused bulk orchestration service that applies ordered changes to a working copy, then update the document patch route to validate the canonical `changes` request body, call the bulk service, and persist once only when the final content changes.

**Tech Stack:** TypeScript, Node.js, Fastify, Vitest

---

## File Structure

- Create: `src/services/bulk-replacement-service.ts`
  Orchestrates ordered bulk replacements by calling the existing single-change replacement utility for each change, accumulating total and per-change counts.
- Create: `test/bulk-replacement-service.test.ts`
  Unit tests for ordered execution, no-match behavior, and total/per-change result aggregation.
- Modify: `src/types.ts`
  Replace the old single-change request type with canonical bulk request and response helper types.
- Modify: `src/routes/documents.ts`
  Validate `changes`, call the bulk service, and return `changeResults` plus total `replacementsApplied`.
- Modify: `test/app.test.ts`
  Update patch route tests to use the canonical `changes` body and cover nested validation errors plus per-change counts.
- Modify: `README.md`
  Update patch request examples, API rationale, and current limitations to reflect canonical bulk replacement.

### Task 1: Add the bulk orchestration service

**Files:**
- Create: `src/services/bulk-replacement-service.ts`
- Create: `test/bulk-replacement-service.test.ts`
- Reuse: `src/services/change-service.ts`

- [ ] **Step 1: Write the failing bulk service test**

Create `test/bulk-replacement-service.test.ts` with:

```ts
import { describe, expect, it } from "vitest";
import { applyReplacementBatch } from "../src/services/bulk-replacement-service.js";

describe("applyReplacementBatch", () => {
  it("applies ordered changes and returns total plus per-change counts", () => {
    const result = applyReplacementBatch("Hello world, hello again", [
      { find: "hello", replaceWith: "hi", replaceAll: true },
      { find: "world", replaceWith: "team" },
    ]);

    expect(result).toEqual({
      content: "hi team, hi again",
      replacementsApplied: 3,
      changeResults: [
        { index: 0, replacementsApplied: 2 },
        { index: 1, replacementsApplied: 1 },
      ],
    });
  });

  it("lets later changes match text introduced by earlier changes", () => {
    const result = applyReplacementBatch("alpha", [
      { find: "alpha", replaceWith: "beta" },
      { find: "beta", replaceWith: "gamma" },
    ]);

    expect(result).toEqual({
      content: "gamma",
      replacementsApplied: 2,
      changeResults: [
        { index: 0, replacementsApplied: 1 },
        { index: 1, replacementsApplied: 1 },
      ],
    });
  });

  it("returns zero counts for valid changes that do not match", () => {
    const result = applyReplacementBatch("Hello world", [
      { find: "goodbye", replaceWith: "hi" },
      { find: "planet", replaceWith: "team" },
    ]);

    expect(result).toEqual({
      content: "Hello world",
      replacementsApplied: 0,
      changeResults: [
        { index: 0, replacementsApplied: 0 },
        { index: 1, replacementsApplied: 0 },
      ],
    });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
npm test -- test/bulk-replacement-service.test.ts
```

Expected: FAIL with a module-not-found error for `../src/services/bulk-replacement-service.js` or a missing export for `applyReplacementBatch`.

- [ ] **Step 3: Write the minimal bulk orchestration service**

Create `src/services/bulk-replacement-service.ts` with:

```ts
import { applyReplacement, type ReplacementOptions } from "./change-service.js";

export interface ChangeResult {
  index: number;
  replacementsApplied: number;
}

export interface BatchReplacementResult {
  content: string;
  replacementsApplied: number;
  changeResults: ChangeResult[];
}

export function applyReplacementBatch(
  content: string,
  changes: ReplacementOptions[],
): BatchReplacementResult {
  let currentContent = content;
  let totalReplacementsApplied = 0;
  const changeResults: ChangeResult[] = [];

  for (const [index, change] of changes.entries()) {
    const result = applyReplacement(currentContent, change);
    currentContent = result.content;
    totalReplacementsApplied += result.replacementsApplied;
    changeResults.push({
      index,
      replacementsApplied: result.replacementsApplied,
    });
  }

  return {
    content: currentContent,
    replacementsApplied: totalReplacementsApplied,
    changeResults,
  };
}
```

- [ ] **Step 4: Run the bulk service test to verify it passes**

Run:

```bash
npm test -- test/bulk-replacement-service.test.ts
```

Expected: PASS with `3` tests passing in `test/bulk-replacement-service.test.ts`.

- [ ] **Step 5: Commit the bulk orchestration service**

Run:

```bash
git add src/services/bulk-replacement-service.ts test/bulk-replacement-service.test.ts
git commit -m "feat: add bulk replacement orchestration service"
```

Expected: commit succeeds and only stages the new service and its tests.

### Task 2: Update the document patch API to use canonical `changes`

**Files:**
- Modify: `src/types.ts`
- Modify: `src/routes/documents.ts`
- Modify: `test/app.test.ts`
- Reuse: `src/services/bulk-replacement-service.ts`

- [ ] **Step 1: Write the failing route tests for canonical bulk patch behavior**

Update `test/app.test.ts` by replacing the existing patch payload expectations with these route tests:

```ts
  it("patches a document with ordered changes and reports per-change counts", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "Hello world, hello again",
      },
    });

    const created = createResponse.json().document as {
      id: string;
      title: string;
      content: string;
      createdAt: string;
      updatedAt: string;
    };

    const patchResponse = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        changes: [
          { find: "hello", replaceWith: "hi", replaceAll: true },
          { find: "world", replaceWith: "team" },
        ],
      },
    });

    expect(patchResponse.statusCode).toBe(200);
    expect(patchResponse.json()).toEqual({
      document: {
        ...created,
        content: "hi team, hi again",
        updatedAt: expect.any(String),
      },
      replacementsApplied: 3,
      changeResults: [
        { index: 0, replacementsApplied: 2 },
        { index: 1, replacementsApplied: 1 },
      ],
    });
  });

  it("returns a 400 JSON error when changes is missing", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "Hello world",
      },
    });

    const created = createResponse.json().document as { id: string };

    const patchResponse = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {},
    });

    expect(patchResponse.statusCode).toBe(400);
    expect(patchResponse.json()).toEqual({
      error: "changes must be a non-empty array",
      code: 400,
    });
  });

  it("returns a 400 JSON error when changes is empty", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "Hello world",
      },
    });

    const created = createResponse.json().document as { id: string };

    const patchResponse = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        changes: [],
      },
    });

    expect(patchResponse.statusCode).toBe(400);
    expect(patchResponse.json()).toEqual({
      error: "changes must be a non-empty array",
      code: 400,
    });
  });

  it("returns a 400 JSON error when a nested change has an empty find", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "Hello world",
      },
    });

    const created = createResponse.json().document as { id: string };

    const patchResponse = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        changes: [{ find: "   ", replaceWith: "hi" }],
      },
    });

    expect(patchResponse.statusCode).toBe(400);
    expect(patchResponse.json()).toEqual({
      error: "changes[0].find must be a non-empty string",
      code: 400,
    });
  });

  it("returns a 400 JSON error when a nested change has an invalid replaceAll", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "Hello world",
      },
    });

    const created = createResponse.json().document as { id: string };

    const patchResponse = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        changes: [{ find: "hello", replaceWith: "hi", replaceAll: "yes" }],
      },
    });

    expect(patchResponse.statusCode).toBe(400);
    expect(patchResponse.json()).toEqual({
      error: "changes[0].replaceAll must be a boolean",
      code: 400,
    });
  });

  it("returns the unchanged document and zeroed changeResults when no bulk changes match", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "Hello world",
      },
    });

    const created = createResponse.json().document as {
      id: string;
      title: string;
      content: string;
      createdAt: string;
      updatedAt: string;
    };

    const patchResponse = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        changes: [
          { find: "goodbye", replaceWith: "hi" },
          { find: "planet", replaceWith: "team" },
        ],
      },
    });

    expect(patchResponse.statusCode).toBe(200);
    expect(patchResponse.json()).toEqual({
      document: created,
      replacementsApplied: 0,
      changeResults: [
        { index: 0, replacementsApplied: 0 },
        { index: 1, replacementsApplied: 0 },
      ],
    });
  });
```

- [ ] **Step 2: Run the targeted route test to verify it fails**

Run:

```bash
npm test -- test/app.test.ts
```

Expected: FAIL in the updated patch-route tests because the route still expects `find` and `replaceWith` at the top level.

- [ ] **Step 3: Update the shared types for canonical bulk requests**

Modify `src/types.ts` so the replacement-related types become:

```ts
export type ReplaceChange = {
  find: string;
  replaceWith: string;
  replaceAll?: boolean;
  caseSensitive?: boolean;
};

export type BulkReplaceRequest = {
  changes: ReplaceChange[];
};

export type ChangeResult = {
  index: number;
  replacementsApplied: number;
};
```

Keep the existing `Document`, `DocumentSummary`, `SearchMatch`, `SearchResult`, and `ErrorBody` types unchanged.

- [ ] **Step 4: Update the document patch route to validate `changes` and call the bulk service**

Modify `src/routes/documents.ts` so the patch handler uses:

```ts
import { applyReplacementBatch } from "../services/bulk-replacement-service.js";
import type { ReplaceChange } from "../types.js";

type PatchDocumentBody = {
  changes?: unknown;
};

function validateChanges(value: unknown): { ok: true; changes: ReplaceChange[] } | { ok: false; error: string } {
  if (!Array.isArray(value) || value.length === 0) {
    return { ok: false, error: "changes must be a non-empty array" };
  }

  const changes: ReplaceChange[] = [];

  for (const [index, change] of value.entries()) {
    if (typeof change !== "object" || change === null) {
      return { ok: false, error: `changes[${index}] must be an object` };
    }

    const candidate = change as {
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

    if (
      candidate.caseSensitive !== undefined &&
      typeof candidate.caseSensitive !== "boolean"
    ) {
      return { ok: false, error: `changes[${index}].caseSensitive must be a boolean` };
    }

    changes.push({
      find: candidate.find,
      replaceWith: candidate.replaceWith,
      replaceAll: candidate.replaceAll,
      caseSensitive: candidate.caseSensitive,
    });
  }

  return { ok: true, changes };
}
```

Then update the patch handler body to:

```ts
    const body = (request.body ?? {}) as PatchDocumentBody;
    const validation = validateChanges(body.changes);

    if (!validation.ok) {
      return sendError(reply, 400, validation.error);
    }

    const replacement = applyReplacementBatch(document.content, validation.changes);

    if (replacement.replacementsApplied === 0) {
      return {
        document,
        replacementsApplied: 0,
        changeResults: replacement.changeResults,
      };
    }

    const updatedDocument = store.save({
      ...document,
      content: replacement.content,
      updatedAt: new Date().toISOString(),
    });

    return {
      document: updatedDocument,
      replacementsApplied: replacement.replacementsApplied,
      changeResults: replacement.changeResults,
    };
```

- [ ] **Step 5: Run the route tests to verify they pass**

Run:

```bash
npm test -- test/app.test.ts
```

Expected: PASS with the updated patch-route expectations and all pre-existing route tests still green.

- [ ] **Step 6: Commit the canonical bulk patch API**

Run:

```bash
git add src/types.ts src/routes/documents.ts test/app.test.ts
git commit -m "feat: switch document patching to canonical bulk changes"
```

Expected: commit succeeds with only the route, shared types, and route tests staged.

### Task 3: Update README examples and run full verification

**Files:**
- Modify: `README.md`
- Verify: `test/change-service.test.ts`
- Verify: `test/search-service.test.ts`
- Verify: `test/bulk-replacement-service.test.ts`
- Verify: `test/app.test.ts`

- [ ] **Step 1: Update the README patch examples to use `changes`**

Replace the patch request examples in `README.md` with:

````md
### Replace the first match

This updates the first match only because `replaceAll` is omitted or `false`.

```bash
curl -i -X PATCH "$BASE_URL/documents/DOCUMENT_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "changes": [
      {
        "find": "Hello",
        "replaceWith": "Hi"
      }
    ]
  }'
```

### Replace all matches

```bash
curl -i -X PATCH "$BASE_URL/documents/DOCUMENT_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "changes": [
      {
        "find": "Hello",
        "replaceWith": "Hi",
        "replaceAll": true
      }
    ]
  }'
```

### Apply multiple changes in order

```bash
curl -i -X PATCH "$BASE_URL/documents/DOCUMENT_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "changes": [
      {
        "find": "Hello",
        "replaceWith": "Hi",
        "replaceAll": true
      },
      {
        "find": "world",
        "replaceWith": "team"
      }
    ]
  }'
```
````

Also update the error behavior text so patch validation refers to `changes` and nested item validation rather than top-level `find` and `replaceWith`.

- [ ] **Step 2: Add a short API rationale note for canonical bulk patching**

Add this bullet under `## API Design Rationale` in `README.md`:

```md
- `PATCH /documents/:id` now accepts a canonical `changes` array so single and bulk replacement share one request model, and future extensions like `dryRun` or occurrence targeting can reuse the same endpoint.
```

- [ ] **Step 3: Run the full test suite and typecheck**

Run:

```bash
npm test
npm run typecheck
```

Expected:

```text
Test Files  4 passed
Tests       all passing
```

and `npm run typecheck` exits with no TypeScript errors.

- [ ] **Step 4: Commit the docs and verification checkpoint**

Run:

```bash
git add README.md
git commit -m "docs: document canonical bulk replacement requests"
```

Expected: commit succeeds after tests and typecheck are green.
