import type { RefObject, PointerEvent } from 'react';
import type {
  DiagramDocument,
  DiagramIssue,
  ElementPlacement,
  ModelElement,
  VisualSurface,
} from '@/core/diagram/types';
import type {
  Cell,
  LogicalRectangle,
  ProjectedPoint,
  ProjectedRectangleCorners,
  ScreenPoint,
} from '@/core/geometry/types.ts';
import type {
  Camera,
  CameraTransform,
  ViewportSize,
} from '@/core/camera/types';
import type {
  FlatIconGraphic,
  IsometricResourceGraphic,
} from '@/ui/resources/types';

type ViewportNavigation = Readonly<{
  containerRef: RefObject<HTMLDivElement | null>;
  camera: Camera;
  size: ViewportSize;
  hoveredCell: Cell | null;
  cameraTransform: CameraTransform;
  highlightCorners: readonly ProjectedPoint[] | null;
}>;

export type EditorSelection =
  | Readonly<{ kind: 'placement'; placementId: string }>
  | Readonly<{ kind: 'surface'; surfaceId: string }>
  | null;

export type IsometricViewportProps = Readonly<{
  preparation: ViewportPreparation;
  navigation: ViewportNavigation;
  placements: readonly PreparedPlacement[];
  surfaces: readonly PreparedSurface[];
  surfaceHandles: readonly SurfaceHandle[];
  surfaceEditMode: 'move' | 'resize' | null;
  selectedPlacement: PreparedPlacement | null;
  selectedSurface: PreparedSurface | null;
  selectedCellCorners: readonly ProjectedPoint[] | null;
  isPanning: boolean;
  isMoving: boolean;
  invalidDestination: boolean;
  surfaceCreationActive: boolean;
  surfacePreview: SurfacePreview | null;
  insertionActive: boolean;
  insertionPreview: InsertionPreview | null;
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerEnter: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerLeave: () => void;
}>;

export type IsometricResourceLayout = Readonly<{
  scale: number;
  x: number;
  y: number;
  width: number;
  height: number;
}>;

export type ProjectedHitBounds = Readonly<{
  x: number;
  y: number;
  width: number;
  height: number;
}>;

export type SelectionScope = Readonly<{
  documentId: string;
  viewId: string;
}>;

export type FixedSupportFaceCorners = readonly [
  ProjectedPoint,
  ProjectedPoint,
  ProjectedPoint,
  ProjectedPoint,
];

export type FixedSupportLayout = Readonly<{
  topFace: FixedSupportFaceCorners;
  positiveYFace: FixedSupportFaceCorners;
  positiveXFace: FixedSupportFaceCorners;
  iconTransform: string;
}>;

export type PreparedGraphic =
  | Readonly<{
      kind: 'isometric';
      graphic: IsometricResourceGraphic;
      layout: IsometricResourceLayout;
      hitBounds: ProjectedHitBounds;
    }>
  | Readonly<{
      kind: 'flat-icon';
      graphic: FlatIconGraphic;
      layout: FixedSupportLayout;
    }>;

export type PreparedPlacement = Readonly<{
  placement: ElementPlacement;
  element: ModelElement;
}> &
  PreparedGraphic;

export type PreparedSurface = Readonly<{
  surface: VisualSurface;
  groupName: string | null;
  points: string;
  corners: ProjectedRectangleCorners;
}>;

export type ViewportGraphicIssue = Readonly<{
  code:
    | 'MISSING_GRAPHIC'
    | 'INVALID_GRAPHIC'
    | 'NON_FINITE_LAYOUT'
    | 'INVALID_HIT_BOUNDS';
  path: string;
  placementId: string;
  resourceId: string;
  message: string;
}>;

type ViewportGeometryIssue = Readonly<{
  code: 'GEOMETRY_ERROR';
  path: string;
  targetId: string;
  message: string;
}>;

export type ViewportPreparation =
  | Readonly<{
      status: 'ready';
      placements: readonly PreparedPlacement[];
      surfaces: readonly PreparedSurface[];
    }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-view'; viewId: string }>
  | Readonly<{
      status: 'unavailable-graphics' | 'invalid-graphics';
      issues: readonly ViewportGraphicIssue[];
    }>
  | Readonly<{
      status: 'geometry-error';
      issues: readonly ViewportGeometryIssue[];
    }>;

export type ClientPosition = Readonly<{
  clientX: number;
  clientY: number;
}>;

export type PanGesture = Readonly<{
  pointerId: number;
  start: ClientPosition;
  previous: ClientPosition;
  isPanning: boolean;
}>;

