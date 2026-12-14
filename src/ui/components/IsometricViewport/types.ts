import type { Cell, ProjectedPoint } from "@/core/geometry/types.ts";

export type TestIsometricResource = Readonly<{
  name: string;
  href: string;
  cell: Cell;
  originalWidth: number;
  originalHeight: number;
  approximateBaseWidth: number;
  approximateAnchor: Readonly<{ x: number; y: number }>;
}>;

export type FixedSupportFaceCorners = readonly [
  ProjectedPoint,
  ProjectedPoint,
  ProjectedPoint,
  ProjectedPoint,
];

export type ClientPosition = Readonly<{
  clientX: number;
  clientY: number;
}>;

export type PanGesture = Readonly<
  ClientPosition & {
    pointerId: number;
  }
>;
