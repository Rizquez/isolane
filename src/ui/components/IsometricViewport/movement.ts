import { screenToProjected } from "@/core/camera/domain";
import type { Camera, ViewportSize } from "@/core/camera/types";
import {
  getProjectedCellCorners,
  projectedToLogical,
} from "@/core/geometry/domain";
import type { Cell, ScreenPoint } from "@/core/geometry/types";
import type { MovementPreview, PreparedPlacement } from "./types";
import { comparePlacementDepth, preparePlacementGraphic } from "./graphics";

/** 
 * Quantize displacement, never the cell below the image's upper pixels.
 * Exact half-cell ties go toward the positive axis; no boundary epsilon.
 */
export function getMoveDestination(
  originalCell: Cell,
  start: ScreenPoint,
  point: ScreenPoint,
  camera: Camera,
  size: ViewportSize,
): Cell | null {
  const from = screenToProjected(start, camera, size);
  const to = screenToProjected(point, camera, size);
  const delta = projectedToLogical({
    space: "projected",
    x: to.x - from.x,
    y: to.y - from.y,
  });
  const cell = {
    x: originalCell.x + Math.floor(delta.x + 0.5),
    y: originalCell.y + Math.floor(delta.y + 0.5),
  };
  return Number.isSafeInteger(cell.x) && Number.isSafeInteger(cell.y)
    ? cell
    : null;
}

export function prepareMovementPreview(
  placements: readonly PreparedPlacement[],
  target: PreparedPlacement,
  cell: Cell | null,
  previous: MovementPreview | null = null,
): MovementPreview {
  if (
    previous?.source === placements &&
    previous.target === target &&
    previous.cell?.x === cell?.x &&
    previous.cell?.y === cell?.y
  )
    return previous;
  const invalid: MovementPreview = {
    source: placements,
    target,
    cell,
    valid: false,
    placements,
  };
  if (!cell || !Number.isSafeInteger(cell.x) || !Number.isSafeInteger(cell.y))
    return invalid;
  // The moving selection indicator must also remain representable
  try {
    getProjectedCellCorners(cell);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return invalid;
  }
  if (target.placement.cell.x === cell.x && target.placement.cell.y === cell.y)
    return { ...invalid, valid: true };
  const result = preparePlacementGraphic(
    { ...target.placement, cell: { x: cell.x, y: cell.y } },
    target.element,
    target.graphic,
    `placement[${JSON.stringify(target.placement.id)}]`,
  );
  if (result.status !== "ready") return invalid;
  return {
    ...invalid,
    valid: true,
    placements: placements
      .map((entry) => (entry === target ? result.entry : entry))
      .sort((a, b) => comparePlacementDepth(a.placement, b.placement)),
  };
}
