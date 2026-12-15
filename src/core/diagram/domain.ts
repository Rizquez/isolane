import { getRectangleCorners } from "@/core/geometry/domain";
import type { DiagramDocument, DiagramIssue } from "./types";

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
      for (const axis of ["x", "y"] as const) {
        if (!Number.isSafeInteger(placement.cell[axis])) {
          issues.push({ code: "INVALID_CELL", path: `${path}.cell.${axis}` });
        }
      }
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
