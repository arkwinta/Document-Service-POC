# Document Service POC Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a TypeScript Fastify API that stores plain-text documents in memory, supports case-insensitive search with snippets, and applies first-match or replace-all text updates to a single document.

**Architecture:** The app is a thin Fastify HTTP layer over focused domain services. An in-memory `DocumentStore` owns document persistence, `change-service` owns replacement behavior, and `search-service` owns match collection and snippet extraction. Routes validate requests, call services, and translate failures into consistent JSON responses.

**Tech Stack:** Node.js, TypeScript, Fastify, Vitest, `tsx`, `tsc`

---

## File Structure

Files to create and their responsibilities:

- `package.json`
  Package metadata, scripts, runtime dependencies, and dev dependencies.
- `tsconfig.json`
  TypeScript compiler settings for a Node.js API project.
- `tsconfig.build.json`
  Build-specific TypeScript settings that compile only application code into `dist/`.
- `.gitignore`
  Ignore build output, coverage, logs, and dependencies.
- `src/types.ts`
  Shared domain and API types.
- `src/services/document-store.ts`
  In-memory document storage and CRUD operations.
- `src/services/change-service.ts`
  Pure replacement logic for first-match and replace-all behavior.
- `src/services/search-service.ts`
  Pure search logic with case sensitivity support and snippet extraction.
- `src/routes/documents.ts`
  Routes for create, list, get, delete, and patch document operations.
- `src/routes/search.ts`
  Route for cross-document search.
- `src/app.ts`
  Fastify app builder, route registration, and shared error handling.
- `src/server.ts`
  Server entrypoint for local execution.
- `test/change-service.test.ts`
  Unit tests for replacement logic.
- `test/search-service.test.ts`
  Unit tests for search logic.
- `test/app.test.ts`
  Route-level tests using Fastify injection.
- `README.md`
  Setup, usage, sample requests, API rationale, and performance notes.

## Task 1: Bootstrap the project and tooling

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `tsconfig.build.json`
- Create: `.gitignore`

- [ ] **Step 1: Initialize git for frequent commits**

Run:

```bash
git init
```

Expected: output includes `Initialized empty Git repository` or `Reinitialized existing Git repository`

- [ ] **Step 2: Write `package.json`**

```json
{
  "name": "document-service-poc",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc -p tsconfig.build.json",
    "start": "node dist/server.js",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit -p tsconfig.json"
  },
  "dependencies": {
    "fastify": "^5.2.1"
  },
  "devDependencies": {
    "@types/node": "^24.0.0",
    "tsx": "^4.19.4",
    "typescript": "^5.8.3",
    "vitest": "^3.2.4"
  }
}
```

- [ ] **Step 3: Write `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "dist",
    "rootDir": ".",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "types": [
      "node",
      "vitest/globals"
    ]
  },
  "include": [
    "src/**/*.ts",
    "test/**/*.ts"
  ]
}
```

- [ ] **Step 4: Write `tsconfig.build.json`**

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist",
    "types": [
      "node"
    ]
  },
  "include": [
    "src/**/*.ts"
  ],
  "exclude": [
    "test/**/*.ts"
  ]
}
```

- [ ] **Step 5: Write `.gitignore`**

```gitignore
node_modules
dist
coverage
.DS_Store
*.log
```

- [ ] **Step 6: Install dependencies**

Run:

```bash
npm install
```

Expected: output ends with `added ... packages` and no install errors

- [ ] **Step 7: Verify TypeScript config loads**

Run:

```bash
npm run typecheck
```

Expected: command exits successfully with no TypeScript errors

- [ ] **Step 8: Commit bootstrap**

Run:

```bash
git add package.json package-lock.json tsconfig.json tsconfig.build.json .gitignore
git commit -m "chore: bootstrap document service project"
```

Expected: commit created successfully

## Task 2: Define shared types and the in-memory document store

**Files:**
- Create: `src/types.ts`
- Create: `src/services/document-store.ts`
- Create: `src/app.ts`
- Create: `test/app.test.ts`

- [ ] **Step 1: Write the failing store test through the API surface**

```ts
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

