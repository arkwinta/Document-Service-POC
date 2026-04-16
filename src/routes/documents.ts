import type { FastifyInstance, FastifyReply } from "fastify";
import { applyReplacementBatch } from "../services/bulk-replacement-service.js";
import { DocumentStore } from "../services/document-store.js";
import { validateReplaceChanges } from "../services/replacement-validation.js";
import type { PatchLimits } from "../types.js";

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

export function sendError(reply: FastifyReply, code: number, error: string) {
  return reply.code(code).send({ error, code });
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function registerDocumentRoutes(
  app: FastifyInstance,
  store: DocumentStore,
  patchLimits: PatchLimits,
) {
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

    if (Buffer.byteLength(document.content, "utf8") > patchLimits.maxPatchContentBytes) {
      return sendError(reply, 413, "document content exceeds configured patch limit");
    }

    const body = (request.body ?? {}) as PatchDocumentBody;
    const validation = validateReplaceChanges(body.changes);

    if (!validation.ok) {
      return sendError(reply, 400, validation.error);
    }

    if (validation.changes.length > patchLimits.maxPatchChanges) {
      return sendError(reply, 413, "patch change count exceeds configured limit");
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
