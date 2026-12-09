import { createPlanOps } from './plan-ops.mjs';
import { createReviewShip } from './review-ship.mjs';
import { createWorkspaceOps } from './workspace-ops.mjs';
import { createFleetRoadmap } from './fleet-roadmap.mjs';

export function createCommands(deps) {
  const commands = {};
  Object.assign(
    commands,
    createPlanOps(deps, commands),
    createReviewShip(deps, commands),
    createWorkspaceOps(deps, commands),
    createFleetRoadmap(deps, commands),
  );
  return commands;
}
