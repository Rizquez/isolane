import type { Cell, LogicalPoint } from "@/core/geometry/types.ts";

export const TEST_CELL: Cell = { x: 0, y: 0 };
export const TEST_ELEMENT_INSET = 0.15;
export const TEST_LABEL_POSITION: LogicalPoint = {
  space: "logical",
  x: TEST_CELL.x + 0.5,
  y: TEST_CELL.y + 0.5,
};
export const ZOOM_SENSITIVITY = 0.0015;
export const WHEEL_LINE_STEP = 16;

export const WHEEL_DELTA_LINE = 1;
export const WHEEL_DELTA_PAGE = 2;
