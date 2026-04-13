import Fastify from "fastify";
import { registerDocumentRoutes } from "./routes/documents.js";
import { registerSearchRoutes } from "./routes/search.js";
import { DocumentStore } from "./services/document-store.js";

export function buildApp() {
  const app = Fastify({ logger: true });
  const store = new DocumentStore();

  registerDocumentRoutes(app, store);
  registerSearchRoutes(app, store);

  app.setErrorHandler(async (error, _request, reply) => {
    app.log.error(error);

    return reply.code(500).send({
      error: "internal server error",
      code: 500,
    });
  });

  return app;
}