describe("document creation and listing", () => {
  it("creates a document and lists only metadata", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "First draft"
      }
    });

    expect(createResponse.statusCode).toBe(201);

    const created = createResponse.json().document as {
      id: string;
      title: string;
      content: string;
      createdAt: string;
      updatedAt: string;
    };

    const listResponse = await app.inject({
      method: "GET",
      url: "/documents"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual({
      documents: [
        {
          id: created.id,
          title: "Project Notes",
          createdAt: created.createdAt,
          updatedAt: created.updatedAt
        }
      ]
    });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
npm test -- --run test/app.test.ts
```

Expected: FAIL with module-not-found errors for `../src/app.js`

- [ ] **Step 3: Write `src/types.ts`**

```ts
export type Document = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};

export type DocumentSummary = Pick<Document, "id" | "title" | "createdAt" | "updatedAt">;

export type CreateDocumentInput = {
  title: string;
  content: string;
};

export type ReplaceRequest = {
  find: string;
  replaceWith: string;
  replaceAll?: boolean;
  caseSensitive?: boolean;
};

export type SearchMatch = {
  start: number;
  end: number;
  snippet: string;
};

export type SearchResult = {
  documentId: string;
  title: string;
  matches: SearchMatch[];
};

export type ErrorBody = {
  error: string;
  code: number;
};
```

- [ ] **Step 4: Write `src/services/document-store.ts`**

```ts
import { randomUUID } from "node:crypto";
import type { CreateDocumentInput, Document, DocumentSummary } from "../types.js";

export class DocumentStore {
  private readonly documents = new Map<string, Document>();

  create(input: CreateDocumentInput): Document {
    const now = new Date().toISOString();
    const document: Document = {
      id: randomUUID(),
      title: input.title,
      content: input.content,
      createdAt: now,
      updatedAt: now
    };

    this.documents.set(document.id, document);
    return document;
  }

  list(): DocumentSummary[] {
    return Array.from(this.documents.values()).map((document) => ({
      id: document.id,
      title: document.title,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt
    }));
  }

  get(id: string): Document | undefined {
    return this.documents.get(id);
  }

  getMany(ids?: string[]): Document[] {
    if (!ids || ids.length === 0) {
      return Array.from(this.documents.values());
    }

    return ids
      .map((id) => this.documents.get(id))
      .filter((document): document is Document => document !== undefined);
  }

  findMissingIds(ids: string[]): string[] {
    return ids.filter((id) => !this.documents.has(id));
  }

  save(document: Document): Document {
    this.documents.set(document.id, document);
    return document;
  }

  delete(id: string): boolean {
    return this.documents.delete(id);
  }
}
```

- [ ] **Step 5: Write a minimal `src/app.ts` to satisfy the route test**

```ts
import Fastify from "fastify";
import { DocumentStore } from "./services/document-store.js";

export function buildApp() {
  const app = Fastify();
  const store = new DocumentStore();

  app.post("/documents", async (request, reply) => {
    const body = request.body as { title?: string; content?: string };

    const document = store.create({
      title: body.title ?? "",
      content: body.content ?? ""
    });

    return reply.code(201).send({ document });
  });

  app.get("/documents", async () => {
    return { documents: store.list() };
  });

  return app;
}
```

- [ ] **Step 6: Run the test to verify it passes**

Run:

```bash
npm test -- --run test/app.test.ts
```

Expected: PASS for `creates a document and lists only metadata`

- [ ] **Step 7: Commit types and store**

Run:

```bash
git add src/types.ts src/services/document-store.ts src/app.ts test/app.test.ts
git commit -m "feat: add in-memory document store"
```

Expected: commit created successfully

## Task 3: Implement replacement logic with TDD

**Files:**
- Create: `src/services/change-service.ts`
- Create: `test/change-service.test.ts`

- [ ] **Step 1: Write the failing replacement tests**

```ts
import { describe, expect, it } from "vitest";
import { applyReplacement } from "../src/services/change-service.js";

describe("applyReplacement", () => {
  it("replaces the first case-insensitive occurrence by default", () => {
    expect(
      applyReplacement("Hello world, hello team", {
        find: "hello",
        replaceWith: "hi"
      })
    ).toEqual({
      content: "hi world, hello team",
      replacementsApplied: 1
    });
  });

  it("replaces all case-insensitive occurrences when replaceAll is true", () => {
    expect(
      applyReplacement("Hello world, hello team", {
        find: "hello",
        replaceWith: "hi",
        replaceAll: true
      })
    ).toEqual({
      content: "hi world, hi team",
      replacementsApplied: 2
    });
  });

  it("supports case-sensitive replacement", () => {
    expect(
      applyReplacement("Hello hello", {
        find: "hello",
        replaceWith: "hi",
        caseSensitive: true,
        replaceAll: true
      })
    ).toEqual({
      content: "Hello hi",
      replacementsApplied: 1
    });
  });

  it("returns the original content when there is no match", () => {
    expect(
      applyReplacement("Hello world", {
        find: "goodbye",
        replaceWith: "hi"
      })
    ).toEqual({
      content: "Hello world",
      replacementsApplied: 0
    });
  });

  it("throws when find is empty", () => {
    expect(() =>
      applyReplacement("Hello world", {
        find: "",
        replaceWith: "hi"
      })
    ).toThrow("find must be a non-empty string");
  });
});
```

- [ ] **Step 2: Run the replacement tests to verify they fail**

Run:

```bash
npm test -- --run test/change-service.test.ts
```

Expected: FAIL with module-not-found error for `../src/services/change-service.js`

- [ ] **Step 3: Write `src/services/change-service.ts`**

```ts
export type ReplacementOptions = {
  find: string;
  replaceWith: string;
  replaceAll?: boolean;
  caseSensitive?: boolean;
};

export type ReplacementResult = {
  content: string;
  replacementsApplied: number;
};

export function applyReplacement(content: string, options: ReplacementOptions): ReplacementResult {
  const { find, replaceWith, replaceAll = false, caseSensitive = false } = options;

  if (find.trim().length === 0) {
    throw new Error("find must be a non-empty string");
  }

  const source = caseSensitive ? content : content.toLowerCase();
  const needle = caseSensitive ? find : find.toLowerCase();
  const firstIndex = source.indexOf(needle);

  if (firstIndex === -1) {
    return {
      content,
      replacementsApplied: 0
    };
  }

  if (!replaceAll) {
    return {
      content: content.slice(0, firstIndex) + replaceWith + content.slice(firstIndex + find.length),
      replacementsApplied: 1
    };
  }

  let cursor = 0;
  let replacementsApplied = 0;
  let nextIndex = source.indexOf(needle, cursor);
  let updated = "";

  while (nextIndex !== -1) {
    updated += content.slice(cursor, nextIndex);
    updated += replaceWith;
    cursor = nextIndex + find.length;
    replacementsApplied += 1;
    nextIndex = source.indexOf(needle, cursor);
  }

  updated += content.slice(cursor);

  return {
    content: updated,
    replacementsApplied
  };
}
```

- [ ] **Step 4: Run the replacement tests to verify they pass**

Run:

```bash
npm test -- --run test/change-service.test.ts
```

Expected: PASS for all `applyReplacement` tests

- [ ] **Step 5: Commit replacement logic**

Run:

```bash
git add src/services/change-service.ts test/change-service.test.ts
git commit -m "feat: add document replacement service"
```

Expected: commit created successfully

## Task 4: Implement search logic with snippets and large-input coverage

**Files:**
- Create: `src/services/search-service.ts`
- Create: `test/search-service.test.ts`

- [ ] **Step 1: Write the failing search tests**

```ts
import { describe, expect, it } from "vitest";
import { searchDocuments } from "../src/services/search-service.js";

const documents = [
  {
    id: "doc-1",
    title: "Alpha",
    content: "The Quick brown fox jumps over the quick dog."
  },
  {
    id: "doc-2",
    title: "Beta",
    content: "Nothing to see here."
  }
];

describe("searchDocuments", () => {
  it("finds multiple case-insensitive matches in one document", () => {
    const result = searchDocuments(documents, "quick");

    expect(result).toEqual([
      {
        documentId: "doc-1",
        title: "Alpha",
        matches: [
          {
            start: 4,
            end: 9,
            snippet: "The Quick brown fox jumps over the quick dog."
          },
          {
            start: 35,
            end: 40,
            snippet: "The Quick brown fox jumps over the quick dog."
          }
        ]
      }
    ]);
  });

  it("supports case-sensitive matching when enabled", () => {
    const result = searchDocuments(documents, "quick", { caseSensitive: true });

    expect(result).toEqual([
      {
        documentId: "doc-1",
        title: "Alpha",
        matches: [
          {
            start: 35,
            end: 40,
            snippet: "The Quick brown fox jumps over the quick dog."
          }
        ]
      }
    ]);
  });

  it("returns an empty array when there are no matches", () => {
    expect(searchDocuments(documents, "zebra")).toEqual([]);
  });

  it("limits matches per document", () => {
    const result = searchDocuments(documents, "quick", { limitPerDocument: 1 });

    expect(result).toEqual([
      {
        documentId: "doc-1",
        title: "Alpha",
        matches: [
          {
            start: 4,
            end: 9,
            snippet: "The Quick brown fox jumps over the quick dog."
          }
        ]
      }
    ]);
  });

  it("handles large documents without changing correctness", () => {
    const large = `${"a".repeat(2_000_000)}Needle${"b".repeat(2_000_000)}`;

    const result = searchDocuments(
      [
        {
          id: "doc-3",
          title: "Large",
          content: large
        }
      ],
      "needle"
    );

    expect(result).toHaveLength(1);
    expect(result[0].matches).toHaveLength(1);
    expect(result[0].matches[0].start).toBe(2_000_000);
  });
});
```

- [ ] **Step 2: Run the search tests to verify they fail**

Run:

```bash
npm test -- --run test/search-service.test.ts
```

Expected: FAIL with module-not-found error for `../src/services/search-service.js`

- [ ] **Step 3: Write `src/services/search-service.ts`**

```ts
import type { SearchMatch, SearchResult } from "../types.js";

export type SearchableDocument = {
  id: string;
  title: string;
  content: string;
};

export type SearchOptions = {
  caseSensitive?: boolean;
  limitPerDocument?: number;
  snippetRadius?: number;
};

export function searchDocuments(
  documents: SearchableDocument[],
  query: string,
  options: SearchOptions = {}
): SearchResult[] {
  if (query.trim().length === 0) {
    throw new Error("query must be a non-empty string");
  }

  const { caseSensitive = false, limitPerDocument, snippetRadius = 40 } = options;
  const normalizedQuery = caseSensitive ? query : query.toLowerCase();

  return documents.flatMap((document) => {
    const haystack = caseSensitive ? document.content : document.content.toLowerCase();
    const matches: SearchMatch[] = [];
    let cursor = 0;
    let nextIndex = haystack.indexOf(normalizedQuery, cursor);

    while (nextIndex !== -1) {
      const matchStart = nextIndex;
      const matchEnd = nextIndex + query.length;
      const snippetStart = Math.max(0, matchStart - snippetRadius);
      const snippetEnd = Math.min(document.content.length, matchEnd + snippetRadius);

      matches.push({
        start: matchStart,
        end: matchEnd,
        snippet: document.content.slice(snippetStart, snippetEnd)
      });

      if (limitPerDocument && matches.length >= limitPerDocument) {
        break;
      }

      cursor = matchEnd;
      nextIndex = haystack.indexOf(normalizedQuery, cursor);
    }

    if (matches.length === 0) {
      return [];
    }

    return [
      {
        documentId: document.id,
        title: document.title,
        matches
      }
    ];
  });
}
```

- [ ] **Step 4: Run the search tests to verify they pass**

Run:

```bash
npm test -- --run test/search-service.test.ts
```

Expected: PASS for all `searchDocuments` tests

- [ ] **Step 5: Commit search logic**

Run:

```bash
git add src/services/search-service.ts test/search-service.test.ts
git commit -m "feat: add document search service"
```

Expected: commit created successfully

## Task 5: Build out document routes with validation and JSON errors

**Files:**
- Create: `src/routes/documents.ts`
- Modify: `src/app.ts`
- Modify: `test/app.test.ts`

- [ ] **Step 1: Expand the failing API tests for document errors and replacement**

```ts
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

describe("document API", () => {
  it("creates a document and lists only metadata", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "First draft"
      }
    });

    expect(createResponse.statusCode).toBe(201);

    const created = createResponse.json().document as {
      id: string;
      title: string;
      content: string;
      createdAt: string;
      updatedAt: string;
    };

    const listResponse = await app.inject({
      method: "GET",
      url: "/documents"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual({
      documents: [
        {
          id: created.id,
          title: "Project Notes",
          createdAt: created.createdAt,
          updatedAt: created.updatedAt
        }
      ]
    });
  });

  it("returns 400 for invalid create payloads", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "",
        content: "Body"
      }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "title must be a non-empty string",
      code: 400
    });
  });

  it("returns 404 for missing documents", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "GET",
      url: "/documents/missing"
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: "documentId does not exist",
      code: 404
    });
  });

  it("patches a document and reports replacementsApplied", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "Hello world, hello team"
      }
    });

    const created = createResponse.json().document as { id: string };

    const patchResponse = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        find: "hello",
        replaceWith: "hi",
        replaceAll: true
      }
    });

    expect(patchResponse.statusCode).toBe(200);
    expect(patchResponse.json()).toMatchObject({
      replacementsApplied: 2,
      document: {
        id: created.id,
        content: "hi world, hi team"
      }
    });
  });

  it("returns an unchanged document and preserves updatedAt when there is no match", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "Hello world"
      }
    });

    const created = createResponse.json().document as {
      id: string;
      updatedAt: string;
    };

    const patchResponse = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        find: "goodbye",
        replaceWith: "hi"
      }
    });

    expect(patchResponse.statusCode).toBe(200);
    expect(patchResponse.json()).toMatchObject({
      replacementsApplied: 0,
      document: {
        id: created.id,
        content: "Hello world",
        updatedAt: created.updatedAt
      }
    });
  });

  it("deletes a document", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "First draft"
      }
    });

    const created = createResponse.json().document as { id: string };

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: `/documents/${created.id}`
    });

    expect(deleteResponse.statusCode).toBe(204);

    const getResponse = await app.inject({
      method: "GET",
      url: `/documents/${created.id}`
    });

    expect(getResponse.statusCode).toBe(404);
  });
});
```

- [ ] **Step 2: Run the API tests to verify they fail**

Run:

```bash
npm test -- --run test/app.test.ts
```

Expected: FAIL with missing route or assertion errors for `GET /documents/:id`, `PATCH /documents/:id`, and `DELETE /documents/:id`

- [ ] **Step 3: Write `src/routes/documents.ts`**

```ts
import type { FastifyInstance, FastifyReply } from "fastify";
import { applyReplacement } from "../services/change-service.js";
import { DocumentStore } from "../services/document-store.js";

