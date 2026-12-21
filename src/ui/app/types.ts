import type {
  DiagramDocument,
  CreateElementPlacementResult,
  RemovePlacementResult,
} from '@/core/diagram/types';
import type { GraphicCatalog } from '@/ui/resources/types';
import type { ViewportSize } from '@/core/camera/types';
import type {
  ClientPosition,
  EditorSelection,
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
      result: Exclude<RemovePlacementResult, { status: 'removed' }>;
    }>;

export type AppState = Readonly<{
  document: DiagramDocument;
  selection: EditorSelection;
  activeResourceId: string | null;
  operationIssue: AppOperationIssue | null;
}>;

/** An immutable snapshot of an accepted insertion, not a document revision. */
export type InsertionContext = Readonly<{
  document: DiagramDocument;
  viewId: string;
  resourceId: string;
  activeResourceId: string | null;
  source: 'click' | 'drag';
  selection: EditorSelection;
  catalog: GraphicCatalog;
  preparation: ViewportPreparation;
}>;

export type EditorGesture =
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
