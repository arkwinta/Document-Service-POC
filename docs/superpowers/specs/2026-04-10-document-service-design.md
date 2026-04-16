# Document Service POC Design

Date: 2026-04-10
Status: Draft for review

## Overview

This project is a proof-of-concept API for managing plain-text documents, applying text replacements, and searching document content. The system is intentionally small and in-memory so the implementation can focus on API design, correctness, and testability rather than persistence concerns.

The minimum implementation will support:

- Creating, listing, retrieving, and deleting documents
- Replacing text in a single document and returning the updated content
- Searching one or more documents and returning contextual snippets
- Unit tests for core replace and search logic, including a large-document test or benchmark-style test
- Documentation with setup, usage, API rationale, and performance notes

The initial design should leave room to add optional features later, especially bulk replacements, without forcing a redesign of the main write path.

## Goals

- Build a clean TypeScript Node API with predictable JSON responses
- Keep the core logic in small pure services that are easy to unit test
- Make search and replace use the same matching model so behavior is consistent
- Keep the initial implementation simple enough to finish quickly
- Leave a low-friction path for future bulk replacement support

## Non-Goals

- Persistent storage or database integration
- Authentication or authorization
- Rich text or binary document handling
- Advanced ranking, stemming, or fuzzy search
- Production-grade concurrency control in the initial implementation

## Technical Choices

### Runtime and tooling

- Language: TypeScript
- Runtime: Node.js
- HTTP framework: Fastify
- Testing: Vitest
- Build/dev tooling: `tsc` for typechecking and `tsx` for local development

### Why Fastify

Fastify fits this project well because it keeps the HTTP layer lightweight while providing strong TypeScript support and straightforward request validation. That matters for a POC where the API contract should be explicit but the overall codebase should remain small.

### Why no Vite

This is an API-only project, so Vite does not add much value. Using `tsx` for local execution and `tsc` for typechecking keeps the toolchain smaller and easier to explain in the README.

## High-Level Architecture

The application should be organized as a thin HTTP layer on top of pure domain services:

- `server` boots the Fastify app and registers routes
- `routes/documents` handles document CRUD and replacement requests
- `routes/search` handles search requests
- `document-store` manages the in-memory `Map<string, Document>`
- `change-service` applies single-document replacements
- `search-service` scans documents and produces contextual match results

The routes should validate inputs, call the relevant service, and translate outcomes into HTTP responses. The services should contain the core behavior and remain independent of Fastify so they can be unit tested directly.

## Data Model

Documents are plain text with basic metadata:

```ts
type Document = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};
```

Notes:

- `id` can be generated as a string UUID or another simple unique identifier
- timestamps should be ISO 8601 strings
- `updatedAt` changes whenever content or metadata changes

## API Design

The API uses a lean REST-style shape with documents as the main resource.

### Endpoints

- `POST /documents`
  Creates a document
- `GET /documents`
  Lists documents
- `GET /documents/:id`
  Returns one document
- `DELETE /documents/:id`
  Deletes one document
- `PATCH /documents/:id`
  Applies a text replacement to one document
- `GET /search`
  Searches one or more documents for matching text snippets

### Create document

Request body:

```json
{
  "title": "Project Notes",
  "content": "Initial content"
}
```

Response body:

```json
{
  "document": {
    "id": "doc_123",
    "title": "Project Notes",
    "content": "Initial content",
    "createdAt": "2026-04-10T14:00:00.000Z",
    "updatedAt": "2026-04-10T14:00:00.000Z"
  }
}
```

### List documents

Minimum response shape:

```json
{
  "documents": [
    {
      "id": "doc_123",
      "title": "Project Notes",
      "createdAt": "2026-04-10T14:00:00.000Z",
      "updatedAt": "2026-04-10T14:00:00.000Z"
    }
  ]
}
```

The list endpoint should return metadata only, not full content, to avoid large payloads when documents are large.

### Replace request

Request body:

```ts
type ReplaceRequest = {
  find: string;
  replaceWith: string;
  replaceAll?: boolean;
  caseSensitive?: boolean;
};
```

Default behavior:

- `replaceAll` defaults to `false`
- `caseSensitive` defaults to `false`

Response body:

```json
{
  "document": {
    "id": "doc_123",
    "title": "Project Notes",
    "content": "Updated content",
    "createdAt": "2026-04-10T14:00:00.000Z",
    "updatedAt": "2026-04-10T14:05:00.000Z"
  },
  "replacementsApplied": 1
}
```

### Search request

`GET /search` query parameters:

- `q`: required search text
- `documentIds`: optional repeated or comma-separated list of document IDs
- `caseSensitive`: optional boolean, default `false`
- `limitPerDocument`: optional integer for capping matches returned per document

Response shape:

```ts
type SearchResponse = {
  query: string;
  caseSensitive: boolean;
  results: Array<{
    documentId: string;
    title: string;
    matches: Array<{
      start: number;
      end: number;
      snippet: string;
    }>;
  }>;
};
```

## Core Behavior

### Replacement behavior

