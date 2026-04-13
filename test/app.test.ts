import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { DocumentStore } from "../src/services/document-store.js";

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
});

describe("document item routes", () => {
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

  it("patches a document and reports replacementsApplied", async () => {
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
        find: "hello",
        replaceWith: "hi",
        replaceAll: true,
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
    };

    expect(patched.replacementsApplied).toBe(2);
    expect(patched.document).toMatchObject({
      id: created.id,
      title: "Project Notes",
      content: "hi world, hi again",
      createdAt: created.createdAt,
    });
    expect(patched.document.updatedAt).not.toBe(created.updatedAt);
  });

  it("returns the unchanged document and preserves updatedAt when there is no match", async () => {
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
        find: "goodbye",
        replaceWith: "hi",
      },
    });

    expect(patchResponse.statusCode).toBe(200);
    expect(patchResponse.json()).toEqual({
      document: created,
      replacementsApplied: 0,
    });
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
