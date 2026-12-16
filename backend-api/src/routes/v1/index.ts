import { Router } from "express";
import { requireApiPublicKey } from "@/middleware/api-key";
import authRouter from "@/routes/v1/auth";
import healthRouter from "@/routes/v1/health";
import tictactoeRouter from "@/routes/v1/tictactoe";
import uploadsRouter from "@/routes/v1/uploads";

const v1Router: Router = Router();

v1Router.use(requireApiPublicKey);

v1Router.use("/health", healthRouter);
v1Router.use("/auth", authRouter);
v1Router.use("/uploads", uploadsRouter);
v1Router.use("/tictactoe", tictactoeRouter);

export default v1Router;
