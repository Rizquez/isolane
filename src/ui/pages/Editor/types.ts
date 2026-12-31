import type { ViewportSize } from '@/core/camera/types';
import type {
  CreateElementPlacementResult,
  RemovePlacementResult,
} from '@/core/diagram/placements';
import type {
  CreateFunctionalGroupResult,
  RemoveFunctionalGroupResult,
  RenameFunctionalGroupResult,
} from '@/core/diagram/groups';
import type {
  CreateSurfaceResult,
  RemoveSurfaceResult,
  SetSurfaceGroupResult,
  UpdateSurfaceRectangleResult,
} from '@/core/diagram/surfaces';
import type { DiagramDocument } from '@/core/diagram/types';
import type { SetElementGroupResult } from '@/core/diagram/membership';
import type { GraphicCatalog } from '@/ui/pages/Editor/assets/types';
import type {
  ClientPosition,
  EditorSelection,
  EditorTool,
  SurfaceDrawingGesture,
  SurfaceEditGesture,
  ViewportGesture,
  ViewportPreparation,
} from '@/ui/pages/Editor/scene/types';

type EditorOperationIssue =
  | Readonly<{
      code: 'GROUP_OPERATION_REJECTED';
      result: Exclude<
        | CreateFunctionalGroupResult
        | RenameFunctionalGroupResult
        | RemoveFunctionalGroupResult
        | SetSurfaceGroupResult
        | SetElementGroupResult,
        { status: 'created' | 'renamed' | 'removed' | 'updated' | 'unchanged' }
      >;
    }>
  | Readonly<{
      code: 'SURFACE_UPDATE_REJECTED';
      result: Exclude<
        UpdateSurfaceRectangleResult,
        { status: 'updated' | 'unchanged' }
      >;
    }>
  | Readonly<{
      code: 'STALE_DOCUMENT' | 'INVALID_CONTEXT' | 'IDENTIFIERS_UNAVAILABLE';
      message: string;
    }>
  | Readonly<{
      code: 'CREATION_REJECTED';
      result: Exclude<CreateElementPlacementResult, { status: 'created' }>;
    }>
  | Readonly<{
      code: 'REMOVAL_REJECTED';
      result: Exclude<
        RemovePlacementResult | RemoveSurfaceResult,
        { status: 'removed' }
      >;
    }>
  | Readonly<{
      code: 'SURFACE_CREATION_REJECTED';
      result: Exclude<CreateSurfaceResult, { status: 'created' }>;
    }>;

export type RemoveSelectionRequest = Readonly<{
  viewId: string;
  selection: NonNullable<EditorSelection>;
}>;

export type EditorState = Readonly<{
  document: DiagramDocument;
  selection: EditorSelection;
  tool: EditorTool;
  operationIssue: EditorOperationIssue | null;
}>;

/** Immutable editor interaction context, not a document revision. */
export type EditorContext = Readonly<{
  document: DiagramDocument;
  viewId: string;
  tool: EditorTool;
  selection: EditorSelection;
  catalog: GraphicCatalog;
  preparation: ViewportPreparation;
}>;

export type InsertionContext = EditorContext &
  Readonly<{
    resourceId: string;
    source: 'click' | 'drag';
  }>;

export type EditorGesture =
  | Readonly<{
      kind: 'surface-edit';
      edit: SurfaceEditGesture;
      context: EditorContext;
    }>
  | Readonly<{
      kind: 'surface';
      drawing: SurfaceDrawingGesture;
      context: EditorContext;
    }>
  | Readonly<{
      kind: 'scene';
      scene: ViewportGesture;
      insertion: InsertionContext | null;
    }>
  | Readonly<{
      kind: 'panel-pending' | 'panel-drag';
      pointerId: number;
      start: ClientPosition;
      context: InsertionContext;
      size: ViewportSize;
    }>;

export type EditorCancelReason =
  | 'pointer'
  | 'outside'
  | 'escape'
  | 'blur'
  | 'wheel'
  | 'resize'
  | 'context'
  | 'mode';
