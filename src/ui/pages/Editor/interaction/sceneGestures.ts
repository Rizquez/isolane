import type { Camera, ViewportSize } from '@/core/camera/types';
import type { ScreenPoint } from '@/core/geometry/types';
import { getInsertionCell } from '@/ui/pages/Editor/scene/insertion';
import {
  getMoveDestination,
  prepareMovementPreview,
} from '@/ui/pages/Editor/scene/movement';
import type {
  ClientPosition,
  SurfaceEditGesture,
  SurfaceEditTarget,
  ViewportGesture,
  PreparedPlacement,
  PreparedSurface,
  SurfaceHandle,
} from '@/ui/pages/Editor/scene/types';
import type {
  EditorContext,
  EditorGesture,
  InsertionContext,
} from '@/ui/pages/Editor/types';
import {
  getSurfaceEditTarget,
  advanceSurfaceDrawing,
  advanceSurfaceEditing,
} from '@/ui/pages/Editor/scene/surfaces';
import { hitTestTargetAtScreenPoint } from '@/ui/pages/Editor/scene/selection';

export function getSceneTargets(
  point: ScreenPoint,
  handles: readonly SurfaceHandle[],
  selectedSurface: PreparedSurface | null,
  camera: Camera,
  size: ViewportSize,
  context: EditorContext,
  insertion: InsertionContext | null,
) {
  const surfaceTarget =
    context.tool === null
      ? getSurfaceEditTarget(
          point,
          handles,
          selectedSurface,
          context.preparation,
          camera,
          size,
        )
      : null;
  const target =
    surfaceTarget || insertion || context.tool?.kind === 'surface'
      ? null
      : hitTestTargetAtScreenPoint(point, camera, size, context.preparation);
  return { surfaceTarget, target };
}

export function advanceSurfaceInteraction(
  gesture: Extract<EditorGesture, { kind: 'surface' | 'surface-edit' }>,
  position: ClientPosition,
  point: ScreenPoint,
  surfaces: readonly PreparedSurface[],
) {
  if (gesture.kind === 'surface-edit') {
    const edit = advanceSurfaceEditing(gesture.edit, position, point, surfaces);
    return { ...gesture, edit };
  }
  const drawing = advanceSurfaceDrawing(gesture.drawing, position, point);
  return { ...gesture, drawing };
}

export function beginSceneGesture(
  pointerId: number,
  start: ClientPosition,
  point: ScreenPoint,
  camera: Camera,
  size: ViewportSize,
  context: EditorContext,
  surfaceTarget: SurfaceEditTarget | null,
  insertion: InsertionContext | null,
  target: ViewportGesture['target'],
): Extract<EditorGesture, { kind: 'scene' | 'surface' | 'surface-edit' }> {
  if (surfaceTarget) {
    const origin = {
      pointerId,
      start,
      startPoint: point,
      camera,
      size: { ...size },
      target: surfaceTarget.surface,
      preview: null,
    };
    const edit: SurfaceEditGesture =
      surfaceTarget.kind === 'resize'
        ? {
            ...origin,
            kind: 'surface-resize-pending',
            corner: surfaceTarget.corner,
          }
        : { ...origin, kind: 'surface-move-pending' };
    return { kind: 'surface-edit', edit, context };
  }
  if (context.tool?.kind === 'surface')
    return {
      kind: 'surface',
      context,
      drawing: {
        kind: 'surface-pending',
        pointerId,
        start,
        startCell: getInsertionCell(point, camera, size),
        camera,
        size: { ...size },
        preview: null,
      },
    };
  return {
    kind: 'scene',
    insertion,
    scene: {
      kind: 'pending',
      pointerId,
      start,
      previous: start,
      startPoint: point,
      camera,
      size: { ...size },
      document: context.document,
      activeViewId: context.viewId,
      preparation: context.preparation,
      target,
    },
  };
}

export function prepareSceneMovement(
  scene: Extract<ViewportGesture, { kind: 'move' }>,
  point: ScreenPoint,
  placements: readonly PreparedPlacement[],
) {
  const cell = getMoveDestination(
    scene.target.placement.cell,
    scene.startPoint,
    point,
    scene.camera,
    scene.size,
  );
  return prepareMovementPreview(placements, scene.target, cell, scene.preview);
}
