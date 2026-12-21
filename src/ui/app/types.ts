import type {
  DiagramDocument,
  CreateElementPlacementResult,
  RemovePlacementResult,
  CreateSurfaceResult,
  RemoveSurfaceResult,
} from '@/core/diagram/types';
import type { GraphicCatalog } from '@/ui/resources/types';
import type { ViewportSize } from '@/core/camera/types';
import type {
  ClientPosition,
  EditorSelection,
  EditorTool,
  SurfaceDrawingGesture,
  ViewportGesture,
  ViewportPreparation,
} from '@/ui/components/IsometricViewport/types';

type AppOperationIssue =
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

export type AppState = Readonly<{
  document: DiagramDocument;
  selection: EditorSelection;
  tool: EditorTool;
  operationIssue: AppOperationIssue | null;
}>;

/** Immutable context of a creation gesture, not a document revision. */
export type CreationContext = Readonly<{
  document: DiagramDocument;
  viewId: string;
  tool: EditorTool;
  selection: EditorSelection;
  catalog: GraphicCatalog;
  preparation: ViewportPreparation;
}>;

export type InsertionContext = CreationContext &
  Readonly<{
    resourceId: string;
    source: 'click' | 'drag';
  }>;

export type EditorGesture =
  | Readonly<{
      kind: 'surface';
      drawing: SurfaceDrawingGesture;
      context: CreationContext;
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
