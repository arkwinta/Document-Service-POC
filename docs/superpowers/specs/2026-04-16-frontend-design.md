# Frontend Design — Document Service POC

A lightweight, zero-build frontend served by the existing Fastify backend. Provides full CRUD, text replacement, and search through a single stacked-section page.

## Decisions

- **Tech:** Vanilla HTML + ES modules + plain JS. No framework, no bundler.
- **Serving:** `@fastify/static` registered in `buildApp()`, pointed at `public/`.
- **Layout:** Single page, stacked sections — all visible at once.
- **Scope:** Full backend coverage: create, list, view, delete, change (PATCH), search.
- **Styling:** ~50-80 lines of handwritten CSS. System font, card-per-section, muted colors.
- **State:** Shared mutable `state.js` object (no pub/sub). Cross-section coordination via callbacks wired in `main.js`.
- **Errors:** Inline per-section, using backend error messages. No client-side validation.
- **Testing:** Manual browser testing for UI. One Vitest test to confirm `GET /` returns HTML.
- **Future:** Layout structured so a later move to master-detail (left list / right detail) is a layout-only change, not a rewrite.

## File Layout

```
public/
  index.html        — single page with section containers
  styles.css        — handwritten CSS (~50-80 lines)
  api.js            — fetch wrapper, one function per endpoint
  state.js          — shared state: documents list + selected IDs
  documents.js      — list + create form + delete + select checkboxes
  change.js         — find/replace form targeting a selected document
  search.js         — search form + scoped results display
  main.js           — entry point: imports sections, wires callbacks
```

**Changes to existing files:**

- `package.json` — add `@fastify/static` dependency.
- `src/app.ts` — register `@fastify/static` pointing at `public/` in `buildApp()`.

## API Client (`api.js`)

A thin `fetch` wrapper. One exported `api` object with methods:

- `api.listDocuments()` — `GET /documents`
- `api.createDocument(title, content)` — `POST /documents`
- `api.getDocument(id)` — `GET /documents/:id`
- `api.deleteDocument(id)` — `DELETE /documents/:id`
- `api.patchDocument(id, payload)` — `PATCH /documents/:id`
- `api.search({ q, caseSensitive, limitPerDocument, documentIds })` — `GET /search`

An `ApiError` class carries the backend's error string and HTTP status for section modules to display.

Conventions: `encodeURIComponent` on IDs in path segments. Search uses repeated `documentIds` query params (safer than comma-separated). `204 No Content` handled for DELETE.

## Shared State (`state.js`)

```js
export const state = {
  documents: [],          // DocumentSummary[]
  selectedIds: new Set(), // Set<string>
};

export function pruneSelectedIds() { /* drops IDs not in state.documents */ }
```

No pub/sub. Sections read `state` directly. Cross-section updates happen through callbacks wired by `main.js`.

## Section Modules

### `documents.js` — list, create, view, delete, select

**Exports:** `init(container, { onListChanged })`, `refreshList()`, `render()`.

- **Create form:** title + content fields. On submit: `api.createDocument`, refetch list, call `onListChanged`.
- **Document rows:** title, timestamps, plus:
  - Checkbox — toggles `state.selectedIds` for search scoping.
  - "View" button — fetches full document via `api.getDocument`, shows content in an expandable area.
  - "Delete" button — `api.deleteDocument`, refetch list, call `onListChanged`.
- **Selection header:** "Select all / Clear" links.

### `change.js` — find/replace

**Exports:** `init(container, { onDocumentChanged })`, `renderPicker()`.

- **Document picker:** `<select>` dropdown populated from `state.documents`.
- **Form fields:** find (text), replaceWith (text), replaceAll (checkbox), caseSensitive (checkbox).
- **Submit:** `api.patchDocument`. Shows updated content and replacement count inline. Calls `onDocumentChanged` on success so the document list refetches.

### `search.js` — query and results

**Exports:** `init(container)`, `renderScopeIndicator()`.

- **Scope indicator:** "Searching all documents" or "Searching N of M documents" with a "clear" link. Reads `state.selectedIds`.
- **Form fields:** query (text), caseSensitive (checkbox), limitPerDocument (number, optional).
- **Submit:** `api.search` with query + selected IDs. Results grouped by document title, each match's snippet rendered with `<mark>` highlighting.

### `main.js` — wiring

Imports all section modules. Calls `init()` on each, passing containers and cross-section callbacks:

- `documents.onListChanged` → `pruneSelectedIds()`, `change.renderPicker()`, `search.renderScopeIndicator()`.
- `change.onDocumentChanged` → `documents.refreshList()`.

## Error Handling

- Each section has a small error div above its form.
- On `ApiError`, the backend's error message is shown in that div.
- Error clears on the next submit attempt.
- No client-side validation (backend validates, localhost round trip is instant).
- No special handling for 500s beyond the generic backend message.
- No toast/banner/retry system.

## Styling (`styles.css`)

- System font stack, comfortable line height.
- Each section: light card background, border-radius, padding, vertical margin between sections.
- Inputs and buttons: consistent padding, muted primary button color.
- Error text: red, small, hidden by default, shown via `.visible` class.
- Search matches: `<mark>` tags with browser-default highlight.
- Layout: single column, max-width ~720px centered. Not optimized for mobile.

## Testing

- **Manual browser testing:** create, list, view, delete, change, search. Verify error messages for invalid inputs.
- **One automated test (Vitest):** `GET /` returns 200 with `content-type: text/html`. Confirms `@fastify/static` wiring without testing UI behavior.

## `index.html` Structure

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document Service</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <h1>Document Service</h1>
  <section id="documents-section">
    <h2>Documents</h2>
  </section>
  <section id="change-section">
    <h2>Change</h2>
  </section>
  <section id="search-section">
    <h2>Search</h2>
  </section>
  <script type="module" src="/main.js"></script>
</body>
</html>
```

Each section module appends its forms and content into its container on `init()`.
