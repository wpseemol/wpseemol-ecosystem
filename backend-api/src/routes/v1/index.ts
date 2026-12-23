import { Router } from "express";
import { requireApiPublicKey } from "@/middleware/api-key";
import adminRouter from "@/routes/v1/admin";
import adsRouter from "@/routes/v1/ads";
import authRouter from "@/routes/v1/auth";
import healthRouter from "@/routes/v1/health";
import locateRouter from "@/routes/v1/locate";
import socialRouter from "@/routes/v1/social";
import tictactoeRouter from "@/routes/v1/tictactoe";
import trackRouter from "@/routes/v1/track";
import uploadsRouter from "@/routes/v1/uploads";

const v1Router: Router = Router();

v1Router.use(requireApiPublicKey);

v1Router.use("/health", healthRouter);
v1Router.use("/auth", authRouter);
v1Router.use("/uploads", uploadsRouter);
v1Router.use("/ads", adsRouter);
v1Router.use("/track", trackRouter);
v1Router.use("/tictactoe", tictactoeRouter);
v1Router.use("/social", socialRouter);
v1Router.use("/admin", adminRouter);
v1Router.use("/locate", locateRouter);

export default v1Router;
