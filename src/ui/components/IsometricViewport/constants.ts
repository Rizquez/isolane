import type { Cell, LogicalRectangle } from "@/core/geometry/types.ts";

export const TEST_SURFACE: LogicalRectangle = {
  position: { space: "logical", x: -1, y: -1 },
  width: 4,
  depth: 3,
};
export const TEST_CELLS: readonly Cell[] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 2, y: 1 },
];
export const TEST_ELEMENT_INSET = 0.15;
export const ZOOM_SENSITIVITY = 0.0015;
export const WHEEL_LINE_STEP = 16;

export const WHEEL_DELTA_LINE = 1;
export const WHEEL_DELTA_PAGE = 2;
