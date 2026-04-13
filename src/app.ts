import Fastify from "fastify";
import { registerDocumentRoutes } from "./routes/documents.js";
import { DocumentStore } from "./services/document-store.js";

export function buildApp() {
  const app = Fastify();
  const store = new DocumentStore();

  registerDocumentRoutes(app, store);

  app.setErrorHandler(async (error, _request, reply) => {
    app.log.error(error);

    return reply.code(500).send({
      error: "internal server error",
      code: 500,
    });
  });

  return app;
}
