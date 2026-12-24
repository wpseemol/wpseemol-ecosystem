"use client";

import { useEffect, useState } from "react";
import { MoveController, type MoveDeps } from "./MoveController";

/** One Move-tool controller per canvas; `deps` are refreshed after every render. */
export function useMoveTool(deps: MoveDeps) {
  const [controller] = useState(() => new MoveController(deps));
  useEffect(() => {
    controller.setDeps(deps);
  });
  return controller;
}
