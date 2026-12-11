import { PROJECTION_X, PROJECTION_Y } from "./constants.ts";
import type { Cell, LogicalPoint, ProjectedPoint } from "./types.ts";

export function logicalToProjected(point: LogicalPoint): ProjectedPoint {
  return {
    space: "projected",
    x: PROJECTION_X * (point.x - point.y),
    y: PROJECTION_Y * (point.x + point.y),
  };
}

export function projectedToLogical(point: ProjectedPoint): LogicalPoint {
  return {
    space: "logical",
    x: (point.x / PROJECTION_X + point.y / PROJECTION_Y) / 2,
    y: (point.y / PROJECTION_Y - point.x / PROJECTION_X) / 2,
  };
}

export function getCell(point: LogicalPoint): Cell {
  return {
    x: Math.floor(point.x),
    y: Math.floor(point.y),
  };
}

export function getCellCorners(cell: Cell, inset = 0): LogicalPoint[] {
  return [
    {
      space: "logical",
      x: cell.x + inset,
      y: cell.y + inset,
    },
    {
      space: "logical",
      x: cell.x + 1 - inset,
      y: cell.y + inset,
    },
    {
      space: "logical",
      x: cell.x + 1 - inset,
      y: cell.y + 1 - inset,
    },
    {
      space: "logical",
      x: cell.x + inset,
      y: cell.y + 1 - inset,
    },
  ];
}

export function getProjectedCellCorners(
  cell: Cell,
  inset = 0,
): ProjectedPoint[] {
  return getCellCorners(cell, inset).map(logicalToProjected);
}
