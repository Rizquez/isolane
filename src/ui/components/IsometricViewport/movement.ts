import { screenToProjected } from "@/core/camera/domain";
import type { Camera, ViewportSize } from "@/core/camera/types";
import { movePlacement } from "@/core/diagram/domain";
import type {
  DiagramDocument,
  MovePlacementRequest,
} from "@/core/diagram/types";
import {
  getProjectedCellCorners,
  projectedToLogical,
} from "@/core/geometry/domain";
import type { Cell, ScreenPoint } from "@/core/geometry/types";
import { advancePanGesture, getGestureClickPoint } from "./selection";
import type {
  ClientPosition,
  MovementPreview,
  PreparedPlacement,
  ViewportGesture,
  ViewportPreparation,
} from "./types";
import { comparePlacementDepth, preparePlacementGraphic } from "./utils";

/** Pure state updater used by App; stale snapshots never overwrite newer data. */
export function applyPlacementMove(
  current: DiagramDocument,
  expectedDocument: DiagramDocument,
  request: MovePlacementRequest,
): DiagramDocument {
  if (current !== expectedDocument) return current;
  const result = movePlacement(current, request);
  return result.status === "moved" ? result.document : current;
}

export function isInsideViewport(
  point: ScreenPoint,
  size: ViewportSize,
): boolean {
  return (
    [point.x, point.y].every(Number.isFinite) &&
    point.x >= 0 &&
    point.y >= 0 &&
    point.x < size.width &&
    point.y < size.height
  );
}

export function isGestureContextCurrent(
  gesture: ViewportGesture,
  document: DiagramDocument,
  activeViewId: string,
  preparation: ViewportPreparation,
  size: ViewportSize,
): boolean {
  return (
    gesture.document === document &&
    gesture.activeViewId === activeViewId &&
    gesture.preparation === preparation &&
    gesture.size.width === size.width &&
    gesture.size.height === size.height
  );
}

/** Quantize displacement, never the cell below the image's upper pixels.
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

export function advanceViewportGesture(
  gesture: ViewportGesture,
  position: ClientPosition,
): Readonly<{ gesture: ViewportGesture; deltaX: number; deltaY: number }> {
  if (gesture.kind === "move")
    return {
      gesture: { ...gesture, previous: position },
      deltaX: 0,
      deltaY: 0,
    };
  // Keep the existing, tested accumulated-pan calculation and 4 CSS px threshold.
  const step = advancePanGesture(
    {
      pointerId: gesture.pointerId,
      start: gesture.start,
      previous: gesture.previous,
      isPanning: gesture.kind === "pan",
      clickCancelled: false,
    },
    position,
  );
  if (!step.gesture.isPanning)
    return {
      gesture: { ...gesture, previous: position },
      deltaX: 0,
      deltaY: 0,
    };
  if (gesture.kind === "pending" && gesture.target)
    return {
      gesture: {
        ...gesture,
        kind: "move",
        previous: position,
        target: gesture.target,
        preview: null,
      },
      deltaX: 0,
      deltaY: 0,
    };
  return {
    gesture: { ...gesture, kind: "pan", target: null, previous: position },
    deltaX: step.deltaX,
    deltaY: step.deltaY,
  };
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
  // The moving selection indicator must also remain representable.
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

/** Consumed by the hook before releasing capture or calling the parent.
 * Passing the consumed (null) gesture cannot produce another request.
 */
export function finishViewportGesture(
  gesture: ViewportGesture | null,
  point: ScreenPoint,
): Readonly<{
  gesture: null;
  selectionId: string | null | undefined;
  request: MovePlacementRequest | null;
}> {
  if (!gesture || !isInsideViewport(point, gesture.size))
    return { gesture: null, selectionId: undefined, request: null };
  if (gesture.kind === "pending") {
    const click = getGestureClickPoint(
      {
        pointerId: gesture.pointerId,
        start: gesture.start,
        previous: gesture.previous,
        isPanning: false,
        clickCancelled: false,
      },
      point,
      gesture.size,
    );
    return {
      gesture: null,
      selectionId: click ? (gesture.target?.placement.id ?? null) : undefined,
      request: null,
    };
  }
  const preview = gesture.kind === "move" ? gesture.preview : null;
  const cell = preview?.valid ? preview.cell : null;
  const request =
    gesture.kind === "move" &&
    cell &&
    (cell.x !== gesture.target.placement.cell.x ||
      cell.y !== gesture.target.placement.cell.y)
      ? {
          viewId: gesture.activeViewId,
          placementId: gesture.target.placement.id,
          cell: { x: cell.x, y: cell.y },
        }
      : null;
  return { gesture: null, selectionId: undefined, request };
}
