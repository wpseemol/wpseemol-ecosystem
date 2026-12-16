/**
 * Vercel serverless entry (Hono).
 * Project Root Directory in Vercel should be `backend-api`.
 */
import { handle } from "hono/vercel";
import { app } from "../src/app.js";

export const runtime = "nodejs";

export default handle(app);
