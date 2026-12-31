import { getRectangleCorners } from '@/core/geometry/domain';
import type { Cell, LogicalRectangle } from '@/core/geometry/types';
import type {
  DiagramDocument,
  DiagramIssue,
  DiagramView,
  VisualSurface,
} from './types';

export function isBlank(value: string): boolean {
  return value.trim().length === 0;
}

export function validateId(
  id: string,
  path: string,
  issues: DiagramIssue[],
  ids?: Set<string>,
): boolean {
  if (isBlank(id)) {
    issues.push({ code: 'INVALID_ID', path });
    return false;
  }
  if (ids?.has(id)) {
    issues.push({ code: 'DUPLICATE_ID', path });
  }
  ids?.add(id);
  return true;
}

export function validateGroupName(
  name: string,
  path: string,
  issues: DiagramIssue[],
): void {
  if (isBlank(name)) {
    issues.push({ code: 'INVALID_NAME', path });
  }
}

export function validateGroupAssignment(
  document: DiagramDocument,
  groupId: string | null,
):
  | Readonly<{ status: 'invalid-group-id'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-group'; groupId: string }>
  | null {
  if (groupId === null) return null;
  const issues: DiagramIssue[] = [];
  if (!validateId(groupId, '$.groupId', issues))
    return { status: 'invalid-group-id', issues };
  if (!document.groups.some((group) => group.id === groupId))
    return { status: 'missing-group', groupId };
  return null;
}

function validateReference(
  id: string,
  path: string,
  ids: ReadonlySet<string>,
  issues: DiagramIssue[],
): void {
  if (validateId(id, path, issues) && !ids.has(id)) {
    issues.push({ code: 'MISSING_REFERENCE', path });
  }
}

export function validateRectangle(
  source: Readonly<{ rectangle: LogicalRectangle }>,
  path: string,
  issues: DiagramIssue[],
): void {
  try {
    getRectangleCorners(source.rectangle);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    issues.push({ code: 'INVALID_RECTANGLE', path });
  }
}

function validateSurface(
  surface: VisualSurface,
  path: string,
  ids: Set<string>,
  issues: DiagramIssue[],
): void {
  validateId(surface.id, `${path}.id`, issues, ids);
  validateRectangle(surface, `${path}.rectangle`, issues);
}

export function validateCell(cell: Cell, path: string): DiagramIssue[] {
  const issues: DiagramIssue[] = [];
  for (const axis of ['x', 'y'] as const) {
    if (!Number.isSafeInteger(cell[axis])) {
      issues.push({ code: 'INVALID_CELL', path: `${path}.${axis}` });
    }
  }
  return issues;
}

function validateSurfaceAssociations(
  document: DiagramDocument,
  groupIds: ReadonlySet<string>,
  issues: DiagramIssue[],
): void {
  document.views.forEach((view, viewIndex) => {
    const associatedIds = new Set<string>();

    view.surfaces.forEach((surface, index) => {
      if (surface.groupId === null) return;

      const path = `$.views[${viewIndex}].surfaces[${index}].groupId`;
      const issueCount = issues.length;

      validateReference(surface.groupId, path, groupIds, issues);

      if (issues.length !== issueCount) return;

      if (associatedIds.has(surface.groupId)) {
        issues.push({ code: 'DUPLICATE_GROUP_ASSOCIATION', path });
      }

      associatedIds.add(surface.groupId);
    });
  });
}

function validateViews(
  views: readonly DiagramView[],
  elementIds: ReadonlySet<string>,
  issues: DiagramIssue[],
): void {
  const viewIds = new Set<string>();
  const placementIds = new Set<string>();
  const surfaceIds = new Set<string>();
  views.forEach((view, viewIndex) => {
    const viewPath = `$.views[${viewIndex}]`;
    validateId(view.id, `${viewPath}.id`, issues, viewIds);
    view.placements.forEach((placement, index) => {
      const path = `${viewPath}.placements[${index}]`;
      validateId(placement.id, `${path}.id`, issues, placementIds);
      validateReference(
        placement.elementId,
        `${path}.elementId`,
        elementIds,
        issues,
      );
      issues.push(...validateCell(placement.cell, `${path}.cell`));
    });
    view.surfaces.forEach((surface, index) => {
      const path = `${viewPath}.surfaces[${index}]`;
      validateSurface(surface, path, surfaceIds, issues);
    });
  });
}

export function validateDiagram(
  document: DiagramDocument,
): readonly DiagramIssue[] {
  const issues: DiagramIssue[] = [];
  const resourceIds = new Set<string>();
  const elementIds = new Set<string>();

  validateId(document.id, '$.id', issues);

  document.resources.forEach((resource, index) => {
    validateId(resource.id, `$.resources[${index}].id`, issues, resourceIds);
  });

  document.elements.forEach((element, index) => {
    const path = `$.elements[${index}]`;
    validateId(element.id, `${path}.id`, issues, elementIds);
    validateReference(
      element.resourceId,
      `${path}.resourceId`,
      resourceIds,
      issues,
    );
  });

  validateViews(document.views, elementIds, issues);

  const groupIds = new Set<string>();
  document.groups.forEach((group, index) => {
    const path = `$.groups[${index}]`;
    validateId(group.id, `${path}.id`, issues, groupIds);
    validateGroupName(group.name, `${path}.name`, issues);
  });

  validateSurfaceAssociations(document, groupIds, issues);
  document.elements.forEach((element, index) => {
    if (element.groupId !== null) {
      validateReference(
        element.groupId,
        `$.elements[${index}].groupId`,
        groupIds,
        issues,
      );
    }
  });
  return issues;
}
