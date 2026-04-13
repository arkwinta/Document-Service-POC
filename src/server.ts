import { buildApp } from "./app.js";

const app = buildApp();
const port = Number.parseInt(process.env.PORT ?? "3000", 10);
const host = process.env.HOST ?? "0.0.0.0";

try {
  const address = await app.listen({ port, host });
  app.log.info(`server listening at ${address}`);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
