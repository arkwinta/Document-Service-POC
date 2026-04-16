import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { DocumentStore } from "../src/services/document-store.js";

describe("app configuration", () => {
  it("enables logging so startup messages are emitted", async () => {
    const app = buildApp();

    expect(app.log.level).toBe("info");

    await app.close();
  });
});

describe("document creation and listing", () => {
  it("creates a document and lists only metadata", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "First draft",
      },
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
      url: "/documents",
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual({
      documents: [
        {
          id: created.id,
          title: "Project Notes",
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
        },
      ],
    });
  });

  it("returns a 400 JSON error for an invalid create payload", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "   ",
        content: "First draft",
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "title must be a non-empty string",
      code: 400,
    });
  });

  it("returns a 400 JSON error when content is not a string", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: 42,
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "content must be a string",
      code: 400,
    });
  });
});

describe("document item routes", () => {
  it("returns a document by id", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "First draft",
      },
    });

    const created = createResponse.json().document;

    const getResponse = await app.inject({
      method: "GET",
      url: `/documents/${created.id}`,
    });

    expect(getResponse.statusCode).toBe(200);
    expect(getResponse.json()).toEqual({
      document: created,
    });
  });

  it("returns a 404 JSON error when a document is missing", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "GET",
      url: "/documents/missing-document",
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: "documentId does not exist",
      code: 404,
    });
  });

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
          {
            find: "hello",
            replaceWith: "hi",
            replaceAll: true,
          },
          {
            find: "world",
            replaceWith: "team",
          },
        ],
      },
    });

    expect(patchResponse.statusCode).toBe(200);

    const patched = patchResponse.json() as {
      document: {
        id: string;
        title: string;
        content: string;
        createdAt: string;
        updatedAt: string;
      };
      replacementsApplied: number;
      changeResults: Array<{
        index: number;
        replacementsApplied: number;
      }>;
    };

    expect(patched.replacementsApplied).toBe(3);
    expect(patched.changeResults).toEqual([
      { index: 0, replacementsApplied: 2 },
      { index: 1, replacementsApplied: 1 },
    ]);
    expect(patched.document).toMatchObject({
      id: created.id,
      title: "Project Notes",
      content: "hi team, hi again",
      createdAt: created.createdAt,
    });
    expect(patched.document.updatedAt).not.toBe(created.updatedAt);
  });

  it("returns a 400 JSON error when changes are missing", async () => {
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

  it("returns a 400 JSON error when changes are empty", async () => {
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

  it("returns a 400 JSON error when nested patch find is empty", async () => {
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
        changes: [
          {
            find: "   ",
            replaceWith: "hi",
          },
        ],
      },
    });

    expect(patchResponse.statusCode).toBe(400);
    expect(patchResponse.json()).toEqual({
      error: "changes[0].find must be a non-empty string",
      code: 400,
    });
  });

  it("returns a 400 JSON error when nested patch replaceAll is not a boolean", async () => {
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
        changes: [
          {
            find: "hello",
            replaceWith: "hi",
            replaceAll: "yes",
          },
        ],
      },
    });

    expect(patchResponse.statusCode).toBe(400);
    expect(patchResponse.json()).toEqual({
      error: "changes[0].replaceAll must be a boolean",
      code: 400,
    });
  });

  it("returns a 400 JSON error when nested patch caseSensitive is not a boolean", async () => {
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
        changes: [
          {
            find: "hello",
            replaceWith: "hi",
            caseSensitive: "yes",
          },
        ],
      },
    });

    expect(patchResponse.statusCode).toBe(400);
    expect(patchResponse.json()).toEqual({
      error: "changes[0].caseSensitive must be a boolean",
      code: 400,
    });
  });

  it("returns the unchanged document and zeroed changeResults when there is no match", async () => {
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
          {
            find: "goodbye",
            replaceWith: "hi",
          },
          {
            find: "planet",
            replaceWith: "team",
            replaceAll: true,
          },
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

  it("returns a 413 JSON error when change count exceeds the configured limit", async () => {
    process.env.MAX_PATCH_CHANGES = "1";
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

    const response = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        changes: [
          { find: "Hello", replaceWith: "Hi" },
          { find: "world", replaceWith: "team" },
        ],
      },
    });

    expect(response.statusCode).toBe(413);
    expect(response.json()).toEqual({
      error: "patch change count exceeds configured limit",
      code: 413,
    });

    delete process.env.MAX_PATCH_CHANGES;
    await app.close();
  });

  it("returns a 413 JSON error when stored content exceeds the configured patch limit", async () => {
    process.env.MAX_PATCH_CONTENT_BYTES = "5";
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

    const response = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        changes: [{ find: "Hello", replaceWith: "Hi" }],
      },
    });

    expect(response.statusCode).toBe(413);
    expect(response.json()).toEqual({
      error: "document content exceeds configured patch limit",
      code: 413,
    });

    delete process.env.MAX_PATCH_CONTENT_BYTES;
    await app.close();
  });

  it("returns a 413 JSON error when patch request body exceeds the configured limit", async () => {
    process.env.MAX_PATCH_REQUEST_BYTES = "80";
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Notes",
        content: "Hi",
      },
    });

    const created = createResponse.json().document as { id: string };

    const response = await app.inject({
      method: "PATCH",
      url: `/documents/${created.id}`,
      payload: {
        changes: [
          {
            find: "Hi",
            replaceWith: "A much longer replacement string than the body limit allows",
          },
        ],
      },
    });

    expect(response.statusCode).toBe(413);
    expect(response.json()).toEqual({
      error: "patch request body exceeds configured limit",
      code: 413,
    });

    delete process.env.MAX_PATCH_REQUEST_BYTES;
    await app.close();
  });

  it("deletes a document", async () => {
    const app = buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/documents",
      payload: {
        title: "Project Notes",
        content: "First draft",
      },
    });

    const created = createResponse.json().document as { id: string };

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: `/documents/${created.id}`,
    });

    expect(deleteResponse.statusCode).toBe(204);
    expect(deleteResponse.body).toBe("");

    const getResponse = await app.inject({
      method: "GET",
      url: `/documents/${created.id}`,
    });

    expect(getResponse.statusCode).toBe(404);
    expect(getResponse.json()).toEqual({
      error: "documentId does not exist",
      code: 404,
    });
  });
});