function sendError(reply: FastifyReply, code: number, error: string) {
  return reply.code(code).send({ error, code });
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function registerDocumentRoutes(app: FastifyInstance, store: DocumentStore) {
  app.post("/documents", async (request, reply) => {
    const body = request.body as { title?: unknown; content?: unknown };

    if (!isNonEmptyString(body.title)) {
      return sendError(reply, 400, "title must be a non-empty string");
    }

    if (typeof body.content !== "string") {
      return sendError(reply, 400, "content must be a string");
    }

    const document = store.create({
      title: body.title,
      content: body.content
    });

    return reply.code(201).send({ document });
  });

  app.get("/documents", async () => {
    return { documents: store.list() };
  });

  app.get("/documents/:id", async (request, reply) => {
    const params = request.params as { id: string };
    const document = store.get(params.id);

    if (!document) {
      return sendError(reply, 404, "documentId does not exist");
    }

    return { document };
  });

  app.delete("/documents/:id", async (request, reply) => {
    const params = request.params as { id: string };
    const deleted = store.delete(params.id);

    if (!deleted) {
      return sendError(reply, 404, "documentId does not exist");
    }

    return reply.code(204).send();
  });

  app.patch("/documents/:id", async (request, reply) => {
    const params = request.params as { id: string };
    const body = request.body as {
      find?: unknown;
      replaceWith?: unknown;
      replaceAll?: unknown;
      caseSensitive?: unknown;
    };

    const document = store.get(params.id);

    if (!document) {
      return sendError(reply, 404, "documentId does not exist");
    }

    if (!isNonEmptyString(body.find)) {
      return sendError(reply, 400, "find must be a non-empty string");
    }

    if (typeof body.replaceWith !== "string") {
      return sendError(reply, 400, "replaceWith must be a string");
    }

    if (body.replaceAll !== undefined && typeof body.replaceAll !== "boolean") {
      return sendError(reply, 400, "replaceAll must be a boolean");
    }

    if (body.caseSensitive !== undefined && typeof body.caseSensitive !== "boolean") {
      return sendError(reply, 400, "caseSensitive must be a boolean");
    }

    const replacement = applyReplacement(document.content, {
      find: body.find,
      replaceWith: body.replaceWith,
      replaceAll: body.replaceAll,
      caseSensitive: body.caseSensitive
    });

    if (replacement.replacementsApplied === 0) {
      return {
        document,
        replacementsApplied: 0
      };
    }

    const updated = store.save({
      ...document,
      content: replacement.content,
      updatedAt: new Date().toISOString()
    });

    return {
      document: updated,
      replacementsApplied: replacement.replacementsApplied
    };
  });
}
```

- [ ] **Step 4: Replace `src/app.ts` with full app wiring and shared error handling**

```ts
import Fastify from "fastify";
import { registerDocumentRoutes } from "./routes/documents.js";
import { DocumentStore } from "./services/document-store.js";

export function buildApp() {
  const app = Fastify();
  const store = new DocumentStore();

  registerDocumentRoutes(app, store);

  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error);

    return reply.code(500).send({
      error: "internal server error",
      code: 500
    });
  });

  return app;
}
```

- [ ] **Step 5: Run the API tests to verify document routes pass**

Run:

```bash
npm test -- --run test/app.test.ts
```

Expected: PASS for the current document-route assertions in `test/app.test.ts`

## Task 6: Add the search route and complete route coverage

**Files:**
- Create: `src/routes/search.ts`
- Modify: `src/app.ts`
- Modify: `test/app.test.ts`
- Create: `src/server.ts`

- [ ] **Step 1: Add failing search route tests**

```ts
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

