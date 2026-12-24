import { Router } from "express";
import { requireAppLevel } from "@/middleware/app-level";
import projectsRouter from "@/routes/v1/sketch/projects";

/** /v1/sketch/* — wpSketch (shares the wpseemol app level + public key). */
const sketchRouter: Router = Router();

sketchRouter.use(requireAppLevel("wpseemol"));

sketchRouter.use("/projects", projectsRouter);

export default sketchRouter;
