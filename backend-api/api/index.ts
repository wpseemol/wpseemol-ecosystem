/**
 * Vercel serverless entry (Express).
 * Import compiled output — path aliases (@/) are resolved by tsc-alias into dist/.
 * Vercel project Root Directory = `backend-api`
 */
import app from "../dist/app.js";

export default app;