describe("document API", () => {
  it("creates a document and lists only metadata", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "First draft"
      }
    });

    expect(createResponse.statusCode).toBe(201);

    const created = createResponse.json().document as {
      id: string;
      title: string;
      content: string;
      createdAt: string;
      updatedAt: string;
    };

    const listResponse = await app.inject({
      method: "GET",
      url: "/documents"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual({
      documents: [
        {
          id: created.id,
          title: "Project Notes",
          createdAt: created.createdAt,
          updatedAt: created.updatedAt
        }
      ]
    });
  });

  it("returns 400 for invalid create payloads", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "",
        content: "Body"
      }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "title must be a non-empty string",
      code: 400
    });
  });

  it("returns 404 for missing documents", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "GET",
      url: "/documents/missing"
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: "documentId does not exist",
      code: 404
    });
  });

  it("patches a document and reports replacementsApplied", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "Hello world, hello team"
      }
    });

    const created = createResponse.json().document as { id: string };

    const patchResponse = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        find: "hello",
        replaceWith: "hi",
        replaceAll: true
      }
    });

    expect(patchResponse.statusCode).toBe(200);
    expect(patchResponse.json()).toMatchObject({
      replacementsApplied: 2,
      document: {
        id: created.id,
        content: "hi world, hi team"
      }
    });
  });

  it("returns an unchanged document and preserves updatedAt when there is no match", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "Hello world"
      }
    });

    const created = createResponse.json().document as {
      id: string;
      updatedAt: string;
    };

    const patchResponse = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        find: "goodbye",
        replaceWith: "hi"
      }
    });

    expect(patchResponse.statusCode).toBe(200);
    expect(patchResponse.json()).toMatchObject({
      replacementsApplied: 0,
      document: {
        id: created.id,
        content: "Hello world",
        updatedAt: created.updatedAt
      }
    });
  });

  it("deletes a document", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "First draft"
      }
    });

    const created = createResponse.json().document as { id: string };

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: `/documents/${created.id}`
    });

    expect(deleteResponse.statusCode).toBe(204);

    const getResponse = await app.inject({
      method: "GET",
      url: `/documents/${created.id}`
    });

    expect(getResponse.statusCode).toBe(404);
  });

  it("searches across documents with case-insensitive matching", async () => {
    const app = buildApp();

    await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Doc One",
        content: "Alpha beta gamma"
      }
    });

    await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Doc Two",
        content: "beta Beta BETA"
      }
    });

    const searchResponse = await app.inject({
      method: "GET",
      url: "/search?q=beta"
    });

    expect(searchResponse.statusCode).toBe(200);
    expect(searchResponse.json()).toMatchObject({
      query: "beta",
      caseSensitive: false
    });

    expect(searchResponse.json().results).toHaveLength(2);
  });

  it("supports filtering by comma-separated documentIds", async () => {
    const app = buildApp();

    const first = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Doc One",
        content: "Alpha beta gamma"
      }
    });

    const second = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Doc Two",
        content: "beta Beta BETA"
      }
    });

    const firstId = first.json().document.id as string;
    const secondId = second.json().document.id as string;

    const searchResponse = await app.inject({
      method: "GET",
      url: `/search?q=beta&documentIds=${firstId},${secondId}`
    });

    expect(searchResponse.statusCode).toBe(200);
    expect(searchResponse.json().results).toHaveLength(2);
  });

  it("supports filtering by repeated documentIds", async () => {
    const app = buildApp();

    const first = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Doc One",
        content: "Alpha beta gamma"
      }
    });

    const second = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Doc Two",
        content: "delta epsilon"
      }
    });

    const firstId = first.json().document.id as string;
    const secondId = second.json().document.id as string;

    const searchResponse = await app.inject({
      method: "GET",
      url: `/search?q=beta&documentIds=${firstId}&documentIds=${secondId}`
    });

    expect(searchResponse.statusCode).toBe(200);
    expect(searchResponse.json().results).toEqual([
      expect.objectContaining({
        documentId: firstId
      })
    ]);
  });

  it("returns 404 when any requested documentId does not exist", async () => {
    const app = buildApp();

    const existing = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Doc One",
        content: "Alpha beta gamma"
      }
    });

    const existingId = existing.json().document.id as string;

    const response = await app.inject({
      method: "GET",
      url: `/search?q=beta&documentIds=${existingId},missing-id`
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: "one or more requested documentIds do not exist",
      code: 404
    });
  });

  it("returns 400 for invalid caseSensitive values", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "GET",
      url: "/search?q=beta&caseSensitive=maybe"
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "caseSensitive query parameter must be a boolean",
      code: 400
    });
  });

  it("returns 400 for an empty search query", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "GET",
      url: "/search?q="
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "q query parameter must be a non-empty string",
      code: 400
    });
  });
});
```

- [ ] **Step 2: Run the API tests to verify search tests fail**

Run:

```bash
npm test -- --run test/app.test.ts
```

Expected: FAIL because `/search` is not implemented

- [ ] **Step 3: Write `src/routes/search.ts`**

```ts
import type { FastifyInstance, FastifyReply } from "fastify";
import { DocumentStore } from "../services/document-store.js";
import { searchDocuments } from "../services/search-service.js";

