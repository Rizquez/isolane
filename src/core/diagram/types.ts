import type { Cell, LogicalRectangle } from "@/core/geometry/types";

export type GraphicResource = Readonly<{
  id: string;
  name: string;
}>;

export type ModelElement = Readonly<{
  id: string;
  name: string;
  resourceId: string;
}>;

export type ElementPlacement = Readonly<{
  id: string;
  elementId: string;
  cell: Cell;
}>;

export type VisualSurface = Readonly<{
  id: string;
  rectangle: LogicalRectangle;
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
  views: readonly DiagramView[];
}>;

export type DiagramIssue = Readonly<{
  code:
    | "INVALID_ID"
    | "DUPLICATE_ID"
    | "MISSING_REFERENCE"
    | "INVALID_CELL"
    | "INVALID_RECTANGLE";
  path: string;
}>;
