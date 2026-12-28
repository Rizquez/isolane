import {
  resolveCellGroup,
  resolveMoveGroup,
  updateElementGroup,
  clearGroupMemberships,
} from './membership';
import { getRectangleCorners } from '@/core/geometry/domain';
import type { Cell, LogicalRectangle } from '@/core/geometry/types';
import type {
  DiagramDocument,
  DiagramIssue,
  MovePlacementRequest,
  MovePlacementResult,
  CreateElementPlacementRequest,
  CreateElementPlacementResult,
  RemovePlacementRequest,
  RemovePlacementResult,
  VisualSurface,
  CreateSurfaceRequest,
  CreateSurfaceResult,
  RemoveSurfaceRequest,
  RemoveSurfaceResult,
  UpdateSurfaceRectangleRequest,
  UpdateSurfaceRectangleResult,
  CreateFunctionalGroupRequest,
  CreateFunctionalGroupResult,
  RenameFunctionalGroupRequest,
  RenameFunctionalGroupResult,
  RemoveFunctionalGroupRequest,
  RemoveFunctionalGroupResult,
  SetSurfaceGroupRequest,
  SetSurfaceGroupResult,
  DiagramView,
  SetElementGroupRequest,
  SetElementGroupResult,
} from './types';

function isBlank(value: string): boolean {
  return value.trim().length === 0;
}

