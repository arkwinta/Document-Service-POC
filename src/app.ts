import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { getPatchLimits } from "./config.js";
import { registerDocumentRoutes } from "./routes/documents.js";
import { registerSearchRoutes } from "./routes/search.js";
import { DocumentStore } from "./services/document-store.js";

const publicDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

export function buildApp() {
  const patchLimits = getPatchLimits();
  const app = Fastify({
    logger: true,
    bodyLimit: patchLimits.maxPatchRequestBytes,
  });
  const store = new DocumentStore();

  registerDocumentRoutes(app, store, patchLimits);
  registerSearchRoutes(app, store);

  app.register(fastifyStatic, { root: publicDir });

  app.setErrorHandler(async (error, _request, reply) => {
    app.log.error(error);

    const statusCode =
      typeof error === "object" && error !== null && "statusCode" in error
        ? error.statusCode
        : undefined;
    const errorCode =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;

    if (statusCode === 413 || errorCode === "FST_ERR_CTP_BODY_TOO_LARGE") {
      return reply.code(413).send({
        error: "patch request body exceeds configured limit",
        code: 413,
      });
    }

    return reply.code(500).send({
      error: "internal server error",
      code: 500,
    });
  });

  return app;
}
