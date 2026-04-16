import type { FastifyInstance, FastifyReply } from "fastify";
import { applyReplacementBatch } from "../services/bulk-replacement-service.js";
import { DocumentStore } from "../services/document-store.js";
import type { ReplaceChange } from "../types.js";

type CreateDocumentBody = {
  title?: unknown;
  content?: unknown;
};

type DocumentParams = {
  id: string;
};

type PatchDocumentBody = {
  changes?: unknown;
};

type PatchValidationResult =
  | {
      changes: ReplaceChange[];
    }
  | {
      error: string;
    };

export function sendError(reply: FastifyReply, code: number, error: string) {
  return reply.code(code).send({ error, code });
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validatePatchChanges(body: PatchDocumentBody): PatchValidationResult {
  if (!Array.isArray(body.changes) || body.changes.length === 0) {
    return { error: "changes must be a non-empty array" };
  }

  const changes: ReplaceChange[] = [];

  for (const [index, change] of body.changes.entries()) {
    if (change === null || typeof change !== "object") {
      return { error: `changes[${index}] must be an object` };
    }

    const candidate = change as {
      find?: unknown;
      replaceWith?: unknown;
      replaceAll?: unknown;
      caseSensitive?: unknown;
    };

    if (!isNonEmptyString(candidate.find)) {
      return { error: `changes[${index}].find must be a non-empty string` };
    }

    if (typeof candidate.replaceWith !== "string") {
      return { error: `changes[${index}].replaceWith must be a string` };
    }

    if (candidate.replaceAll !== undefined && typeof candidate.replaceAll !== "boolean") {
      return { error: `changes[${index}].replaceAll must be a boolean` };
    }

    if (candidate.caseSensitive !== undefined && typeof candidate.caseSensitive !== "boolean") {
      return { error: `changes[${index}].caseSensitive must be a boolean` };
    }

    changes.push({
      find: candidate.find,
      replaceWith: candidate.replaceWith,
      replaceAll: candidate.replaceAll,
      caseSensitive: candidate.caseSensitive,
    });
  }

  return { changes };
}

export function registerDocumentRoutes(app: FastifyInstance, store: DocumentStore) {
  app.post("/documents", async (request, reply) => {
    const body = (request.body ?? {}) as CreateDocumentBody;

    if (!isNonEmptyString(body.title)) {
      return sendError(reply, 400, "title must be a non-empty string");
    }

    if (typeof body.content !== "string") {
      return sendError(reply, 400, "content must be a string");
    }

    const document = store.create({
      title: body.title,
      content: body.content,
    });

    return reply.code(201).send({ document });
  });

  app.get("/documents", async () => {
    return { documents: store.list() };
  });

  app.get<{ Params: DocumentParams }>("/documents/:id", async (request, reply) => {
    const document = store.get(request.params.id);

    if (!document) {
      return sendError(reply, 404, "documentId does not exist");
    }

    return { document };
  });

  app.delete<{ Params: DocumentParams }>("/documents/:id", async (request, reply) => {
    const deleted = store.delete(request.params.id);

    if (!deleted) {
      return sendError(reply, 404, "documentId does not exist");
    }

    return reply.code(204).send();
  });

  app.patch<{ Params: DocumentParams }>("/documents/:id", async (request, reply) => {
    const document = store.get(request.params.id);

    if (!document) {
      return sendError(reply, 404, "documentId does not exist");
    }

    const body = (request.body ?? {}) as PatchDocumentBody;
    const validation = validatePatchChanges(body);

    if ("error" in validation) {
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
  });
}
