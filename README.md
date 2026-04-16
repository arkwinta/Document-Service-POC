# Document Service POC

An in-memory plain-text document API for creating, listing, reading, deleting, replacing text within document content, and searching for substrings with snippets.

The service supports:

- document replacement with first-match or replace-all behavior
- substring search across all documents or a selected subset
- case-sensitive and case-insensitive matching

## Requirements

- Node.js >=20.19.0
- npm

## Setup

```bash
npm install
```

## Local Run

```bash
npm run dev
```

By default the server listens on `http://localhost:3000`.

## Build and Run

```bash
npm run build
npm start
```

## Tests

```bash
npm test
npm run typecheck
```

## API Summary

- `POST /documents`
- `GET /documents`
- `GET /documents/:id`
- `PATCH /documents/:id`
- `DELETE /documents/:id`
- `GET /search`

## Sample Requests

Set a base URL once and reuse it in the examples below:

```bash
BASE_URL=http://localhost:3000
```

### Create a document

```bash
curl -i -X POST "$BASE_URL/documents" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Project Notes",
    "content": "Hello world. Hello again."
  }'
```

### List documents

```bash
curl -i "$BASE_URL/documents"
```

### Get one document

Replace `DOCUMENT_ID` with the id returned from create/list.

```bash
curl -i "$BASE_URL/documents/DOCUMENT_ID"
```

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

### Replace with case-sensitive matching

```bash
curl -i -X PATCH "$BASE_URL/documents/DOCUMENT_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "changes": [
      {
        "find": "Hello",
        "replaceWith": "Hi",
        "caseSensitive": true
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
        "replaceWith": "Hi"
      },
      {
        "find": "Hi",
        "replaceWith": "Hey"
      }
    ]
  }'
```

### Patch response shape

Successful patch requests return the updated document, the total replacement count, and per-change counts in request order.

```json
{
  "document": {
    "id": "DOCUMENT_ID",
    "title": "Project Notes",
    "content": "Hey world. Hey again.",
    "createdAt": "2026-04-16T12:00:00.000Z",
    "updatedAt": "2026-04-16T12:05:00.000Z"
  },
  "replacementsApplied": 2,
  "changeResults": [
    { "index": 0, "replacementsApplied": 1 },
    { "index": 1, "replacementsApplied": 1 }
  ]
}
```

### Search all documents

`q` is required.

```bash
curl -i "$BASE_URL/search?q=Hello"
```

You can also limit the number of matches returned per document.

```bash
curl -i "$BASE_URL/search?q=Hello&limitPerDocument=2"
```

### Search specific documents via comma-separated `documentIds`

```bash
curl -i "$BASE_URL/search?q=Hello&documentIds=DOC_ID_1,DOC_ID_2"
```

### Search specific documents via repeated `documentIds`

```bash
curl -i "$BASE_URL/search?q=Hello&documentIds=DOC_ID_1&documentIds=DOC_ID_2"
```

### Case-sensitive search

```bash
curl -i "$BASE_URL/search?q=Hello&caseSensitive=true"
```

### Delete a document

```bash
curl -i -X DELETE "$BASE_URL/documents/DOCUMENT_ID"
```

## Error Behavior

- `404` for `documentId does not exist`
- `404` for `one or more requested documentIds do not exist`
- `400` for invalid `q`
- `400` for invalid `caseSensitive`
- `413` for patch requests that exceed configured body-size, change-count, or stored-content limits

Validation errors are returned as `400` responses with representative messages such as:

- create payloads must include a non-empty `title` and a string `content`
- patch payloads must include a non-empty `changes` array, and each change item must include a non-empty `find`, a string `replaceWith`, and optional boolean `replaceAll` / `caseSensitive`
- search query parameters must include a non-empty `q`, optional boolean `caseSensitive`, and optional positive-integer `limitPerDocument`

The API also returns `400` when an explicit `documentIds` filter is empty and `404` when one or more requested `documentIds` do not exist.

## API Design Rationale

- Documents are stored in memory so the service stays small, easy to run, and easy to reset.
- The document resource uses standard REST-style endpoints for create, read, and delete, while `PATCH /documents/:id` performs targeted text replacement inside document content.
- `PATCH /documents/:id` now accepts a canonical `changes` array so single and bulk replacement share one request model, and future extensions like `dryRun` or occurrence targeting can reuse the same endpoint.
- Bulk patch changes are applied in order, so later entries can match text introduced by earlier entries.
- Search is a separate `GET /search` endpoint because it is read-only and naturally query-driven.
- Search can target all documents by default or a requested subset via `documentIds`, which keeps the API flexible without adding more endpoints.
- `replaceAll` and `caseSensitive` are explicit booleans so the request intent is easy to read from the wire.
- `limitPerDocument` is exposed on search so callers can cap per-document result volume without changing the endpoint shape.

## Performance Considerations

- In-memory storage makes reads and writes fast for small datasets, but the data is lost when the process restarts.
- Search scans the requested document set linearly, which is simple and predictable for a proof of concept.
- The API returns document summaries for listing so callers avoid fetching full content unless they need it.
- `limitPerDocument` can cap search results per document and reduce payload size for broad searches.
- Patch requests are guarded by configurable limits for request body size, change count, and stored document size so the in-memory write path stays predictable by default.

## Patch Limits

Patch guardrails are configurable through environment variables:

- `MAX_PATCH_CHANGES` defaults to `100`
- `MAX_PATCH_CONTENT_BYTES` defaults to `2097152` (`2MB`)
- `MAX_PATCH_REQUEST_BYTES` defaults to `524288` (`512KB`)

Patch requests return `413` with a JSON error body when the configured request, change-count, or document-size limits are exceeded.

Higher limits are possible, but they should be paired with additional large-file validation and performance testing.

## Current Limitations

- Storage is in memory, so documents reset when the process restarts.
- There is no authentication or authorization
- There is no concurrency control or versioning yet.
- Patch requests apply ordered `changes` within a single `PATCH /documents/:id` call, but there is no separate bulk replacement endpoint.
- Unknown `documentIds` in search return `404` rather than silently skipping missing documents.