function sendError(reply: FastifyReply, code: number, error: string) {
  return reply.code(code).send({ error, code });
}

function parseBoolean(value: unknown): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === "true" || value === true) {
    return true;
  }

  if (value === "false" || value === false) {
    return false;
  }

  return undefined;
}

function parseDocumentIds(value: unknown): string[] | undefined {
  if (value === undefined) {
    return undefined;
  }

  const values = Array.isArray(value) ? value : [value];

  return values
    .flatMap((entry) => (typeof entry === "string" ? entry.split(",") : []))
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function registerSearchRoutes(app: FastifyInstance, store: DocumentStore) {
  app.get("/search", async (request, reply) => {
    const query = request.query as {
      q?: unknown;
      documentIds?: unknown;
      caseSensitive?: unknown;
      limitPerDocument?: unknown;
    };

    if (typeof query.q !== "string" || query.q.trim().length === 0) {
      return sendError(reply, 400, "q query parameter must be a non-empty string");
    }

    const caseSensitive = parseBoolean(query.caseSensitive);

    if (query.caseSensitive !== undefined && caseSensitive === undefined) {
      return sendError(reply, 400, "caseSensitive query parameter must be a boolean");
    }

    let limitPerDocument: number | undefined;

    if (query.limitPerDocument !== undefined) {
      const parsed = Number(query.limitPerDocument);

      if (!Number.isInteger(parsed) || parsed <= 0) {
        return sendError(reply, 400, "limitPerDocument query parameter must be a positive integer");
      }

      limitPerDocument = parsed;
    }

    const documentIds = parseDocumentIds(query.documentIds);

    if (documentIds && documentIds.length > 0) {
      const missingIds = store.findMissingIds(documentIds);

      if (missingIds.length > 0) {
        return sendError(reply, 404, "one or more requested documentIds do not exist");
      }
    }

    const results = searchDocuments(store.getMany(documentIds), query.q, {
      caseSensitive,
      limitPerDocument
    });

    return {
      query: query.q,
      caseSensitive: caseSensitive ?? false,
      results
    };
  });
}
```

- [ ] **Step 4: Replace `src/app.ts` to register search routes**

```ts
import Fastify from "fastify";
import { registerDocumentRoutes } from "./routes/documents.js";
import { registerSearchRoutes } from "./routes/search.js";
import { DocumentStore } from "./services/document-store.js";

export function buildApp() {
  const app = Fastify();
  const store = new DocumentStore();

  registerDocumentRoutes(app, store);
  registerSearchRoutes(app, store);

  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error);

    return reply.code(500).send({
      error: "internal server error",
      code: 500
    });
  });

  return app;
}
```

- [ ] **Step 5: Write `src/server.ts`**

```ts
import { buildApp } from "./app.js";