function validateId(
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

function validateGroupName(
  name: string,
  path: string,
  issues: DiagramIssue[],
): void {
  if (isBlank(name)) {
    issues.push({ code: 'INVALID_NAME', path });
  }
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

function validateRectangle(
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

function validateCell(cell: Cell, path: string): DiagramIssue[] {
  const issues: DiagramIssue[] = [];
  for (const axis of ['x', 'y'] as const) {
    if (!Number.isSafeInteger(cell[axis])) {
      issues.push({ code: 'INVALID_CELL', path: `${path}.${axis}` });
    }
  }
  return issues;
}

function validateCreationRequest(
  document: DiagramDocument,
  request: CreateElementPlacementRequest,
): DiagramIssue[] {
  const issues: DiagramIssue[] = [];
  const identities = [
    {
      id: request.elementId,
      path: '$.elementId',
    },
    {
      id: request.placementId,
      path: '$.placementId',
    },
  ];
  for (const { id, path } of identities) {
    validateId(id, path, issues);
  }

  if (
    !isBlank(request.elementId) &&
    document.elements.some((entry) => entry.id === request.elementId)
  ) {
    issues.push({ code: 'DUPLICATE_ID', path: '$.elementId' });
  }

  if (
    !isBlank(request.placementId) &&
    document.views.some((entry) =>
      entry.placements.some(
        (placement) => placement.id === request.placementId,
      ),
    )
  ) {
    issues.push({ code: 'DUPLICATE_ID', path: '$.placementId' });
  }

  issues.push(...validateCell(request.cell, '$.cell'));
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

export function validateDiagram(
  document: DiagramDocument,
): readonly DiagramIssue[] {
  const issues: DiagramIssue[] = [];
  const resourceIds = new Set<string>();
  const elementIds = new Set<string>();
  const viewIds = new Set<string>();
  const placementIds = new Set<string>();
  const surfaceIds = new Set<string>();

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

  document.views.forEach((view, viewIndex) => {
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

// Destination diagnostics use the requested placement's document path,
// $.views[viewIndex].placements[placementIndex].cell.x (or .y)
// Input document diagnostics retain validateDiagram's original paths
export function movePlacement(
  document: DiagramDocument,
  request: MovePlacementRequest,
): MovePlacementResult {
  const issues = validateDiagram(document);
  if (issues.length > 0) {
    return { status: 'invalid-document', issues };
  }

  const viewIndex = document.views.findIndex(
    (view) => view.id === request.viewId,
  );

  const view = document.views[viewIndex];
  if (!view) {
    return { status: 'missing-view', viewId: request.viewId };
  }

  const placementIndex = view.placements.findIndex(
    (placement) => placement.id === request.placementId,
  );

  const placement = view.placements[placementIndex];
  if (!placement) {
    return {
      status: 'missing-placement',
      viewId: request.viewId,
      placementId: request.placementId,
    };
  }

  const cellIssues = validateCell(
    request.cell,
    `$.views[${viewIndex}].placements[${placementIndex}].cell`,
  );

  if (cellIssues.length > 0) {
    return { status: 'invalid-cell', issues: cellIssues };
  }

  if (
    placement.cell.x === request.cell.x &&
    placement.cell.y === request.cell.y
  ) {
    return { status: 'unchanged', document };
  }

  const element = document.elements.find(
    (entry) => entry.id === placement.elementId,
  );

  if (!element) {
    return {
      status: 'invalid-document',
      issues: [
        {
          code: 'MISSING_REFERENCE',
          path: `$.views[${viewIndex}].placements[${placementIndex}].elementId`,
        },
      ],
    };
  }

  const groupId = resolveMoveGroup(view, element, placement.cell, request.cell);
  const elements = updateElementGroup(document.elements, element, groupId);
  const placements = view.placements.map((entry, index) =>
    index === placementIndex
      ? { ...placement, cell: { x: request.cell.x, y: request.cell.y } }
      : entry,
  );

  return {
    status: 'moved',
    document: {
      ...document,
      elements,
      views: document.views.map((entry, index) =>
        index === viewIndex ? { ...view, placements } : entry,
      ),
    },
  };
}

// invalid-request paths are rooted in the request, not the document
// Document diagnostics retain validateDiagram's original paths
export function createElementPlacement(
  document: DiagramDocument,
  request: CreateElementPlacementRequest,
): CreateElementPlacementResult {
  const documentIssues = validateDiagram(document);
  if (documentIssues.length) {
    return { status: 'invalid-document', issues: documentIssues };
  }

  const view = document.views.find((entry) => entry.id === request.viewId);
  if (!view) {
    return { status: 'missing-view', viewId: request.viewId };
  }

  const resource = document.resources.find(
    (entry) => entry.id === request.resourceId,
  );
  if (!resource) {
    return { status: 'missing-resource', resourceId: request.resourceId };
  }

  const issues = validateCreationRequest(document, request);
  if (issues.length) {
    return { status: 'invalid-request', issues };
  }

  const element = {
    id: request.elementId,
    name: resource.name,
    resourceId: resource.id,
    groupId: resolveCellGroup(view, request.cell),
  };

  const placement = {
    id: request.placementId,
    elementId: element.id,
    cell: { x: request.cell.x, y: request.cell.y },
  };

  return {
    status: 'created',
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
  if (issues.length) {
    return { status: 'invalid-document', issues };
  }

  const view = document.views.find((entry) => entry.id === request.viewId);
  if (!view) {
    return { status: 'missing-view', viewId: request.viewId };
  }

  const placement = view.placements.find(
    (entry) => entry.id === request.placementId,
  );
  if (!placement) {
    return {
      status: 'missing-placement',
      viewId: request.viewId,
      placementId: request.placementId,
    };
  }

  return {
    status: 'removed',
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

// Precedence: document, view, request identity, global surface uniqueness, rectangle
// Request diagnostics use $.surfaceId and $.rectangle
export function createSurface(
  document: DiagramDocument,
  request: CreateSurfaceRequest,
): CreateSurfaceResult {
  const issues = validateDiagram(document);
  if (issues.length) {
    return { status: 'invalid-document', issues };
  }

  const view = document.views.find((entry) => entry.id === request.viewId);
  if (!view) {
    return { status: 'missing-view', viewId: request.viewId };
  }

  const requestIssues: DiagramIssue[] = [];
  if (!validateId(request.surfaceId, '$.surfaceId', requestIssues)) {
    return { status: 'invalid-id', issues: requestIssues };
  }

  if (
    document.views.some((entry) =>
      entry.surfaces.some((surface) => surface.id === request.surfaceId),
    )
  ) {
    return {
      status: 'duplicate-id',
      issues: [{ code: 'DUPLICATE_ID', path: '$.surfaceId' }],
    };
  }

  validateRectangle(request, '$.rectangle', requestIssues);

  if (requestIssues.length) {
    return { status: 'invalid-rectangle', issues: requestIssues };
  }

  const { position, width, depth } = request.rectangle;
  const surface: VisualSurface = {
    id: request.surfaceId,
    groupId: null,
    rectangle: {
      position: {
        space: 'logical',
        x: position.x,
        y: position.y,
      },
      width,
      depth,
    },
  };

  return {
    status: 'created',
    document: {
      ...document,
      views: document.views.map((entry) =>
        entry === view
          ? { ...view, surfaces: [...view.surfaces, surface] }
          : entry,
      ),
    },
  };
}

// Precedence: document, view, surface lookup; never remove a model entity
export function removeSurface(
  document: DiagramDocument,
  request: RemoveSurfaceRequest,
): RemoveSurfaceResult {
  const issues = validateDiagram(document);
  if (issues.length) {
    return { status: 'invalid-document', issues };
  }

  const view = document.views.find((entry) => entry.id === request.viewId);
  if (!view) {
    return { status: 'missing-view', viewId: request.viewId };
  }

  const surface = view.surfaces.find((entry) => entry.id === request.surfaceId);
  if (!surface) {
    return {
      status: 'missing-surface',
      viewId: request.viewId,
      surfaceId: request.surfaceId,
    };
  }

  return {
    status: 'removed',
    document: {
      ...document,
      views: document.views.map((entry) =>
        entry === view
          ? {
              ...view,
              surfaces: view.surfaces.filter((entry) => entry !== surface),
            }
          : entry,
      ),
    },
  };
}

// Precedence: document, view, surface, rectangle, unchanged geometry
export function updateSurfaceRectangle(
  document: DiagramDocument,
  request: UpdateSurfaceRectangleRequest,
): UpdateSurfaceRectangleResult {
  const issues = validateDiagram(document);
  if (issues.length) {
    return { status: 'invalid-document', issues };
  }

  const viewIndex = document.views.findIndex(
    (entry) => entry.id === request.viewId,
  );
  const view = document.views[viewIndex];
  if (!view) {
    return { status: 'missing-view', viewId: request.viewId };
  }

  const surfaceIndex = view.surfaces.findIndex(
    (entry) => entry.id === request.surfaceId,
  );
  const surface = view.surfaces[surfaceIndex];
  if (!surface) {
    return {
      status: 'missing-surface',
      viewId: request.viewId,
      surfaceId: request.surfaceId,
    };
  }

  const rectangleIssues: DiagramIssue[] = [];
  validateRectangle(
    request,
    `$.views[${viewIndex}].surfaces[${surfaceIndex}].rectangle`,
    rectangleIssues,
  );
  if (rectangleIssues.length) {
    return { status: 'invalid-rectangle', issues: rectangleIssues };
  }

  const { position, width, depth } = request.rectangle;
  const original = surface.rectangle;
  if (
    original.position.x === position.x &&
    original.position.y === position.y &&
    original.width === width &&
    original.depth === depth
  ) {
    return { status: 'unchanged', document };
  }

  return {
    status: 'updated',
    document: {
      ...document,
      views: document.views.map((entry) =>
        entry === view
          ? {
              ...view,
              surfaces: view.surfaces.map((entry) =>
                entry === surface
                  ? {
                      ...surface,
                      rectangle: {
                        position: {
                          space: 'logical',
                          x: position.x,
                          y: position.y,
                        },
                        width,
                        depth,
                      },
                    }
                  : entry,
              ),
            }
          : entry,
      ),
    },
  };
}

// Request diagnostics use $.groupId then $.name; the document is validated first
export function createFunctionalGroup(
  document: DiagramDocument,
  request: CreateFunctionalGroupRequest,
): CreateFunctionalGroupResult {
  const documentIssues = validateDiagram(document);
  if (documentIssues.length) {
    return { status: 'invalid-document', issues: documentIssues };
  }

  const issues: DiagramIssue[] = [];
  validateId(
    request.groupId,
    '$.groupId',
    issues,
    new Set(document.groups.map((group) => group.id)),
  );
  validateGroupName(request.name, '$.name', issues);
  if (issues.length) {
    return { status: 'invalid-request', issues };
  }

  return {
    status: 'created',
    document: {
      ...document,
      groups: [
        ...document.groups,
        {
          id: request.groupId,
          name: request.name,
        },
      ],
    },
  };
}

// Precedence: document, group lookup, name validation, exact name comparison
export function renameFunctionalGroup(
  document: DiagramDocument,
  request: RenameFunctionalGroupRequest,
): RenameFunctionalGroupResult {
  const documentIssues = validateDiagram(document);
  if (documentIssues.length) {
    return { status: 'invalid-document', issues: documentIssues };
  }

  const groupIndex = document.groups.findIndex(
    (group) => group.id === request.groupId,
  );
  const group = document.groups[groupIndex];
  if (!group) {
    return { status: 'missing-group', groupId: request.groupId };
  }

  const issues: DiagramIssue[] = [];
  validateGroupName(request.name, `$.groups[${groupIndex}].name`, issues);
  if (issues.length) {
    return { status: 'invalid-name', issues };
  }

  if (group.name === request.name) {
    return { status: 'unchanged', document };
  }

  return {
    status: 'renamed',
    document: {
      ...document,
      groups: document.groups.map((entry, index) =>
        index === groupIndex ? { ...group, name: request.name } : entry,
      ),
    },
  };
}

function removeGroupAssociations(
  views: readonly DiagramView[],
  groupId: string,
): readonly DiagramView[] {
  let changed = false;

  const updated = views.map((view) => {
    if (!view.surfaces.some((surface) => surface.groupId === groupId))
      return view;

    changed = true;

    return {
      ...view,
      surfaces: view.surfaces.map((surface) =>
        surface.groupId === groupId ? { ...surface, groupId: null } : surface,
      ),
    };
  });

  return changed ? updated : views;
}

// Remove the group and clear its visual associations atomically
export function removeFunctionalGroup(
  document: DiagramDocument,
  request: RemoveFunctionalGroupRequest,
): RemoveFunctionalGroupResult {
  const documentIssues = validateDiagram(document);
  if (documentIssues.length) {
    return { status: 'invalid-document', issues: documentIssues };
  }

  const group = document.groups.find((entry) => entry.id === request.groupId);
  if (!group) {
    return { status: 'missing-group', groupId: request.groupId };
  }

  return {
    status: 'removed',
    document: {
      ...document,
      groups: document.groups.filter((entry) => entry !== group),
      elements: clearGroupMemberships(document.elements, group.id),
      views: removeGroupAssociations(document.views, group.id),
    },
  };
}

// Request ID errors use $.groupId; association conflicts use the target surface path
export function setSurfaceGroup(
  document: DiagramDocument,
  request: SetSurfaceGroupRequest,
): SetSurfaceGroupResult {
  const issues = validateDiagram(document);
  if (issues.length) {
    return { status: 'invalid-document', issues };
  }

  const viewIndex = document.views.findIndex(
    (view) => view.id === request.viewId,
  );
  const view = document.views[viewIndex];
  if (!view) {
    return { status: 'missing-view', viewId: request.viewId };
  }

  const surfaceIndex = view.surfaces.findIndex(
    (surface) => surface.id === request.surfaceId,
  );
  const surface = view.surfaces[surfaceIndex];
  if (!surface) {
    return {
      status: 'missing-surface',
      viewId: request.viewId,
      surfaceId: request.surfaceId,
    };
  }

  if (request.groupId !== null) {
    const idIssues: DiagramIssue[] = [];
    if (!validateId(request.groupId, '$.groupId', idIssues)) {
      return { status: 'invalid-group-id', issues: idIssues };
    }
    if (!document.groups.some((group) => group.id === request.groupId)) {
      return { status: 'missing-group', groupId: request.groupId };
    }
  }

  if (surface.groupId === request.groupId) {
    return { status: 'unchanged', document };
  }

  if (
    request.groupId !== null &&
    view.surfaces.some(
      (entry) => entry !== surface && entry.groupId === request.groupId,
    )
  ) {
    return {
      status: 'duplicate-group-association',
      viewId: request.viewId,
      surfaceId: request.surfaceId,
      groupId: request.groupId,
      issues: [
        {
          code: 'DUPLICATE_GROUP_ASSOCIATION',
          path: `$.views[${viewIndex}].surfaces[${surfaceIndex}].groupId`,
        },
      ],
    };
  }

  return {
    status: 'updated',
    document: {
      ...document,
      views: document.views.map((entry) =>
        entry === view
          ? {
              ...view,
              surfaces: view.surfaces.map((entry) =>
                entry === surface
                  ? { ...surface, groupId: request.groupId }
                  : entry,
              ),
            }
          : entry,
      ),
    },
  };
}

// Precedence: document, element lookup, request group identity/existence, unchanged
export function setElementGroup(
  document: DiagramDocument,
  request: SetElementGroupRequest,
): SetElementGroupResult {
  const issues = validateDiagram(document);
  if (issues.length) {
    return { status: 'invalid-document', issues };
  }

  const element = document.elements.find(
    (entry) => entry.id === request.elementId,
  );
  if (!element) {
    return { status: 'missing-element', elementId: request.elementId };
  }

  if (request.groupId !== null) {
    const idIssues: DiagramIssue[] = [];
    if (!validateId(request.groupId, '$.groupId', idIssues)) {
      return { status: 'invalid-group-id', issues: idIssues };
    }
    if (!document.groups.some((group) => group.id === request.groupId)) {
      return { status: 'missing-group', groupId: request.groupId };
    }
  }

  if (element.groupId === request.groupId) {
    return { status: 'unchanged', document };
  }

  return {
    status: 'updated',
    document: {
      ...document,
      elements: updateElementGroup(document.elements, element, request.groupId),
    },
  };
}
