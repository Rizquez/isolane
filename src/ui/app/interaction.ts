import type { ViewportSize } from '@/core/camera/types';
import type { DiagramDocument } from '@/core/diagram/types';
import { getProjectedCellCorners } from '@/core/geometry/domain';
import { isGestureContextCurrent } from '@/ui/components/IsometricViewport/gestures';
import type {
  EditorSelection,
  EditorTool,
  MovementPreview,
  SurfaceEditPreview,
  ViewportPreparation,
} from '@/ui/components/IsometricViewport/types';
import type { GraphicCatalog } from '@/ui/resources/types';
import { invalidGraphicFields } from '@/ui/resources/utils';
import type {
  AppState,
  EditorContext,
  EditorGesture,
  EditorCancelReason,
} from './types';
import {
  isCreationContextCurrent,
  isSurfaceCreationContextCurrent,
  isSurfaceEditContextCurrent,
} from './updates';

export function getGesturePointerId(
  gesture: EditorGesture | null,
): number | undefined {
  if (gesture?.kind === 'surface-edit') return gesture.edit.pointerId;
  if (gesture?.kind === 'surface') return gesture.drawing.pointerId;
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
  if (gesture.kind === 'surface-edit')
    return (
      isSurfaceEditContextCurrent(
        state,
        gesture.context,
        activeViewId,
        graphicCatalog,
        preparation,
      ) &&
      gesture.edit.size.width === size.width &&
      gesture.edit.size.height === size.height
    );
  if (gesture.kind === 'surface')
    return (
      isSurfaceCreationContextCurrent(
        state,
        gesture.context,
        activeViewId,
        graphicCatalog,
        preparation,
      ) &&
      gesture.drawing.size.width === size.width &&
      gesture.drawing.size.height === size.height
    );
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

export function canRemoveSelection(
  gesture: EditorGesture | null,
  tool: EditorTool,
  preparation: ViewportPreparation,
  selection: EditorSelection,
): selection is NonNullable<EditorSelection> {
  if (
    gesture ||
    tool !== null ||
    preparation.status !== 'ready' ||
    selection === null
  )
    return false;
  return selection.kind === 'placement'
    ? !!selection.placementId &&
        preparation.placements.some(
          (entry) => entry.placement.id === selection.placementId,
        )
    : !!selection.surfaceId &&
        preparation.surfaces.some(
          (entry) => entry.surface.id === selection.surfaceId,
        );
}

export function getViewportPresentation(
  preparation: ViewportPreparation,
  movement: MovementPreview | null,
  selection: EditorSelection,
  editing: SurfaceEditPreview | null = null,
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
  const surfaces =
    preparation.status === 'ready'
      ? editing?.source === preparation.surfaces
        ? editing.surfaces
        : preparation.surfaces
      : [];
  const selectedSurface =
    selection?.kind === 'surface'
      ? (surfaces.find((entry) => entry.surface.id === selection.surfaceId) ??
        null)
      : null;
  const selectedCellCorners = selectedPlacement
    ? getProjectedCellCorners(selectedPlacement.placement.cell)
    : null;
  return {
    placements,
    surfaces,
    selectedPlacement,
    selectedSurface,
    selectedCellCorners,
  };
}

export function isPanelGesture(
  gesture: EditorGesture | null,
): gesture is Extract<EditorGesture, { kind: 'panel-pending' | 'panel-drag' }> {
  return gesture?.kind === 'panel-pending' || gesture?.kind === 'panel-drag';
}

export function getEditorContext(
  state: AppState,
  viewId: string,
  catalog: GraphicCatalog,
  preparation: ViewportPreparation,
): EditorContext {
  return {
    document: state.document,
    selection: state.selection,
    tool: state.tool,
    viewId,
    catalog,
    preparation,
  };
}

export function getRemovalLabel(selection: EditorSelection): string {
  if (selection?.kind === 'placement') return 'Remove placement';
  if (selection?.kind === 'surface') return 'Remove surface';
  return 'Remove';
}

export function shouldExitCreationTool(
  gesture: EditorGesture | null,
  tool: EditorTool,
  reason: EditorCancelReason,
): boolean {
  if (isPanelGesture(gesture)) return false;
  if (tool?.kind === 'surface') return reason === 'escape';
  const clickInsertion =
    gesture?.kind === 'scene'
      ? gesture.insertion !== null
      : !gesture && tool?.kind === 'resource';
  return clickInsertion && ['pointer', 'escape', 'blur'].includes(reason);
}