const app = buildApp();
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "0.0.0.0";

app
  .listen({ port, host })
  .then(() => {
    app.log.info(`server listening on http://${host}:${port}`);
  })
  .catch((error) => {
    app.log.error(error);
    process.exit(1);
  });
```

- [ ] **Step 6: Run the full test suite**

Run:

```bash
npm test
```

Expected: PASS for `test/change-service.test.ts`, `test/search-service.test.ts`, and `test/app.test.ts`

- [ ] **Step 7: Run the typechecker**

Run:

```bash
npm run typecheck
```

Expected: command exits successfully with no TypeScript errors

- [ ] **Step 8: Commit the API surface**

Run:

```bash
git add src/routes/documents.ts src/routes/search.ts src/app.ts src/server.ts test/app.test.ts
git commit -m "feat: add document API routes"
```

Expected: commit created successfully

## Task 7: Write the README and sample requests

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write `README.md`**

```md
# Document Service POC

A proof-of-concept API for storing plain-text documents in memory, applying text replacements, and searching document content with contextual snippets.

## Requirements

- Node.js 20+
- npm

## Setup

```bash
npm install
```

## Run locally

```bash
npm run dev
```

Server runs on `http://localhost:3000` by default.

## Build

```bash
npm run build
npm start
```

## Tests

