# Document Service POC

An in-memory plain-text document API for creating, listing, reading, updating, deleting, and searching documents.

The service supports:

- document replacement with first-match or replace-all behavior
- full-text search across all documents or a selected subset
- case-sensitive and case-insensitive matching

## Requirements

- Node.js 20+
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
    "find": "Hello",
    "replaceWith": "Hi"
  }'
```

### Replace all matches

```bash
curl -i -X PATCH "$BASE_URL/documents/DOCUMENT_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "find": "Hello",
    "replaceWith": "Hi",
    "replaceAll": true
  }'
```

### Search all documents

`q` is required.

```bash
curl -i "$BASE_URL/search?q=Hello"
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

## Error Behavior

- `404` for `documentId does not exist`
- `404` for `one or more requested documentIds do not exist`
- `400` for invalid `q`
- `400` for invalid `caseSensitive`

The API also returns `400` when an explicit `documentIds` filter is empty and when `limitPerDocument` is not a positive integer.

## API Design Rationale

- Documents are stored in memory so the service stays small, easy to run, and easy to reset.
- The document resource uses standard REST-style endpoints for create, read, update, and delete.
- Replacement is a `PATCH` operation because it mutates document content without replacing the whole document payload.
- Search is a separate `GET /search` endpoint because it is read-only and naturally query-driven.
- Search can target all documents by default or a requested subset via `documentIds`, which keeps the API flexible without adding more endpoints.
- `replaceAll` and `caseSensitive` are explicit booleans so the request intent is easy to read from the wire.

## Performance Considerations

- In-memory storage makes reads and writes fast for small datasets, but the data is lost when the process restarts.
- Search scans the requested document set linearly, which is simple and predictable for a proof of concept.
- The API returns document summaries for listing so callers avoid fetching full content unless they need it.
- `limitPerDocument` can cap search results per document and reduce payload size for broad searches.

## Current Limitations

- Storage is in memory, so documents reset when the process restarts.
- There is no authentication or authorization yet.
- There is no concurrency control or versioning yet.
- There is no bulk replacement endpoint yet.
- Unknown `documentIds` in search return `404` rather than silently skipping missing documents.

