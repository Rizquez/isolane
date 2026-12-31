import { projectedToScreen } from '@/core/camera/domain';
import type { Camera, ViewportSize } from '@/core/camera/types';
import type {
  Cell,
  LogicalRectangle,
  ProjectedRectangleCorners,
  ScreenPoint,
} from '@/core/geometry/types';
import { SURFACE_HANDLE_HIT_SIZE } from './constants';
import {
  advanceSurfaceEditGesture,
  advanceSurfaceGesture,
} from '@/ui/pages/Editor/interaction/gestures';
import { getInsertionCell } from './insertion';
import { getMoveDestination } from './movement';
import { isInsideViewport } from './navigation';
import { prepareSurfaceRectangle } from './preparation';
import { hitTestTargetAtScreenPoint } from './selection';
import type {
  ClientPosition,
  PreparedSurface,
  SurfaceCorner,
  SurfaceDrawingGesture,
  SurfaceEditCursor,
  SurfaceEditGesture,
  SurfaceEditPreview,
  SurfaceEditTarget,
  SurfaceHandle,
  SurfacePreview,
  ViewportPreparation,
} from './types';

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
  const rectangle: LogicalRectangle = {
    position: { space: 'logical', x, y },
    width,
    depth,
  };
  return isWholeCellRectangle(rectangle) ? rectangle : null;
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
  const result = prepareEditableRectangle(rectangle);
  if (!result) return invalid;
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

function isWholeCellRectangle(rectangle: LogicalRectangle): boolean {
  const { position, width, depth } = rectangle;
  return (
    [
      position.x,
      position.y,
      width,
      depth,
      position.x + width,
      position.y + depth,
    ].every(Number.isSafeInteger) &&
    width >= 1 &&
    depth >= 1
  );
}

function prepareEditableRectangle(rectangle: LogicalRectangle) {
  if (!isWholeCellRectangle(rectangle)) return null;
  const result = prepareSurfaceRectangle({ rectangle });
  return result.status === 'ready' && hasProjectedArea(result.corners)
    ? result
    : null;
}

function sameRectangle(
  first: LogicalRectangle | null,
  second: LogicalRectangle | null,
): boolean {
  return (
    first === second ||
    (first !== null &&
      second !== null &&
      first.position.x === second.position.x &&
      first.position.y === second.position.y &&
      first.width === second.width &&
      first.depth === second.depth)
  );
}

/** Shared screen-space centers for drawing and hit testing; reverse order breaks ties. */
export function getSurfaceHandles(
  target: PreparedSurface | null,
  camera: Camera,
  size: ViewportSize,
): readonly SurfaceHandle[] {
  if (!target) return [];
  if (
    !isWholeCellRectangle(target.surface.rectangle) ||
    !hasProjectedArea(target.corners)
  )
    return [];
  const corners: readonly SurfaceCorner[] = [0, 1, 2, 3];
  const handles = corners.map((corner) => ({
    corner,
    point: projectedToScreen(target.corners[corner], camera, size),
  }));
  return handles.every(
    (handle) =>
      Number.isFinite(handle.point.x) && Number.isFinite(handle.point.y),
  )
    ? handles
    : [];
}

export function hitTestSurfaceHandle(
  point: ScreenPoint,
  handles: readonly SurfaceHandle[],
): SurfaceCorner | null {
  for (let index = handles.length - 1; index >= 0; index -= 1) {
    const handle = handles[index];
    if (
      Math.abs(point.x - handle.point.x) <= SURFACE_HANDLE_HIT_SIZE / 2 &&
      Math.abs(point.y - handle.point.y) <= SURFACE_HANDLE_HIT_SIZE / 2
    )
      return handle.corner;
  }
  return null;
}