describe("search routes", () => {
  async function createDocument(
    app: ReturnType<typeof buildApp>,
    title: string,
    content: string,
  ) {
    const response = await app.inject({
      method: "POST",
      url: "/documents",
      payload: { title, content },
    });

    expect(response.statusCode).toBe(201);
    return response.json().document as {
      id: string;
      title: string;
      content: string;
      createdAt: string;
      updatedAt: string;
    };
  }

  it("searches across documents with case-insensitive matching", async () => {
    const app = buildApp();
    const first = await createDocument(app, "Alpha Notes", "Alpha beta");
    const second = await createDocument(app, "Beta Notes", "beta only");

    const response = await app.inject({
      method: "GET",
      url: "/search?q=BETA",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      query: "BETA",
      caseSensitive: false,
      results: [
        {
          documentId: first.id,
          title: "Alpha Notes",
          matches: [{ start: 6, end: 10, snippet: "Alpha beta" }],
        },
        {
          documentId: second.id,
          title: "Beta Notes",
          matches: [{ start: 0, end: 4, snippet: "beta only" }],
        },
      ],
    });
  });

  it("filters by comma-separated documentIds", async () => {
    const app = buildApp();
    const first = await createDocument(app, "Alpha Notes", "Alpha beta");
    await createDocument(app, "Gamma Notes", "Gamma beta");

    const response = await app.inject({
      method: "GET",
      url: `/search?q=beta&documentIds=${first.id}`,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      query: "beta",
      caseSensitive: false,
      results: [
        {
          documentId: first.id,
          title: "Alpha Notes",
          matches: [{ start: 6, end: 10, snippet: "Alpha beta" }],
        },
      ],
    });
  });

  it("filters by repeated documentIds", async () => {
    const app = buildApp();
    const first = await createDocument(app, "Alpha Notes", "Alpha beta");
    const second = await createDocument(app, "Gamma Notes", "Gamma beta");
    await createDocument(app, "Delta Notes", "Delta beta");

    const response = await app.inject({
      method: "GET",
      url: `/search?q=beta&documentIds=${first.id}&documentIds=${second.id}`,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      query: "beta",
      caseSensitive: false,
      results: [
        {
          documentId: first.id,
          title: "Alpha Notes",
          matches: [{ start: 6, end: 10, snippet: "Alpha beta" }],
        },
        {
          documentId: second.id,
          title: "Gamma Notes",
          matches: [{ start: 6, end: 10, snippet: "Gamma beta" }],
        },
      ],
    });
  });

  it("returns a 404 when any requested documentId does not exist", async () => {
    const app = buildApp();
    const first = await createDocument(app, "Alpha Notes", "Alpha beta");

    const response = await app.inject({
      method: "GET",
      url: `/search?q=beta&documentIds=${first.id},missing-document`,
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: "one or more requested documentIds do not exist",
      code: 404,
    });
  });

  it("returns a 400 for invalid caseSensitive values", async () => {
    const app = buildApp();
    await createDocument(app, "Alpha Notes", "Alpha beta");

    const response = await app.inject({
      method: "GET",
      url: "/search?q=beta&caseSensitive=maybe",
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "caseSensitive query parameter must be a boolean",
      code: 400,
    });
  });

  it("limits matches per document when limitPerDocument is valid", async () => {
    const app = buildApp();
    const first = await createDocument(app, "Alpha Notes", "beta and beta again");
    await createDocument(app, "Gamma Notes", "beta once");

    const response = await app.inject({
      method: "GET",
      url: "/search?q=beta&limitPerDocument=1",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      query: "beta",
      caseSensitive: false,
      results: [
        {
          documentId: first.id,
          title: "Alpha Notes",
          matches: [{ start: 0, end: 4, snippet: "beta and beta again" }],
        },
        {
          documentId: expect.any(String),
          title: "Gamma Notes",
          matches: [{ start: 0, end: 4, snippet: "beta once" }],
        },
      ],
    });
  });

  it("returns a 400 for invalid limitPerDocument values", async () => {
    const app = buildApp();
    await createDocument(app, "Alpha Notes", "Alpha beta");

    const response = await app.inject({
      method: "GET",
      url: "/search?q=beta&limitPerDocument=0",
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "limitPerDocument query parameter must be a positive integer",
      code: 400,
    });
  });

  it("returns a 400 for explicit empty documentIds", async () => {
    const app = buildApp();
    await createDocument(app, "Alpha Notes", "Alpha beta");

    const response = await app.inject({
      method: "GET",
      url: "/search?q=beta&documentIds=",
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "documentIds query parameter must include at least one documentId",
      code: 400,
    });
  });

  it("returns a 400 for an empty search query", async () => {
    const app = buildApp();
    await createDocument(app, "Alpha Notes", "Alpha beta");

    const response = await app.inject({
      method: "GET",
      url: "/search?q=   ",
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: "q query parameter must be a non-empty string",
      code: 400,
    });
  });
});

describe("static file serving", () => {
  it("serves index.html at GET /", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "GET",
      url: "/",
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
  });
});

describe("DocumentStore boundaries", () => {
  it("does not let callers mutate stored documents through returned references", () => {
    const store = new DocumentStore();

    const created = store.create({
      title: "Project Notes",
      content: "First draft",
    });

    created.title = "Mutated title";
    created.content = "Mutated content";

    const stored = store.get(created.id);

    expect(stored).toMatchObject({
      title: "Project Notes",
      content: "First draft",
    });
  });

  it("returns cloned documents on read", () => {
    const store = new DocumentStore();
    const created = store.create({
      title: "Project Notes",
      content: "First draft",
    });

    const fetched = store.get(created.id);

    expect(fetched).toBeDefined();

    fetched!.title = "Mutated title";
    fetched!.content = "Mutated content";

    const stored = store.get(created.id);

    expect(stored).toMatchObject({
      title: "Project Notes",
      content: "First draft",
    });
  });
});