- Replacement operates on a single document per request
- Matching is case-insensitive by default so replace behavior aligns with default search behavior
- If `caseSensitive` is `true`, replacement uses exact case-sensitive matching
- By default, only the first occurrence is replaced
- If `replaceAll` is `true`, all matching occurrences are replaced
- The response includes `replacementsApplied` so the caller can confirm what happened

### No-match behavior

If the target document exists but no match is found, the API should still return `200` with the unchanged document and `replacementsApplied: 0`. This keeps the write path easy to consume programmatically and avoids treating an expected no-op as an error.

### Search behavior

- Search is case-insensitive by default
- Multiple matches per document are supported
- Each match returns character offsets and a contextual snippet
- If `documentIds` is omitted, search across all documents in the store
- Search should preserve original content in snippets while matching against either the original text or a normalized lowercase view depending on the `caseSensitive` flag

### Snippet generation

For each match, return a short window of surrounding content using 40 characters before and 40 characters after the matched range, truncated at document boundaries. This keeps snippet behavior deterministic and easy to test.

## Error Handling

All error responses should use a consistent JSON shape:

```ts
type ErrorBody = {
  error: string;
  code: number;
};
```

Expected cases:

- `400` for invalid payloads or invalid query parameters
- `404` for missing documents
- `500` for unexpected server failures

Examples of `400` cases:

- missing or empty `title` on document creation
- missing `content` on document creation
- missing or empty `find` on replacement
- missing or empty `q` on search
- invalid boolean values for `replaceAll` or `caseSensitive`

Error messages should be specific and action-oriented so API consumers can correct requests quickly.

## Performance Considerations

The initial implementation should prefer simple, near-linear scanning over premature indexing.

### Replace

For the minimum version, replacement can be implemented by scanning the document content with a normalized view when case-insensitive matching is requested. For `replaceAll`, the implementation should continue scanning forward rather than repeatedly restarting from the beginning.

### Search

Search can be implemented as a straightforward scan through each target document. This is acceptable for a POC because:

- the logic remains easy to reason about
- unit tests can verify correctness thoroughly
- the README can explain that repeated large-scale searches are the point where an inverted index becomes attractive

### Large documents

The system should assume documents may be 10MB or larger. The implementation does not need streaming for the POC, but the README should document that in-memory scans are roughly linear in document size and repeated cross-document search may become expensive.

## Extensibility

The initial design should make later features easy to add without restructuring the whole service.

### Bulk replacements

Bulk replacement is the preferred first optional extension after the minimum implementation. The cleanest path is to keep the current single-replace logic in a reusable service function, then later allow a request shape like:

```ts
type BulkReplaceRequest = {
  changes: Array<{
    find: string;
    replaceWith: string;
    replaceAll?: boolean;
    caseSensitive?: boolean;
  }>;
};
```

Changes should be applied in order, with the output of one change becoming the input to the next.

### Concurrency control

Versioning or ETag support is intentionally deferred. It is useful, but it introduces API and storage changes that are larger than bulk replacement. If added later, each document should gain a version field and write requests should reject stale versions with a conflict response.

### Search indexing

An in-memory inverted index is a stretch goal only. If added, it should be optional and clearly documented as a trade-off between index maintenance cost and faster repeated searches.

## Testing Strategy

The project should emphasize unit tests around the pure services.

### Change service tests

- replace first occurrence
- replace all occurrences
- case-insensitive replacement
- case-sensitive replacement
- no match returns unchanged content and zero replacements
- empty `find` is rejected

### Search service tests

- single match in one document
- multiple matches in one document
- matches across multiple documents
- case-insensitive default behavior
- case-sensitive opt-in behavior
- snippet extraction around beginning, middle, and end-of-document matches

### Larger-input coverage

Include at least one larger-document test or benchmark-style test that exercises replacement and/or search on multi-megabyte text. The goal is not a strict performance gate, but evidence that the implementation handles larger input sensibly.

### Route-level coverage

Route tests are optional but recommended for request validation and status-code behavior, especially for:

- `400` validation failures
- `404` missing document
- successful document creation and replacement

## Documentation Requirements

The README should include:

- setup and local run instructions
- how to execute tests
- sample `curl` requests for each endpoint
- a short explanation of the API design choices
- performance considerations and trade-offs
- a note that storage is in-memory and resets on process restart

## Proposed Project Structure

```text
src/
  server.ts
  routes/
    documents.ts
    search.ts
  services/
    document-store.ts
    change-service.ts
    search-service.ts
  types.ts
test/
  change-service.test.ts
  search-service.test.ts
  routes.test.ts
README.md
```

## Open Decisions Resolved

- API-only scope: yes
- Document type: plain text with basic metadata
- Default search behavior: case-insensitive
- Default replace behavior: case-insensitive for consistency with search
- Replace scope: first occurrence by default, `replaceAll` available as an option
- First optional extension to prefer later: bulk replacements

## Implementation Boundary

This spec covers a single POC-sized implementation. It is intentionally narrow enough to support one implementation plan without decomposition into separate sub-projects.