export type ResourceClickToken = Readonly<{
  resourceId: string;
  pointerId: number;
  allow: boolean;
}>;

export type PlacementPreparation =
  | Readonly<{ status: 'ready'; entry: PreparedPlacement }>
  | Readonly<{
      status: 'invalid-graphics';
      issues: readonly ViewportGraphicIssue[];
    }>
  | Readonly<{
      status: 'geometry-error';
      issues: readonly ViewportGeometryIssue[];
    }>;

export type MovementPreview = Readonly<{
  source: readonly PreparedPlacement[];
  target: PreparedPlacement;
  cell: Cell | null;
  valid: boolean;
  placements: readonly PreparedPlacement[];
}>;

type GestureOrigin = Readonly<{
  pointerId: number;
  start: ClientPosition;
  previous: ClientPosition;
  startPoint: ScreenPoint;
  camera: Camera;
  size: ViewportSize;
  document: DiagramDocument;
  activeViewId: string;
  preparation: ViewportPreparation;
}>;

export type ViewportGesture = GestureOrigin &
  (
    | Readonly<{
        kind: 'pending';
        target: PreparedPlacement | PreparedSurface | null;
      }>
    | Readonly<{ kind: 'pan'; target: null }>
    | Readonly<{
        kind: 'move';
        target: PreparedPlacement;
        preview: MovementPreview | null;
      }>
  );

export type GraphicAtCellResult =
  | Readonly<{ status: 'ready'; graphic: PreparedGraphic }>
  | Readonly<{
      status: 'invalid-graphics';
      code: 'NON_FINITE_LAYOUT' | 'INVALID_HIT_BOUNDS';
      message: string;
    }>
  | Readonly<{ status: 'geometry-error'; message: string }>;

type InsertionPreviewSource = Readonly<{
  resourceId: string;
  definition: IsometricResourceGraphic | FlatIconGraphic | undefined;
  cell: Cell | null;
}>;
export type InsertionPreview = InsertionPreviewSource &
  (
    | Readonly<{
        status: 'ready';
        cell: Cell;
        cellCorners: ProjectedRectangleCorners;
        graphic: PreparedGraphic;
      }>
    | Readonly<{ status: 'invalid'; message: string }>
  );
export type InsertionDrawing = Readonly<{
  kind: 'insertion';
  preview: Extract<InsertionPreview, { status: 'ready' }>;
}>;

export type EditorTool =
  | Readonly<{ kind: 'resource'; resourceId: string }>
  | Readonly<{ kind: 'surface' }>
  | null;

export type SurfacePreview = Readonly<{
  start: Cell | null;
  end: Cell | null;
}> &
  (
    | Readonly<{ status: 'ready'; rectangle: LogicalRectangle; points: string }>
    | Readonly<{ status: 'invalid' }>
  );

export type SurfaceDrawingGesture = Readonly<{
  kind: 'surface-pending' | 'surface-drag';
  pointerId: number;
  start: ClientPosition;
  startCell: Cell | null;
  camera: Camera;
  size: ViewportSize;
  preview: SurfacePreview | null;
}>;

export type SurfaceCorner = 0 | 1 | 2 | 3;

export type SurfaceHandle = Readonly<{
  corner: SurfaceCorner;
  point: ScreenPoint;
}>;

export type SurfaceEditPreview = Readonly<{
  source: readonly PreparedSurface[];
  target: PreparedSurface;
  rectangle: LogicalRectangle | null;
  valid: boolean;
  surfaces: readonly PreparedSurface[];
}>;

type SurfaceEditOrigin = Readonly<{
  pointerId: number;
  start: ClientPosition;
  startPoint: ScreenPoint;
  camera: Camera;
  size: ViewportSize;
  target: PreparedSurface;
  preview: SurfaceEditPreview | null;
}>;

export type SurfaceEditGesture = SurfaceEditOrigin &
  (
    | Readonly<{ kind: 'surface-move-pending' | 'surface-move' }>
    | Readonly<{
        kind: 'surface-resize-pending' | 'surface-resize';
        corner: SurfaceCorner;
      }>
  );

export type SurfaceEditTarget =
  | Readonly<{ kind: 'move'; surface: PreparedSurface }>
  | Readonly<{
      kind: 'resize';
      surface: PreparedSurface;
      corner: SurfaceCorner;
    }>;

export type SurfaceEditCursor = 'move' | 'ns-resize' | 'ew-resize' | null;
