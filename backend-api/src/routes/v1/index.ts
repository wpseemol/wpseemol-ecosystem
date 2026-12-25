import { Router } from "express";
import { requireApiPublicKey } from "@/middleware/api-key";
import adminDashboardRouter from "@/routes/v1/admin-dashboard";
import adsRouter from "@/routes/v1/ads";
import authRouter from "@/routes/v1/auth";
import healthRouter from "@/routes/v1/health";
import locateRouter from "@/routes/v1/locate";
import notificationsRouter from "@/routes/v1/notifications";
import pushRouter from "@/routes/v1/push";
import sketchRouter from "@/routes/v1/sketch";
import socialRouter from "@/routes/v1/social";
import sudokuRouter from "@/routes/v1/sudoku";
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
v1Router.use("/push", pushRouter);
v1Router.use("/notifications", notificationsRouter);
v1Router.use("/tictactoe", tictactoeRouter);
v1Router.use("/social", socialRouter);
v1Router.use("/sudoku", sudokuRouter);
v1Router.use("/sketch", sketchRouter);
v1Router.use("/admin-dashboard", adminDashboardRouter);
// Old path, kept until every deployed dashboard calls /admin-dashboard.
v1Router.use("/admin", adminDashboardRouter);
v1Router.use("/locate", locateRouter);

export default v1Router;
