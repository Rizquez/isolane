import type { Cell, LogicalRectangle } from '@/core/geometry/types';

export type GraphicResource = Readonly<{
  id: string;
  name: string;
}>;

export type ModelElement = Readonly<{
  id: string;
  name: string;
  resourceId: string;
  groupId: string | null;
}>;

export type FunctionalGroup = Readonly<{
  id: string;
  name: string;
}>;

export type ElementPlacement = Readonly<{
  id: string;
  elementId: string;
  cell: Cell;
}>;

export type VisualSurface = Readonly<{
  id: string;
  rectangle: LogicalRectangle;
  groupId: string | null;
}>;

export type DiagramView = Readonly<{
  id: string;
  name: string;
  placements: readonly ElementPlacement[];
  surfaces: readonly VisualSurface[];
}>;

export type DiagramDocument = Readonly<{
  id: string;
  resources: readonly GraphicResource[];
  elements: readonly ModelElement[];
  groups: readonly FunctionalGroup[];
  views: readonly DiagramView[];
}>;

export type DiagramIssue = Readonly<{
  code:
    | 'INVALID_ID'
    | 'DUPLICATE_ID'
    | 'MISSING_REFERENCE'
    | 'INVALID_CELL'
    | 'INVALID_RECTANGLE'
    | 'INVALID_NAME'
    | 'DUPLICATE_GROUP_ASSOCIATION';
  path: string;
}>;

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

export type CreateFunctionalGroupRequest = Readonly<{
  groupId: string;
  name: string;
}>;

export type CreateFunctionalGroupResult =
  | Readonly<{ status: 'created'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'invalid-request'; issues: readonly DiagramIssue[] }>;

export type RenameFunctionalGroupRequest = Readonly<{
  groupId: string;
  name: string;
}>;

export type RenameFunctionalGroupResult =
  | Readonly<{ status: 'renamed' | 'unchanged'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-group'; groupId: string }>
  | Readonly<{ status: 'invalid-name'; issues: readonly DiagramIssue[] }>;

export type RemoveFunctionalGroupRequest = Readonly<{
  groupId: string;
}>;

export type RemoveFunctionalGroupResult =
  | Readonly<{ status: 'removed'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-group'; groupId: string }>;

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

export type SetElementGroupRequest = Readonly<{
  elementId: string;
  groupId: string | null;
}>;

export type SetElementGroupResult =
  | Readonly<{ status: 'updated' | 'unchanged'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-element'; elementId: string }>
  | Readonly<{ status: 'invalid-group-id'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-group'; groupId: string }>;
