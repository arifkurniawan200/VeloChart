import { serve } from "@hono/node-server";
import { createCoreApp } from "./app.js";

const port = Number(process.env.PORT ?? process.env.CORE_API_PORT ?? 4000);
const app = createCoreApp();

const server = serve({ fetch: app.fetch, port, hostname: "0.0.0.0" }, (info) => {
  console.log(`VeloChart Core API listening on http://0.0.0.0:${info.port}`);
});

process.on("SIGINT", () => {
  server.close();
  process.exit(0);
});

process.on("SIGTERM", () => {
  server.close(() => process.exit(0));
});