```bash
npm test
npm run typecheck
```

## API summary

- `POST /documents`
- `GET /documents`
- `GET /documents/:id`
- `PATCH /documents/:id`
- `DELETE /documents/:id`
- `GET /search`

## Sample requests

Create a document:

```bash
curl -X POST http://localhost:3000/documents \
  -H "content-type: application/json" \
  -d '{
    "title": "Project Notes",
    "content": "Hello world, hello team"
  }'
```

List documents:

```bash
curl http://localhost:3000/documents
```

Get one document:

```bash
curl http://localhost:3000/documents/<document-id>
```

Replace the first matching occurrence:

```bash
curl -X PATCH http://localhost:3000/documents/<document-id> \
  -H "content-type: application/json" \
  -d '{
    "find": "hello",
    "replaceWith": "hi"
  }'
```

Replace all matching occurrences:

```bash
curl -X PATCH http://localhost:3000/documents/<document-id> \
  -H "content-type: application/json" \
  -d '{
    "find": "hello",
    "replaceWith": "hi",
    "replaceAll": true
  }'
```

Search all documents:

```bash
curl "http://localhost:3000/search?q=hello"
```

Search specific documents:

```bash
curl "http://localhost:3000/search?q=hello&documentIds=<id-1>,<id-2>"
```

Search specific documents with repeated params:

