import { Router } from "express";
import authRouter from "@/routes/v1/auth";
import healthRouter from "@/routes/v1/health";
import uploadsRouter from "@/routes/v1/uploads";

const v1Router: Router = Router();

v1Router.use("/health", healthRouter);
v1Router.use("/auth", authRouter);
v1Router.use("/uploads", uploadsRouter);

export default v1Router;
