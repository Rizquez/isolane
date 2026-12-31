import type { DiagramDocument } from '@/core/diagram/types';
import type { MovePlacementRequest } from '@/core/diagram/placements';
import type { UpdateSurfaceRectangleRequest } from '@/core/diagram/surfaces';
import type { Cell, LogicalRectangle } from '@/core/geometry/types';
import type { GraphicCatalog } from '@/ui/pages/Editor/assets/types';
import type {
  EditorSelection,
  EditorTool,
  ViewportPreparation,
} from '@/ui/pages/Editor/scene/types';
import type {
  EditorContext,
  EditorState,
  InsertionContext,
  RemoveSelectionRequest,
} from '@/ui/pages/Editor/types';

export type EditorInteractionInputs = Readonly<{
  state: EditorState;
  activeViewId: string;
  graphicCatalog: GraphicCatalog;
  creationAvailable: boolean;
  onSelectionChange: (selection: EditorSelection) => void;
  onToolChange: (tool: NonNullable<EditorTool>) => void;
  onCancelTool: () => void;
  onContextChange: () => void;
  onMove: (
    request: MovePlacementRequest,
    expectedDocument: DiagramDocument,
  ) => void;
  onCreate: (
    cell: Cell,
    context: InsertionContext,
    preparation: ViewportPreparation,
  ) => void;
  onCreateSurface: (
    rectangle: LogicalRectangle,
    context: EditorContext,
    preparation: ViewportPreparation,
  ) => void;
  onSurfaceUpdate: (
    request: UpdateSurfaceRectangleRequest,
    context: EditorContext,
    preparation: ViewportPreparation,
  ) => void;
  onRemove: (
    request: RemoveSelectionRequest,
    expectedDocument: DiagramDocument,
  ) => void;
}>;
