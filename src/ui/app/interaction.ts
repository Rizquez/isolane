import type { ViewportSize } from '@/core/camera/types';
import type { DiagramDocument } from '@/core/diagram/types';
import { getProjectedCellCorners } from '@/core/geometry/domain';
import { isGestureContextCurrent } from '@/ui/components/IsometricViewport/gestures';
import type {
  MovementPreview,
  ViewportPreparation,
} from '@/ui/components/IsometricViewport/types';
import type { GraphicCatalog } from '@/ui/resources/types';
import { invalidGraphicFields } from '@/ui/resources/utils';
import type { AppState, EditorGesture } from './types';
import { isCreationContextCurrent } from './updates';

export function getGesturePointerId(
  gesture: EditorGesture | null,
): number | undefined {
  return gesture?.kind === 'scene'
    ? gesture.scene.pointerId
    : gesture?.pointerId;
}

export function isResourceUsable(
  id: string,
  document: DiagramDocument,
  graphicCatalog: GraphicCatalog,
  preparation: ViewportPreparation,
  creationAvailable: boolean,
): boolean {
  const graphic = graphicCatalog.get(id);
  return (
    creationAvailable &&
    preparation.status === 'ready' &&
    document.resources.some((resource) => resource.id === id) &&
    graphic !== undefined &&
    invalidGraphicFields(graphic).length === 0
  );
}

export function isEditorGestureCurrent(
  gesture: EditorGesture,
  state: AppState,
  activeViewId: string,
  graphicCatalog: GraphicCatalog,
  preparation: ViewportPreparation,
  size: ViewportSize,
): boolean {
  if (gesture.kind === 'scene')
    return (
      isGestureContextCurrent(
        gesture.scene,
        state.document,
        activeViewId,
        preparation,
        size,
      ) &&
      (!gesture.insertion ||
        isCreationContextCurrent(
          state,
          gesture.insertion,
          activeViewId,
          graphicCatalog,
          preparation,
        ))
    );
  return (
    isCreationContextCurrent(
      state,
      gesture.context,
      activeViewId,
      graphicCatalog,
      preparation,
    ) &&
    gesture.size.width === size.width &&
    gesture.size.height === size.height
  );
}

export function canRemovePlacement(
  gesture: EditorGesture | null,
  activeResourceId: string | null,
  preparation: ViewportPreparation,
  selectedPlacementId: string | null,
): selectedPlacementId is string {
  return (
    !gesture &&
    activeResourceId === null &&
    preparation.status === 'ready' &&
    !!selectedPlacementId &&
    preparation.placements.some(
      (entry) => entry.placement.id === selectedPlacementId,
    )
  );
}

export function getPlacementPresentation(
  preparation: ViewportPreparation,
  movement: MovementPreview | null,
  selectedPlacementId: string | null,
) {
  const placements =
    preparation.status === 'ready'
      ? movement?.source === preparation.placements
        ? movement.placements
        : preparation.placements
      : [];
  const selectedPlacement =
    placements.find((entry) => entry.placement.id === selectedPlacementId) ??
    null;
  const selectedCellCorners = selectedPlacement
    ? getProjectedCellCorners(selectedPlacement.placement.cell)
    : null;
  return { placements, selectedPlacement, selectedCellCorners };
}
