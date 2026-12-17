import { getRectangleCorners } from "@/core/geometry/domain";
import type { Cell } from "@/core/geometry/types";
import type {
  DiagramDocument,
  DiagramIssue,
  MovePlacementRequest,
  MovePlacementResult,
  CreateElementPlacementRequest,
  CreateElementPlacementResult,
  RemovePlacementRequest,
  RemovePlacementResult,
} from "./types";

function validateCell(cell: Cell, path: string): DiagramIssue[] {
  const issues: DiagramIssue[] = [];
  for (const axis of ["x", "y"] as const) {
    if (!Number.isSafeInteger(cell[axis]))
      issues.push({ code: "INVALID_CELL", path: `${path}.${axis}` });
  }
  return issues;
}

export function validateDiagram(
  document: DiagramDocument,
): readonly DiagramIssue[] {
  const issues: DiagramIssue[] = [];
  const resourceIds = new Set<string>();
  const elementIds = new Set<string>();
  const viewIds = new Set<string>();
  const placementIds = new Set<string>();
  const surfaceIds = new Set<string>();

  function validateId(id: string, path: string, ids?: Set<string>): boolean {
    if (id.trim().length === 0) {
      issues.push({ code: "INVALID_ID", path });
      return false;
    }
    if (ids?.has(id)) {
      issues.push({ code: "DUPLICATE_ID", path });
    }
    ids?.add(id);
    return true;
  }

  function validateReference(id: string, path: string, ids: Set<string>): void {
    if (validateId(id, path) && !ids.has(id)) {
      issues.push({ code: "MISSING_REFERENCE", path });
    }
  }

  validateId(document.id, "$.id");
  document.resources.forEach((resource, index) => {
    validateId(resource.id, `$.resources[${index}].id`, resourceIds);
  });
  document.elements.forEach((element, index) => {
    const path = `$.elements[${index}]`;
    validateId(element.id, `${path}.id`, elementIds);
    validateReference(element.resourceId, `${path}.resourceId`, resourceIds);
  });
  document.views.forEach((view, viewIndex) => {
    const viewPath = `$.views[${viewIndex}]`;
    validateId(view.id, `${viewPath}.id`, viewIds);
    view.placements.forEach((placement, index) => {
      const path = `${viewPath}.placements[${index}]`;
      validateId(placement.id, `${path}.id`, placementIds);
      validateReference(placement.elementId, `${path}.elementId`, elementIds);
      issues.push(...validateCell(placement.cell, `${path}.cell`));
    });
    view.surfaces.forEach((surface, index) => {
      const path = `${viewPath}.surfaces[${index}]`;
      validateId(surface.id, `${path}.id`, surfaceIds);
      try {
        getRectangleCorners(surface.rectangle);
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        issues.push({ code: "INVALID_RECTANGLE", path: `${path}.rectangle` });
      }
    });
  });

  return issues;
}

/** Destination diagnostics use the requested placement's document path,
 * $.views[viewIndex].placements[placementIndex].cell.x (or .y).
 * Input document diagnostics retain validateDiagram's original paths.
 */
export function movePlacement(
  document: DiagramDocument,
  request: MovePlacementRequest,
): MovePlacementResult {
  const issues = validateDiagram(document);
  if (issues.length > 0) return { status: "invalid-document", issues };
  const viewIndex = document.views.findIndex(
    (view) => view.id === request.viewId,
  );
  const view = document.views[viewIndex];
  if (!view) return { status: "missing-view", viewId: request.viewId };
  const placementIndex = view.placements.findIndex(
    (placement) => placement.id === request.placementId,
  );
  const placement = view.placements[placementIndex];
  if (!placement)
    return {
      status: "missing-placement",
      viewId: request.viewId,
      placementId: request.placementId,
    };
  const cellIssues = validateCell(
    request.cell,
    `$.views[${viewIndex}].placements[${placementIndex}].cell`,
  );
  if (cellIssues.length > 0)
    return { status: "invalid-cell", issues: cellIssues };
  if (
    placement.cell.x === request.cell.x &&
    placement.cell.y === request.cell.y
  )
    return { status: "unchanged", document };
  const placements = view.placements.map((entry, index) =>
    index === placementIndex
      ? { ...placement, cell: { x: request.cell.x, y: request.cell.y } }
      : entry,
  );
  return {
    status: "moved",
    document: {
      ...document,
      views: document.views.map((entry, index) =>
        index === viewIndex ? { ...view, placements } : entry,
      ),
    },
  };
}

/** invalid-request paths are rooted in the request, not the document.
 * Document diagnostics retain validateDiagram's original paths.
 */
export function createElementPlacement(
  document: DiagramDocument,
  request: CreateElementPlacementRequest,
): CreateElementPlacementResult {
  const documentIssues = validateDiagram(document);
  if (documentIssues.length)
    return { status: "invalid-document", issues: documentIssues };
  const view = document.views.find((entry) => entry.id === request.viewId);
  if (!view) return { status: "missing-view", viewId: request.viewId };
  const resource = document.resources.find(
    (entry) => entry.id === request.resourceId,
  );
  if (!resource)
    return { status: "missing-resource", resourceId: request.resourceId };
  const issues: DiagramIssue[] = [];
  const identities = [
    {
      id: request.elementId,
      path: "$.elementId",
    },
    {
      id: request.placementId,
      path: "$.placementId",
    },
  ];
  for (const { id, path } of identities)
    if (id.trim().length === 0) issues.push({ code: "INVALID_ID", path });
  if (
    request.elementId.trim().length > 0 &&
    document.elements.some((entry) => entry.id === request.elementId)
  )
    issues.push({ code: "DUPLICATE_ID", path: "$.elementId" });
  if (
    request.placementId.trim().length > 0 &&
    document.views.some((entry) =>
      entry.placements.some(
        (placement) => placement.id === request.placementId,
      ),
    )
  )
    issues.push({ code: "DUPLICATE_ID", path: "$.placementId" });
  issues.push(...validateCell(request.cell, "$.cell"));
  if (issues.length) return { status: "invalid-request", issues };
  const element = {
    id: request.elementId,
    name: resource.name,
    resourceId: resource.id,
  };
  const placement = {
    id: request.placementId,
    elementId: element.id,
    cell: { x: request.cell.x, y: request.cell.y },
  };
  return {
    status: "created",
    document: {
      ...document,
      elements: [...document.elements, element],
      views: document.views.map((entry) =>
        entry === view
          ? { ...view, placements: [...view.placements, placement] }
          : entry,
      ),
    },
  };
}

export function removePlacement(
  document: DiagramDocument,
  request: RemovePlacementRequest,
): RemovePlacementResult {
  const issues = validateDiagram(document);
  if (issues.length) return { status: "invalid-document", issues };
  const view = document.views.find((entry) => entry.id === request.viewId);
  if (!view) return { status: "missing-view", viewId: request.viewId };
  const placement = view.placements.find(
    (entry) => entry.id === request.placementId,
  );
  if (!placement)
    return {
      status: "missing-placement",
      viewId: request.viewId,
      placementId: request.placementId,
    };
  return {
    status: "removed",
    document: {
      ...document,
      views: document.views.map((entry) =>
        entry === view
          ? {
              ...view,
              placements: view.placements.filter((item) => item !== placement),
            }
          : entry,
      ),
    },
  };
}
