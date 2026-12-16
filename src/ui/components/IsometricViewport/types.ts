import type {
  DiagramDocument,
  DiagramIssue,
  ElementPlacement,
  ModelElement,
  VisualSurface,
} from "@/core/diagram/types";
import type { ProjectedPoint } from "@/core/geometry/types.ts";
import type {
  FlatIconGraphic,
  GraphicCatalog,
  IsometricResourceGraphic,
} from "@/ui/resources/types";

export type IsometricViewportProps = Readonly<{
  document: DiagramDocument;
  activeViewId: string;
  graphicCatalog: GraphicCatalog;
  selectedPlacementId: string | null;
  onSelectionChange: (placementId: string | null) => void;
}>;

export type IsometricResourceLayout = Readonly<{
  scale: number;
  x: number;
  y: number;
  width: number;
  height: number;
  labelPosition: ProjectedPoint;
  label: string;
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
  labelPosition: ProjectedPoint;
  label: string;
}>;

export type PreparedPlacement = Readonly<{
  placement: ElementPlacement;
  element: ModelElement;
}> &
  (
    | Readonly<{
        kind: "isometric";
        graphic: IsometricResourceGraphic;
        layout: IsometricResourceLayout;
        hitBounds: ProjectedHitBounds;
      }>
    | Readonly<{
        kind: "flat-icon";
        graphic: FlatIconGraphic;
        layout: FixedSupportLayout;
      }>
  );

export type PreparedSurface = Readonly<{
  surface: VisualSurface;
  points: string;
}>;

export type ViewportGraphicIssue = Readonly<{
  code:
    | "MISSING_GRAPHIC"
    | "INVALID_GRAPHIC"
    | "NON_FINITE_LAYOUT"
    | "INVALID_HIT_BOUNDS";
  path: string;
  placementId: string;
  resourceId: string;
  message: string;
}>;

export type ViewportGeometryIssue = Readonly<{
  code: "GEOMETRY_ERROR";
  path: string;
  targetId: string;
  message: string;
}>;

export type ViewportPreparation =
  | Readonly<{
      status: "ready";
      placements: readonly PreparedPlacement[];
      surfaces: readonly PreparedSurface[];
    }>
  | Readonly<{ status: "invalid-document"; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: "missing-view"; viewId: string }>
  | Readonly<{
      status: "unavailable-graphics" | "invalid-graphics";
      issues: readonly ViewportGraphicIssue[];
    }>
  | Readonly<{
      status: "geometry-error";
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
  clickCancelled: boolean;
}>;
