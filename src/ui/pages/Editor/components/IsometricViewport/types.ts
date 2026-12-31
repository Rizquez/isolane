import type {
  Camera,
  CameraTransform,
  ViewportSize,
} from '@/core/camera/types';
import type { Cell, ProjectedPoint } from '@/core/geometry/types';
import type {
  InsertionPreview,
  PreparedPlacement,
  PreparedSurface,
  SurfaceHandle,
  SurfacePreview,
  ViewportPreparation,
} from '@/ui/pages/Editor/scene/types';
import type { PointerEvent, RefObject } from 'react';

type ViewportNavigation = Readonly<{
  containerRef: RefObject<HTMLDivElement | null>;
  camera: Camera;
  size: ViewportSize;
  hoveredCell: Cell | null;
  cameraTransform: CameraTransform;
  highlightCorners: readonly ProjectedPoint[] | null;
}>;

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
