import type { FastifyInstance, FastifyReply } from "fastify";
import { DocumentStore } from "../services/document-store.js";
import { searchDocuments } from "../services/search-service.js";

type SearchQuerystring = {
  q?: unknown;
  caseSensitive?: unknown;
  limitPerDocument?: unknown;
  documentIds?: unknown;
};

export function sendError(reply: FastifyReply, code: number, error: string) {
  return reply.code(code).send({ error, code });
}

export function parseBoolean(value: unknown): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  return undefined;
}

export function parseDocumentIds(value: unknown): string[] | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((id) => id.trim())
      .filter((id) => id.length > 0);
  }

  if (Array.isArray(value)) {
    return value.flatMap((entry) => parseDocumentIds(entry) ?? []);
  }

  return undefined;
}

export function registerSearchRoutes(app: FastifyInstance, store: DocumentStore) {
  app.get<{ Querystring: SearchQuerystring }>("/search", async (request, reply) => {
    const query = request.query ?? {};

    if (typeof query.q !== "string" || query.q.trim().length === 0) {
      return sendError(reply, 400, "q query parameter must be a non-empty string");
    }

    const caseSensitive = parseBoolean(query.caseSensitive);
    if (query.caseSensitive !== undefined && caseSensitive === undefined) {
      return sendError(reply, 400, "caseSensitive query parameter must be a boolean");
    }

    let limitPerDocument: number | undefined;
    if (query.limitPerDocument !== undefined) {
      if (
        typeof query.limitPerDocument !== "string" ||
        !/^\d+$/.test(query.limitPerDocument) ||
        Number.parseInt(query.limitPerDocument, 10) <= 0
      ) {
        return sendError(
          reply,
          400,
          "limitPerDocument query parameter must be a positive integer",
        );
      }

      limitPerDocument = Number.parseInt(query.limitPerDocument, 10);
    }

    const documentIds = parseDocumentIds(query.documentIds);
    if (query.documentIds !== undefined && documentIds?.length === 0) {
      return sendError(reply, 400, "documentIds query parameter must include at least one documentId");
    }

    if (documentIds !== undefined) {
      const missingIds = store.findMissingIds(documentIds);
      if (missingIds.length > 0) {
        return sendError(reply, 404, "one or more requested documentIds do not exist");
      }
    }

    const results = searchDocuments(store.getMany(documentIds), query.q, {
      caseSensitive,
      limitPerDocument,
    });

    return {
      query: query.q,
      caseSensitive: caseSensitive ?? false,
      results,
    };
  });
}
