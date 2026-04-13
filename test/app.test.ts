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
