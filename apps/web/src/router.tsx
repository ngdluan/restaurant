import { createRouter as _createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function createRouter() {
  return _createRouter({ routeTree });
}
