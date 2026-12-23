import { Router } from "express";
import { requireAppLevel } from "@/middleware/app-level";
import placesRouter from "@/routes/v1/locate/places";

/** /v1/locate/* — Locate app only (X-App-Level: locate + its public key). */
const locateRouter: Router = Router();

locateRouter.use(requireAppLevel("locate"));

locateRouter.use("/places", placesRouter);

export default locateRouter;