export function getSurfaceEditTarget(
  point: ScreenPoint,
  handles: readonly SurfaceHandle[],
  selected: PreparedSurface | null,
  preparation: ViewportPreparation,
  camera: Camera,
  size: ViewportSize,
): SurfaceEditTarget | null {
  if (
    !selected ||
    handles.length !== 4 ||
    preparation.status !== 'ready' ||
    !isInsideViewport(point, size)
  )
    return null;
  const corner = hitTestSurfaceHandle(point, handles);
  if (corner !== null) return { kind: 'resize', surface: selected, corner };
  const target = hitTestTargetAtScreenPoint(point, camera, size, preparation);
  return target &&
    'surface' in target &&
    target.surface.id === selected.surface.id
    ? { kind: 'move', surface: selected }
    : null;
}

export function getSurfaceEditDestination(
  gesture: SurfaceEditGesture,
  point: ScreenPoint,
): LogicalRectangle | null {
  const original = gesture.target.surface.rectangle;
  if (!('corner' in gesture)) {
    const position = getMoveDestination(
      original.position,
      gesture.startPoint,
      point,
      gesture.camera,
      gesture.size,
    );
    return position
      ? { ...original, position: { space: 'logical', ...position } }
      : null;
  }
  const delta = getMoveDestination(
    { x: 0, y: 0 },
    gesture.startPoint,
    point,
    gesture.camera,
    gesture.size,
  );
  if (!delta) return null;
  let minX = original.position.x;
  let minY = original.position.y;
  let maxX = minX + original.width;
  let maxY = minY + original.depth;
  if (gesture.corner === 0 || gesture.corner === 3)
    minX = Math.min(minX + delta.x, maxX - 1);
  else maxX = Math.max(maxX + delta.x, minX + 1);
  if (gesture.corner === 0 || gesture.corner === 1)
    minY = Math.min(minY + delta.y, maxY - 1);
  else maxY = Math.max(maxY + delta.y, minY + 1);
  return {
    position: { space: 'logical', x: minX, y: minY },
    width: maxX - minX,
    depth: maxY - minY,
  };
}

export function prepareSurfaceEditPreview(
  source: readonly PreparedSurface[],
  target: PreparedSurface,
  rectangle: LogicalRectangle | null,
  previous: SurfaceEditPreview | null = null,
): SurfaceEditPreview {
  if (
    previous?.source === source &&
    previous.target === target &&
    sameRectangle(previous.rectangle, rectangle)
  )
    return previous;
  const invalid: SurfaceEditPreview = {
    source,
    target,
    rectangle,
    valid: false,
    surfaces: source,
  };
  if (!rectangle || !source.includes(target)) return invalid;
  const geometry = prepareEditableRectangle(rectangle);
  if (!geometry) return invalid;
  if (sameRectangle(target.surface.rectangle, rectangle))
    return { ...invalid, valid: true };
  const entry: PreparedSurface = {
    groupName: target.groupName,
    surface: { ...target.surface, rectangle },
    points: geometry.points,
    corners: geometry.corners,
  };
  return {
    ...invalid,
    valid: true,
    surfaces: source.map((surface) => (surface === target ? entry : surface)),
  };
}

export function advanceSurfaceEditing(
  gesture: SurfaceEditGesture,
  position: ClientPosition,
  point: ScreenPoint,
  source: readonly PreparedSurface[],
): SurfaceEditGesture {
  const next = advanceSurfaceEditGesture(gesture, position);
  if (
    next.kind === 'surface-move-pending' ||
    next.kind === 'surface-resize-pending'
  )
    return next;
  return {
    ...next,
    preview: prepareSurfaceEditPreview(
      source,
      next.target,
      getSurfaceEditDestination(next, point),
      next.preview,
    ),
  };
}

export function getSurfaceTargetCursor(
  target: SurfaceEditTarget | null,
): SurfaceEditCursor {
  if (!target) return null;
  if (target.kind === 'move') return 'move';
  return target.corner === 0 || target.corner === 2 ? 'ns-resize' : 'ew-resize';
}
