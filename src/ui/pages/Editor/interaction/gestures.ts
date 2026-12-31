import type { ViewportSize } from '@/core/camera/types';
import type { DiagramDocument } from '@/core/diagram/types';
import type { MovePlacementRequest } from '@/core/diagram/placements';
import type { LogicalRectangle, ScreenPoint } from '@/core/geometry/types';
import { PAN_THRESHOLD } from '@/ui/pages/Editor/scene/constants';
import { isInsideViewport } from '@/ui/pages/Editor/scene/navigation';
import type {
  ClientPosition,
  EditorSelection,
  InsertionPreview,
  PanGesture,
  ResourceClickToken,
  SurfaceDrawingGesture,
  SurfaceEditGesture,
  ViewportGesture,
  ViewportPreparation,
} from '@/ui/pages/Editor/scene/types';

function hasReachedDragThreshold(deltaX: number, deltaY: number): boolean {
  return Math.hypot(deltaX, deltaY) >= PAN_THRESHOLD;
}

export function advancePanGesture(
  gesture: PanGesture,
  position: ClientPosition,
) {
  const isPanning =
    gesture.isPanning ||
    hasReachedDragThreshold(
      position.clientX - gesture.start.clientX,
      position.clientY - gesture.start.clientY,
    );
  const previous = gesture.isPanning ? gesture.previous : gesture.start;
  return {
    gesture: { ...gesture, previous: position, isPanning },
    deltaX: isPanning ? position.clientX - previous.clientX : 0,
    deltaY: isPanning ? position.clientY - previous.clientY : 0,
  };
}

export function getGestureClickPoint(
  gesture: PanGesture | null,
  point: ScreenPoint,
  size: ViewportSize,
): ScreenPoint | null {
  return gesture !== null &&
    !gesture.isPanning &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= 0 &&
    point.y >= 0 &&
    point.x < size.width &&
    point.y < size.height
    ? point
    : null;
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

export function advanceViewportGesture(
  gesture: ViewportGesture,
  position: ClientPosition,
): Readonly<{ gesture: ViewportGesture; deltaX: number; deltaY: number }> {
  if (gesture.kind === 'move')
    return {
      gesture: { ...gesture, previous: position },
      deltaX: 0,
      deltaY: 0,
    };
  // Keep the existing, tested accumulated-pan calculation and 4 CSS px threshold
  const step = advancePanGesture(
    {
      pointerId: gesture.pointerId,
      start: gesture.start,
      previous: gesture.previous,
      isPanning: gesture.kind === 'pan',
    },
    position,
  );
  if (!step.gesture.isPanning)
    return {
      gesture: { ...gesture, previous: position },
      deltaX: 0,
      deltaY: 0,
    };
  if (
    gesture.kind === 'pending' &&
    gesture.target &&
    'placement' in gesture.target
  )
    return {
      gesture: {
        ...gesture,
        kind: 'move',
        previous: position,
        target: gesture.target,
        preview: null,
      },
      deltaX: 0,
      deltaY: 0,
    };
  return {
    gesture: { ...gesture, kind: 'pan', target: null, previous: position },
    deltaX: step.deltaX,
    deltaY: step.deltaY,
  };
}

function getTargetSelection(
  target: ViewportGesture['target'],
): EditorSelection {
  if (target === null) return null;
  if ('placement' in target)
    return { kind: 'placement', placementId: target.placement.id };
  return { kind: 'surface', surfaceId: target.surface.id };
}

/**
 * Consumed by the hook before releasing capture or calling the parent.
 * Passing the consumed (null) gesture cannot produce another request.
 */
export function finishViewportGesture(
  gesture: ViewportGesture | null,
  point: ScreenPoint,
): Readonly<{
  gesture: null;
  selection: EditorSelection | undefined;
  request: MovePlacementRequest | null;
}> {
  if (!gesture || !isInsideViewport(point, gesture.size))
    return { gesture: null, selection: undefined, request: null };
  if (gesture.kind === 'pending') {
    const click = getGestureClickPoint(
      {
        pointerId: gesture.pointerId,
        start: gesture.start,
        previous: gesture.previous,
        isPanning: false,
      },
      point,
      gesture.size,
    );
    return {
      gesture: null,
      selection: click ? getTargetSelection(gesture.target) : undefined,
      request: null,
    };
  }
  const preview = gesture.kind === 'move' ? gesture.preview : null;
  const cell = preview?.valid ? preview.cell : null;
  const request =
    gesture.kind === 'move' &&
    cell &&
    (cell.x !== gesture.target.placement.cell.x ||
      cell.y !== gesture.target.placement.cell.y)
      ? {
          viewId: gesture.activeViewId,
          placementId: gesture.target.placement.id,
          cell: { x: cell.x, y: cell.y },
        }
      : null;
  return { gesture: null, selection: undefined, request };
}

export function advanceResourceDrag(
  start: ClientPosition,
  point: ClientPosition,
  wasDragging: boolean,
): boolean {
  return (
    wasDragging ||
    hasReachedDragThreshold(
      point.clientX - start.clientX,
      point.clientY - start.clientY,
    )
  );
}

/**
 * A consumed attempt cannot yield another intent. The coordinator consumes its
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
    preview?.status === 'ready' &&
    preview.resourceId === attempt.resourceId
      ? {
          resourceId: attempt.resourceId,
          cell: { x: preview.cell.x, y: preview.cell.y },
        }
      : null;
  return { attempt: null, intent };
}

/**
 * Only the click belonging to the consumed pointer gesture is suppressed.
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

export function advanceSurfaceGesture(
  gesture: SurfaceDrawingGesture,
  position: ClientPosition,
): SurfaceDrawingGesture {
  const dragging =
    gesture.kind === 'surface-drag' ||
    hasReachedDragThreshold(
      position.clientX - gesture.start.clientX,
      position.clientY - gesture.start.clientY,
    );
  return { ...gesture, kind: dragging ? 'surface-drag' : 'surface-pending' };
}

export function finishSurfaceGesture(
  gesture: SurfaceDrawingGesture | null,
  point: ScreenPoint,
): Readonly<{ gesture: null; rectangle: LogicalRectangle | null }> {
  const rectangle =
    gesture?.kind === 'surface-drag' &&
    isInsideViewport(point, gesture.size) &&
    gesture.preview?.status === 'ready'
      ? gesture.preview.rectangle
      : null;
  return { gesture: null, rectangle };
}

export function advanceSurfaceEditGesture(
  gesture: SurfaceEditGesture,
  position: ClientPosition,
): SurfaceEditGesture {
  if (
    !hasReachedDragThreshold(
      position.clientX - gesture.start.clientX,
      position.clientY - gesture.start.clientY,
    )
  )
    return gesture;
  if (gesture.kind === 'surface-move-pending')
    return { ...gesture, kind: 'surface-move' };
  if (gesture.kind === 'surface-resize-pending')
    return { ...gesture, kind: 'surface-resize' };
  return gesture;
}

export function finishSurfaceEditGesture(
  gesture: SurfaceEditGesture | null,
  point: ScreenPoint,
): Readonly<{ gesture: null; rectangle: LogicalRectangle | null }> {
  const active =
    gesture?.kind === 'surface-move' || gesture?.kind === 'surface-resize';
  const rectangle =
    active &&
    isInsideViewport(point, gesture.size) &&
    gesture.preview?.valid &&
    gesture.preview.surfaces !== gesture.preview.source
      ? gesture.preview.rectangle
      : null;
  return { gesture: null, rectangle };
}
