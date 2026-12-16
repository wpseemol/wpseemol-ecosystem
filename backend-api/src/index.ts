import { serve } from "@hono/node-server";
import { app } from "./app.js";

const port = Number(process.env.PORT || 4000);

console.log(`[backend-api] listening on http://localhost:${port}`);

serve({
  fetch: app.fetch,
  port,
});
