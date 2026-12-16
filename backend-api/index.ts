/**
 * Root Vercel entry — Express framework preset also builds λ index.
 * Must load compiled dist (aliases already resolved), same as api/index.
 */
import app from "./dist/app.js";

export default app;
