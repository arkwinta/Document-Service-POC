import type { FastifyInstance, FastifyReply } from "fastify";
import { applyReplacement } from "../services/change-service.js";
import { DocumentStore } from "../services/document-store.js";

type CreateDocumentBody = {
  title?: unknown;
  content?: unknown;
};

type DocumentParams = {
  id: string;
};

type PatchDocumentBody = {
  find?: unknown;
  replaceWith?: unknown;
  replaceAll?: unknown;
  caseSensitive?: unknown;
};

export function sendError(reply: FastifyReply, code: number, error: string) {
  return reply.code(code).send({ error, code });
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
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
      caseSensitive: body.caseSensitive,
    });

    if (replacement.replacementsApplied === 0) {
      return {
        document,
        replacementsApplied: 0,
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
    };
  });
}