```bash
curl "http://localhost:3000/search?q=hello&documentIds=<id-1>&documentIds=<id-2>"
```

Case-sensitive search:

```bash
curl "http://localhost:3000/search?q=hello&caseSensitive=true"
```

## Error behavior

- `404` with `{"error":"documentId does not exist","code":404}` when a document path parameter references a document that is not in the store
- `404` with `{"error":"one or more requested documentIds do not exist","code":404}` when `/search` is scoped to explicit `documentIds` and any requested ID is unknown
- `400` with `{"error":"q query parameter must be a non-empty string","code":400}` when `/search` is called without a valid query
- `400` with `{"error":"caseSensitive query parameter must be a boolean","code":400}` when `/search` receives an invalid `caseSensitive` value

## API design rationale

This project uses a lean REST-style API because documents are the core resource and search is a read-only cross-document operation. `PATCH /documents/:id` keeps replacement behavior attached to the document being modified while still allowing future extensions like bulk changes.

When a caller scopes search to explicit `documentIds`, the API treats any unknown requested ID as a client error and returns a message that the requested `documentId` does not exist. That keeps “no matches found” distinct from “you asked for a document that does not exist.”

## Performance considerations

The initial implementation uses straightforward near-linear scans for both search and replacement. That keeps the code simple and correct for a POC. For large documents, runtime grows with document size, and repeated cross-document search is the main pressure point where an in-memory inverted index would become worthwhile.

## Current limitations

- Documents are stored in memory and are lost when the process restarts
- No authentication or authorization
- No concurrency control or versioning yet
- Bulk replacement is not implemented yet
- Search requests scoped to `documentIds` return `404` if any requested `documentId` does not exist
```

- [ ] **Step 2: Verify the README examples line up with the implementation**

Run:

```bash
rg -n "POST /documents|GET /documents|PATCH /documents/:id|GET /search|replaceAll|caseSensitive" README.md src
```

Expected: the commands and endpoint names in `README.md` match the code

- [ ] **Step 3: Commit docs**

Run:

```bash
git add README.md
git commit -m "docs: add usage and API rationale"
```

Expected: commit created successfully

## Task 8: Final verification pass

**Files:**
- Modify: `src/routes/documents.ts`
- Modify: `src/routes/search.ts`
- Modify: `src/app.ts`
- Modify: `README.md`

- [ ] **Step 1: Run the full quality check**

Run:

```bash
npm test
npm run typecheck
npm run build
```

Expected: all commands complete successfully and produce `dist/` output

- [ ] **Step 2: Smoke test the server manually**

Run:

```bash
npm run dev
```

Expected: output includes `server listening on http://0.0.0.0:3000`

Then, in a second terminal, run:

```bash
curl -X POST http://localhost:3000/documents \
  -H "content-type: application/json" \
  -d '{"title":"Smoke Test","content":"Alpha beta beta"}'
```

Expected: `201` response with a document object containing an `id`

Then run:

```bash
curl "http://localhost:3000/search?q=beta"
```

Expected: `200` response with at least one result and contextual snippets

Then run:

```bash
curl -X PATCH http://localhost:3000/documents/<document-id-from-create> \
  -H "content-type: application/json" \
  -d '{"find":"beta","replaceWith":"gamma","replaceAll":true}'
```

Expected: `200` response with `replacementsApplied: 2`

- [ ] **Step 3: Make any final fixes revealed by verification**

If any of the previous commands fail, update the affected files and rerun the failed command before continuing.

- [ ] **Step 4: Commit the verified build**

Run:

```bash
git add src/routes/documents.ts src/routes/search.ts src/app.ts README.md package.json package-lock.json tsconfig.json tsconfig.build.json .gitignore src/services/document-store.ts src/services/change-service.ts src/services/search-service.ts src/types.ts src/server.ts test/change-service.test.ts test/search-service.test.ts test/app.test.ts
git commit -m "feat: deliver document service poc"
```

Expected: final commit created successfully

## Self-Review

Spec coverage check:

- Document CRUD is covered by Task 2, Task 5, and Task 6.
- Single-document replacement is covered by Task 3 and Task 5.
- Search across one or more documents with snippets is covered by Task 4 and Task 6.
- JSON error handling is covered by Task 5 and Task 6.
- Unit tests, large-document coverage, and route-level coverage are covered by Task 3, Task 4, and Task 6.
- README setup, usage examples, performance notes, and API rationale are covered by Task 7.

Placeholder scan:

- No `TODO`, `TBD`, or "implement later" placeholders remain.
- File paths, commands, and code examples are explicit in every task.

Type consistency check:

- `DocumentStore`, `applyReplacement`, `searchDocuments`, `buildApp`, and the shared route response shapes are named consistently across tasks.
- Replacement and search both default to `caseSensitive: false`, which matches the approved design.
