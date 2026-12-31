import type { Camera, ViewportSize } from '@/core/camera/types';
import type { ScreenPoint } from '@/core/geometry/types';
import type { GraphicCatalog } from '@/ui/pages/Editor/assets/types';
import {
  getInsertionCell,
  prepareInsertionPreview,
} from '@/ui/pages/Editor/scene/insertion';
import { isInsideViewport } from '@/ui/pages/Editor/scene/navigation';
import type {
  ClientPosition,
  InsertionPreview,
} from '@/ui/pages/Editor/scene/types';
import type { EditorGesture, InsertionContext } from '@/ui/pages/Editor/types';
import { advanceResourceDrag, finishInsertionAttempt } from './gestures';

type ResourceGesture = Extract<
  EditorGesture,
  { kind: 'panel-pending' | 'panel-drag' }
>;

export function beginResourceGesture(
  pointerId: number,
  start: ClientPosition,
  context: InsertionContext,
  size: ViewportSize,
): ResourceGesture {
  return {
    kind: 'panel-pending',
    pointerId,
    start,
    context,
    size: { ...size },
  };
}

export function advanceResourceGesture(
  gesture: ResourceGesture,
  position: ClientPosition,
): ResourceGesture {
  const dragging = advanceResourceDrag(
    gesture.start,
    position,
    gesture.kind === 'panel-drag',
  );
  return { ...gesture, kind: dragging ? 'panel-drag' : 'panel-pending' };
}

export function prepareResourceInsertion(
  resourceId: string,
  point: ScreenPoint,
  camera: Camera,
  size: ViewportSize,
  catalog: GraphicCatalog,
  previous: InsertionPreview | null,
) {
  return prepareInsertionPreview(
    resourceId,
    catalog.get(resourceId),
    getInsertionCell(point, camera, size),
    previous,
  );
}

export function finishResourceGesture(
  gesture: ResourceGesture,
  position: ClientPosition,
  point: ScreenPoint,
  insideButton: boolean,
  camera: Camera,
  size: ViewportSize,
  catalog: GraphicCatalog,
  previous: InsertionPreview | null,
) {
  const dragging = advanceResourceDrag(
    gesture.start,
    position,
    gesture.kind === 'panel-drag',
  );
  const token = {
    pointerId: gesture.pointerId,
    resourceId: gesture.context.resourceId,
    allow: !dragging && insideButton,
  };
  const preview =
    dragging && isInsideViewport(point, size)
      ? prepareResourceInsertion(
          gesture.context.resourceId,
          point,
          camera,
          size,
          catalog,
          previous,
        )
      : null;
  const completion = finishInsertionAttempt(gesture.context, preview, dragging);
  return { token, intent: completion.intent };
}
