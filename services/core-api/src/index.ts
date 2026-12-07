import { serve } from "@hono/node-server";
import { createCoreApp } from "./app.js";

const port = Number(process.env.CORE_API_PORT ?? 4000);
const app = createCoreApp();

const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`VeloChart Core API listening on http://localhost:${info.port}`);
});

process.on("SIGINT", () => {
  server.close();
  process.exit(0);
});

process.on("SIGTERM", () => {
  server.close(() => process.exit(0));
});
