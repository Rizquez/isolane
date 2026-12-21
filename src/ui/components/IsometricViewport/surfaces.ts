import type {
  Cell,
  LogicalRectangle,
  ProjectedRectangleCorners,
  ScreenPoint,
} from '@/core/geometry/types';
import type {
  SurfaceDrawingGesture,
  SurfacePreview,
  ClientPosition,
} from './types';
import { getInsertionCell } from './insertion';
import { prepareSurfaceRectangle } from './preparation';
import { advanceSurfaceGesture } from './gestures';

function isSafeCell(cell: Cell | null): cell is Cell {
  return (
    cell !== null &&
    Number.isSafeInteger(cell.x) &&
    Number.isSafeInteger(cell.y)
  );
}

/** Inclusive whole-cell drawing; this restriction belongs to the tool, not Geometry. */
export function getSurfaceRectangle(
  start: Cell | null,
  end: Cell | null,
): LogicalRectangle | null {
  if (!isSafeCell(start) || !isSafeCell(end)) return null;
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x) + 1;
  const depth = Math.abs(end.y - start.y) + 1;
  if (
    ![width, depth, x + width, y + depth].every(Number.isSafeInteger) ||
    width < 1 ||
    depth < 1
  )
    return null;
  return { position: { space: 'logical', x, y }, width, depth };
}

function sameCell(first: Cell | null, second: Cell | null): boolean {
  return (
    first === second ||
    (first !== null &&
      second !== null &&
      first.x === second.x &&
      first.y === second.y)
  );
}

function hasProjectedArea(corners: ProjectedRectangleCorners): boolean {
  // Rounding at extreme coordinates can collapse any one of the four corners.
  for (let index = 0; index < corners.length; index += 1) {
    const origin = corners[index];
    const first = corners[(index + 1) % corners.length];
    const second = corners[(index + 2) % corners.length];
    const area =
      (first.x - origin.x) * (second.y - first.y) -
      (first.y - origin.y) * (second.x - first.x);
    if (!Number.isFinite(area) || area <= 0) return false;
  }
  return true;
}

export function prepareSurfacePreview(
  start: Cell | null,
  end: Cell | null,
  previous: SurfacePreview | null = null,
): SurfacePreview {
  if (
    previous &&
    sameCell(previous.start, start) &&
    sameCell(previous.end, end)
  )
    return previous;
  const invalid: SurfacePreview = { start, end, status: 'invalid' };
  const rectangle = getSurfaceRectangle(start, end);
  if (!rectangle) return invalid;
  const result = prepareSurfaceRectangle({ rectangle });
  if (result.status !== 'ready' || !hasProjectedArea(result.corners))
    return invalid;
  return { start, end, status: 'ready', rectangle, points: result.points };
}

export function advanceSurfaceDrawing(
  gesture: SurfaceDrawingGesture,
  position: ClientPosition,
  point: ScreenPoint,
): SurfaceDrawingGesture {
  const next = advanceSurfaceGesture(gesture, position);
  if (next.kind === 'surface-pending') return next;
  return {
    ...next,
    preview: prepareSurfacePreview(
      next.startCell,
      getInsertionCell(point, next.camera, next.size),
      next.preview,
    ),
  };
}
