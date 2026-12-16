import "@/load-env";
import app from "@/app";

const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
  console.log(`[backend-api] Express + Prisma listening on http://localhost:${port}`);
});
