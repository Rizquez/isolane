import type { ViewportSize } from '@/core/camera/types';
import { isSameTool } from '@/ui/pages/Editor/actions/updates';
import { getViewportPresentation } from '@/ui/pages/Editor/interaction/guards';
import { updateSurfaceCursor } from '@/ui/pages/Editor/interaction/pointer';
import type { EditorInteractionInputs } from '@/ui/pages/Editor/interaction/types';
import { clientToScreen } from '@/ui/pages/Editor/scene/navigation';
import {
  isSameSelection,
  resolveSelection,
} from '@/ui/pages/Editor/scene/selection';
import {
  getSurfaceEditTarget,
  getSurfaceHandles,
  getSurfaceTargetCursor,
} from '@/ui/pages/Editor/scene/surfaces';
import type {
  ClientPosition,
  InsertionPreview,
  ViewportPreparation,
} from '@/ui/pages/Editor/scene/types';
import type {
  EditorCancelReason,
  EditorGesture,
} from '@/ui/pages/Editor/types';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import { useLayoutEffect } from 'react';
import type { useViewportNavigation } from './useViewportNavigation';

type SynchronizationInputs = Readonly<{
  inputs: EditorInteractionInputs;
  preparation: ViewportPreparation;
  navigation: ReturnType<typeof useViewportNavigation>;
  latestRef: RefObject<
    EditorInteractionInputs & {
      preparation: ViewportPreparation;
      size: ViewportSize;
    }
  >;
  gestureRef: RefObject<EditorGesture | null>;
  lastClientRef: RefObject<ClientPosition | null>;
  ghostRef: RefObject<InsertionPreview | null>;
  notifiedClearRef: RefObject<string | null>;
  setGhost: Dispatch<
    SetStateAction<{
      preparation: ViewportPreparation;
      preview: InsertionPreview;
    } | null>
  >;
  cancelGesture: (reason: EditorCancelReason) => void;
  showInsertion: (position: ClientPosition, resourceId: string | null) => void;
}>;

export function useEditorSynchronization({
  inputs,
  preparation,
  navigation,
  latestRef,
  gestureRef,
  lastClientRef,
  ghostRef,
  notifiedClearRef,
  setGhost,
  cancelGesture,
  showInsertion,
}: SynchronizationInputs) {
  const { state, activeViewId, graphicCatalog, creationAvailable } = inputs;
  const { document, selection, tool } = state;
  const { size } = navigation;
  const activeResourceId = tool?.kind === 'resource' ? tool.resourceId : null;
  useLayoutEffect(() => {
    const previous = latestRef.current;
    latestRef.current = { ...inputs, preparation, size };
    const baseChanged =
      previous.state.document !== document ||
      previous.activeViewId !== activeViewId ||
      previous.graphicCatalog !== graphicCatalog ||
      previous.preparation !== preparation;
    if (baseChanged) {
      if (gestureRef.current) cancelGesture('context');
      else {
        setGhost(null);
        ghostRef.current = null;
        inputs.onContextChange();
      }
    } else if (
      gestureRef.current?.kind === 'surface-edit' &&
      !isSameSelection(previous.state.selection, selection)
    )
      cancelGesture('mode');
    else if (
      !isSameTool(previous.state.tool, tool) ||
      (previous.creationAvailable !== creationAvailable &&
        gestureRef.current?.kind !== 'surface-edit')
    )
      cancelGesture('mode');
    else if (previous.size !== size && gestureRef.current)
      cancelGesture('resize');
    if ((!creationAvailable || preparation.status !== 'ready') && tool !== null)
      inputs.onCancelTool();
    const nextSelection = resolveSelection(
      preparation,
      selection,
      { documentId: previous.state.document.id, viewId: previous.activeViewId },
      { documentId: document.id, viewId: activeViewId },
    );
    const clearKey =
      selection !== null && nextSelection === null
        ? JSON.stringify([document.id, activeViewId, selection])
        : null;
    if (clearKey !== null && notifiedClearRef.current !== clearKey) {
      notifiedClearRef.current = clearKey;
      inputs.onSelectionChange(null);
    } else if (clearKey === null) notifiedClearRef.current = null;
  }, [
    inputs,
    document,
    activeViewId,
    graphicCatalog,
    preparation,
    size,
    selection,
    tool,
    creationAvailable,
    cancelGesture,
    gestureRef,
    ghostRef,
    latestRef,
    notifiedClearRef,
    setGhost,
  ]);
  useLayoutEffect(() => {
    if (!gestureRef.current && lastClientRef.current)
      showInsertion(lastClientRef.current, activeResourceId);
  });
  useLayoutEffect(() => {
    const position = lastClientRef.current;
    if (gestureRef.current || !position) return;
    const { containerRef, camera, size } = navigation;
    const container = containerRef.current;
    if (tool !== null || !container) {
      updateSurfaceCursor(containerRef.current, null);
      return;
    }
    const bounds = container.getBoundingClientRect();
    const point = clientToScreen(
      position.clientX,
      position.clientY,
      bounds.left,
      bounds.top,
    );
    const { selectedSurface } = getViewportPresentation(
      preparation,
      null,
      selection,
    );
    const handles = getSurfaceHandles(selectedSurface, camera, size);
    updateSurfaceCursor(
      container,
      getSurfaceTargetCursor(
        getSurfaceEditTarget(
          point,
          handles,
          selectedSurface,
          preparation,
          camera,
          size,
        ),
      ),
    );
  }, [navigation, preparation, selection, tool, gestureRef, lastClientRef]);
}
