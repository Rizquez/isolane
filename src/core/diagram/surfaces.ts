import type { LogicalRectangle } from '@/core/geometry/types';
import type {
  DiagramDocument,
  DiagramIssue,
  DiagramView,
  VisualSurface,
} from './types';
import {
  validateId,
  validateRectangle,
  validateDiagram,
  validateGroupAssignment,
} from './validation';

export type CreateSurfaceRequest = Readonly<{
  viewId: string;
  surfaceId: string;
  rectangle: LogicalRectangle;
}>;

export type CreateSurfaceResult =
  | Readonly<{ status: 'created'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-view'; viewId: string }>
  | Readonly<{
      status: 'invalid-id' | 'duplicate-id' | 'invalid-rectangle';
      issues: readonly DiagramIssue[];
    }>;

export type RemoveSurfaceRequest = Readonly<{
  viewId: string;
  surfaceId: string;
}>;

export type RemoveSurfaceResult =
  | Readonly<{ status: 'removed'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-view'; viewId: string }>
  | Readonly<{ status: 'missing-surface'; viewId: string; surfaceId: string }>;

export type UpdateSurfaceRectangleRequest = Readonly<{
  viewId: string;
  surfaceId: string;
  rectangle: LogicalRectangle;
}>;

export type UpdateSurfaceRectangleResult =
  | Readonly<{ status: 'updated' | 'unchanged'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-view'; viewId: string }>
  | Readonly<{ status: 'missing-surface'; viewId: string; surfaceId: string }>
  | Readonly<{ status: 'invalid-rectangle'; issues: readonly DiagramIssue[] }>;

export type SetSurfaceGroupRequest = Readonly<{
  viewId: string;
  surfaceId: string;
  groupId: string | null;
}>;

export type SetSurfaceGroupResult =
  | Readonly<{ status: 'updated' | 'unchanged'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-view'; viewId: string }>
  | Readonly<{ status: 'missing-surface'; viewId: string; surfaceId: string }>
  | Readonly<{ status: 'invalid-group-id'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-group'; groupId: string }>
  | Readonly<{
      status: 'duplicate-group-association';
      viewId: string;
      surfaceId: string;
      groupId: string;
      issues: readonly DiagramIssue[];
    }>;

function replaceSurface(
  document: DiagramDocument,
  view: DiagramView,
  surface: VisualSurface,
  replacement: VisualSurface,
): DiagramDocument {
  return {
    ...document,
    views: document.views.map((entry) =>
      entry === view
        ? {
            ...view,
            surfaces: view.surfaces.map((entry) =>
              entry === surface ? replacement : entry,
            ),
          }
        : entry,
    ),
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
    document: replaceSurface(document, view, surface, {
      ...surface,
      rectangle: {
        position: { space: 'logical', x: position.x, y: position.y },
        width,
        depth,
      },
    }),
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

  const groupIssue = validateGroupAssignment(document, request.groupId);
  if (groupIssue) return groupIssue;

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
    document: replaceSurface(document, view, surface, {
      ...surface,
      groupId: request.groupId,
    }),
  };
}
