import "@/load-env";
import app from "@/app";
import { assertApiSecretConfigured } from "@/lib/api-keys";

assertApiSecretConfigured();

const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
  console.log(`[backend-api] Express + Prisma listening on http://localhost:${port}`);
});
