import { screenToLogical } from "@/core/camera/domain";
import type { Camera, ViewportSize } from "@/core/camera/types";
import { getCell, getProjectedCellCorners } from "@/core/geometry/domain";
import type {
  Cell,
  ScreenPoint,
  ProjectedRectangleCorners,
} from "@/core/geometry/types";
import type {
  IsometricResourceGraphic,
  FlatIconGraphic,
} from "@/ui/resources/types";
import { invalidGraphicFields } from "@/ui/resources/utils";
import { PAN_THRESHOLD } from "./constants";
import { isInsideViewport } from "./movement";
import type {
  ClientPosition,
  InsertionDrawing,
  InsertionPreview,
  PreparedPlacement,
} from "./types";
import { compareCellDepth, prepareGraphicAtCell } from "./utils";

export function getInsertionCell(
  point: ScreenPoint,
  camera: Camera,
  size: ViewportSize,
): Cell | null {
  if (!isInsideViewport(point, size)) return null;
  const cell = getCell(screenToLogical(point, camera, size));
  return Number.isSafeInteger(cell.x) && Number.isSafeInteger(cell.y)
    ? cell
    : null;
}

export function prepareInsertionPreview(
  resourceId: string,
  definition: IsometricResourceGraphic | FlatIconGraphic | undefined,
  cell: Cell | null,
  previous: InsertionPreview | null = null,
): InsertionPreview {
  if (
    previous?.resourceId === resourceId &&
    previous.definition === definition &&
    previous.cell?.x === cell?.x &&
    previous.cell?.y === cell?.y
  )
    return previous;
  const source = { resourceId, definition, cell };
  if (!definition)
    return {
      ...source,
      status: "invalid",
      message: "El recurso no tiene representación gráfica.",
    };
  const fields = invalidGraphicFields(definition);
  if (fields.length)
    return {
      ...source,
      status: "invalid",
      message: `Definición gráfica inválida: ${fields.join(", ")}.`,
    };
  if (!cell || !Number.isSafeInteger(cell.x) || !Number.isSafeInteger(cell.y))
    return {
      ...source,
      status: "invalid",
      message: "La celda de destino no es válida.",
    };
  let cellCorners: ProjectedRectangleCorners;
  try {
    cellCorners = getProjectedCellCorners(cell);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { ...source, status: "invalid", message: error.message };
  }
  const result = prepareGraphicAtCell(definition, cell);
  return result.status === "ready"
    ? { ...source, cell, cellCorners, status: "ready", graphic: result.graphic }
    : { ...source, status: "invalid", message: result.message };
}

export function interleaveInsertionPreview(
  placements: readonly PreparedPlacement[],
  preview: InsertionPreview | null,
): readonly (PreparedPlacement | InsertionDrawing)[] {
  if (preview?.status !== "ready") return placements;
  const index = placements.findIndex(
    (entry) => compareCellDepth(entry.placement.cell, preview.cell) > 0,
  );
  const insertionIndex = index < 0 ? placements.length : index;
  return [
    ...placements.slice(0, insertionIndex),
    { kind: "insertion", preview },
    ...placements.slice(insertionIndex),
  ];
}

export function advanceResourceDrag(
  start: ClientPosition,
  point: ClientPosition,
  wasDragging: boolean,
): boolean {
  return (
    wasDragging ||
    Math.hypot(point.clientX - start.clientX, point.clientY - start.clientY) >=
      PAN_THRESHOLD
  );
}

/** A consumed attempt cannot yield another intent. The coordinator consumes its
 * capture/gesture before notifying App, just as this pure result consumes attempt.
 */
export function finishInsertionAttempt(
  attempt: Readonly<{ resourceId: string }> | null,
  preview: InsertionPreview | null,
  eligible: boolean,
) {
  const intent =
    attempt &&
    eligible &&
    preview?.status === "ready" &&
    preview.resourceId === attempt.resourceId
      ? {
          resourceId: attempt.resourceId,
          cell: { x: preview.cell.x, y: preview.cell.y },
        }
      : null;
  return { attempt: null, intent };
}

export type ResourceClickToken = Readonly<{
  resourceId: string;
  pointerId: number;
  allow: boolean;
}>;

/** Only the click belonging to the consumed pointer gesture is suppressed.
 * Keyboard/assistive clicks are not blocked by a leftover pointer token.
 */
export function consumeResourceClick(
  token: ResourceClickToken | null,
  resourceId: string,
  event: Readonly<{ pointerId: number | null; detail: number }>,
) {
  const samePointer =
    token?.resourceId === resourceId &&
    (event.pointerId === token.pointerId ||
      (event.pointerId === null && event.detail > 0));
  return { allow: samePointer ? token.allow : true, token: null };
}
