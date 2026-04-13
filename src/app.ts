import Fastify from "fastify";
import { DocumentStore } from "./services/document-store.js";

export function buildApp() {
  const app = Fastify();
  const store = new DocumentStore();

  app.post("/documents", async (request, reply) => {
    const body = request.body as { title?: string; content?: string };

    const document = store.create({
      title: body.title ?? "",
      content: body.content ?? "",
    });

    return reply.code(201).send({ document });
  });

  app.get("/documents", async () => {
    return { documents: store.list() };
  });

  return app;
}
