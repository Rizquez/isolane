import type { Cell } from '@/core/geometry/types';
import {
  resolveCellGroup,
  resolveMoveGroup,
  updateElementGroup,
} from './membership';
import type { DiagramDocument, DiagramIssue } from './types';
import {
  isBlank,
  validateId,
  validateCell,
  validateDiagram,
} from './validation';

export type MovePlacementRequest = Readonly<{
  viewId: string;
  placementId: string;
  cell: Cell;
}>;

export type MovePlacementResult =
  | Readonly<{ status: 'moved' | 'unchanged'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-view'; viewId: string }>
  | Readonly<{
      status: 'missing-placement';
      viewId: string;
      placementId: string;
    }>
  | Readonly<{ status: 'invalid-cell'; issues: readonly DiagramIssue[] }>;

export type CreateElementPlacementRequest = Readonly<{
  viewId: string;
  resourceId: string;
  elementId: string;
  placementId: string;
  cell: Cell;
}>;

export type CreateElementPlacementResult =
  | Readonly<{ status: 'created'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-view'; viewId: string }>
  | Readonly<{ status: 'missing-resource'; resourceId: string }>
  | Readonly<{ status: 'invalid-request'; issues: readonly DiagramIssue[] }>;

export type RemovePlacementRequest = Readonly<{
  viewId: string;
  placementId: string;
}>;

export type RemovePlacementResult =
  | Readonly<{ status: 'removed'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-view'; viewId: string }>
  | Readonly<{
      status: 'missing-placement';
      viewId: string;
      placementId: string;
    }>;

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
