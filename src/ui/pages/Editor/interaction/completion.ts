import type { Camera, ViewportSize } from '@/core/camera/types';
import type { ScreenPoint } from '@/core/geometry/types';
import type { GraphicCatalog } from '@/ui/pages/Editor/assets/types';
import type { InsertionPreview } from '@/ui/pages/Editor/scene/types';
import type { EditorGesture } from '@/ui/pages/Editor/types';
import {
  finishInsertionAttempt,
  finishSurfaceEditGesture,
  finishSurfaceGesture,
  finishViewportGesture,
} from './gestures';
import { prepareResourceInsertion } from './resources';

export function completeSceneGesture(
  gesture: Extract<
    EditorGesture,
    { kind: 'scene' | 'surface' | 'surface-edit' }
  >,
  point: ScreenPoint,
  camera: Camera,
  size: ViewportSize,
  catalog: GraphicCatalog,
  previous: InsertionPreview | null,
) {
  if (gesture.kind === 'surface-edit') {
    const completion = finishSurfaceEditGesture(gesture.edit, point);
    return {
      kind: 'surface-update' as const,
      rectangle: completion.rectangle,
      surfaceId: gesture.edit.target.surface.id,
      context: gesture.context,
    };
  }
  if (gesture.kind === 'surface') {
    const completion = finishSurfaceGesture(gesture.drawing, point);
    return {
      kind: 'surface-create' as const,
      rectangle: completion.rectangle,
      context: gesture.context,
    };
  }
  if (gesture.insertion) {
    const preview = prepareResourceInsertion(
      gesture.insertion.resourceId,
      point,
      camera,
      size,
      catalog,
      previous,
    );
    const completion = finishInsertionAttempt(
      gesture.insertion,
      preview,
      gesture.scene.kind === 'pending',
    );
    return {
      kind: 'insertion' as const,
      cell: completion.intent?.cell ?? null,
      context: gesture.insertion,
    };
  }
  const completion = finishViewportGesture(gesture.scene, point);
  return {
    kind: 'scene' as const,
    selection: completion.selection,
    request: completion.request,
    document: gesture.scene.document,
  };
}
