import { resolveSelectedSurface } from '@/ui/components/IsometricViewport/selection';
import type { ViewportSize } from '@/core/camera/types';
import type { DiagramDocument } from '@/core/diagram/types';
import { getProjectedCellCorners } from '@/core/geometry/domain';
import { isGestureContextCurrent } from '@/ui/components/IsometricViewport/gestures';
import type {
  EditorSelection,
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
  selection: EditorSelection,
): selection is Extract<EditorSelection, { kind: 'placement' }> {
  return (
    !gesture &&
    activeResourceId === null &&
    preparation.status === 'ready' &&
    selection?.kind === 'placement' &&
    !!selection.placementId &&
    preparation.placements.some(
      (entry) => entry.placement.id === selection.placementId,
    )
  );
}

export function getViewportPresentation(
  preparation: ViewportPreparation,
  movement: MovementPreview | null,
  selection: EditorSelection,
) {
  const placements =
    preparation.status === 'ready'
      ? movement?.source === preparation.placements
        ? movement.placements
        : preparation.placements
      : [];
  const selectedPlacement =
    selection?.kind === 'placement'
      ? (placements.find(
          (entry) => entry.placement.id === selection.placementId,
        ) ?? null)
      : null;
  const selectedSurface = resolveSelectedSurface(preparation, selection);
  const selectedCellCorners = selectedPlacement
    ? getProjectedCellCorners(selectedPlacement.placement.cell)
    : null;
  return {
    placements,
    selectedPlacement,
    selectedSurface,
    selectedCellCorners,
  };
}
