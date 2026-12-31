import type { ScreenPoint } from '@/core/geometry/types';
import type { IsometricViewportProps } from '@/ui/pages/Editor/components/IsometricViewport/types';
import { getGestureCancellation } from '@/ui/pages/Editor/interaction/cancellation';
import { completeSceneGesture } from '@/ui/pages/Editor/interaction/completion';
import {
  canRemoveSelection,
  getEditorContext,
  getGesturePointerId,
  getGestureMode,
  getViewportPresentation,
  isEditorGestureCurrent,
  isPanelGesture,
  isResourceUsable,
} from '@/ui/pages/Editor/interaction/guards';
import { getEditorKeyAction } from '@/ui/pages/Editor/interaction/keyboard';
import {
  getViewportPoint,
  isClientInsideElement,
  isInteractiveTarget,
  isCreationToolTarget,
  releaseCapturedPointer,
  updateSurfaceCursor,
} from '@/ui/pages/Editor/interaction/pointer';
import {
  beginResourceGesture,
  advanceResourceGesture,
  finishResourceGesture,
  prepareResourceInsertion,
} from '@/ui/pages/Editor/interaction/resources';
import {
  beginSceneGesture,
  prepareSceneMovement,
  getSceneTargets,
  advanceSurfaceInteraction,
} from '@/ui/pages/Editor/interaction/sceneGestures';
import type { EditorInteractionInputs } from '@/ui/pages/Editor/interaction/types';
import {
  advanceViewportGesture,
  consumeResourceClick,
} from '@/ui/pages/Editor/interaction/gestures';
import { isInsideViewport } from '@/ui/pages/Editor/scene/navigation';
import { prepareViewport } from '@/ui/pages/Editor/scene/preparation';
import { isSameSelection } from '@/ui/pages/Editor/scene/selection';
import type {
  ClientPosition,
  EditorSelection,
  InsertionPreview,
  MovementPreview,
  ResourceClickToken,
  SurfaceEditPreview,
  SurfacePreview,
  ViewportPreparation,
} from '@/ui/pages/Editor/scene/types';
import type {
  EditorCancelReason,
  EditorGesture,
  InsertionContext,
} from '@/ui/pages/Editor/types';
import type {
  KeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEditorSynchronization } from './useEditorSynchronization';
import { useViewportNavigation } from './useViewportNavigation';
import {
  getSurfaceHandles,
  getSurfaceTargetCursor,
} from '@/ui/pages/Editor/scene/surfaces';

export function useEditorInteraction(inputs: EditorInteractionInputs) {
  const { state, activeViewId, graphicCatalog, creationAvailable } = inputs;
  const { document, selection, tool } = state;
  const activeResourceId = tool?.kind === 'resource' ? tool.resourceId : null;
  const preparation = useMemo(
    () => prepareViewport(document, activeViewId, graphicCatalog),
    [document, activeViewId, graphicCatalog],
  );
  const navigation = useViewportNavigation();
  const {
    containerRef,
    camera,
    size,
    clearPointer,
    updatePointer,
    panBy,
    zoomByWheel,
  } = navigation;
  const rootRef = useRef<HTMLElement>(null);
  const gestureRef = useRef<EditorGesture | null>(null);
  const captureRef = useRef<HTMLElement | null>(null);
  const clickRef = useRef<ResourceClickToken | null>(null);
  const lastClientRef = useRef<ClientPosition | null>(null);
  const ghostRef = useRef<InsertionPreview | null>(null);
  const [mode, setMode] = useState<ReturnType<typeof getGestureMode>>('idle');
  const [draggedResourceId, setDraggedResourceId] = useState<string | null>(
    null,
  );
  const [surfacePreview, setSurfacePreview] = useState<SurfacePreview | null>(
    null,
  );
  const [surfaceEditing, setSurfaceEditing] =
    useState<SurfaceEditPreview | null>(null);
  const [movement, setMovement] = useState<MovementPreview | null>(null);
  const [ghost, setGhost] = useState<Readonly<{
    preparation: ViewportPreparation;
    preview: InsertionPreview;
  }> | null>(null);
  const latestRef = useRef({ ...inputs, preparation, size });
  const notifiedClearRef = useRef<string | null>(null);

  const finishCapture = useCallback(() => {
    const owner = captureRef.current;
    const gesture = gestureRef.current;
    gestureRef.current = null;
    captureRef.current = null;
    setMode('idle');
    setMovement(null);
    setSurfacePreview(null);
    setSurfaceEditing(null);
    updateSurfaceCursor(containerRef.current, null);
    setDraggedResourceId(null);
    setGhost(null);
    ghostRef.current = null;
    releaseCapturedPointer(owner, getGesturePointerId(gesture));
  }, [containerRef]);

  const cancelGesture = useCallback(
    (reason: EditorCancelReason) => {
      const decision = getGestureCancellation(
        gestureRef.current,
        latestRef.current.state.tool,
        reason,
      );
      if (decision.clickToken) clickRef.current = decision.clickToken;
      finishCapture();
      clearPointer();
      lastClientRef.current = null;
      if (decision.notification === 'context')
        latestRef.current.onContextChange();
      else if (decision.notification === 'tool')
        latestRef.current.onCancelTool();
    },
    [finishCapture, clearPointer],
  );

  function showInsertion(position: ClientPosition, resourceId: string | null) {
    const container = containerRef.current;
    if (
      !container ||
      !resourceId ||
      !creationAvailable ||
      preparation.status !== 'ready'
    ) {
      setGhost(null);
      return;
    }
    const bounds = container.getBoundingClientRect();
    const point = getViewportPoint(position, bounds);
    if (!isInsideViewport(point, bounds)) {
      setGhost(null);
      return;
    }
    const preview = prepareResourceInsertion(
      resourceId,
      point,
      camera,
      size,
      graphicCatalog,
      ghostRef.current,
    );
    ghostRef.current = preview;
    setGhost((previous) =>
      previous?.preparation === preparation && previous.preview === preview
        ? previous
        : { preparation, preview },
    );
  }

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onWheel = (event: WheelEvent) => {
      const bounds = containerRef.current?.getBoundingClientRect();
      if (!bounds) return;
      const point = getViewportPoint(event, bounds);
      if (isInsideViewport(point, bounds)) {
        event.preventDefault();
        cancelGesture('wheel');
        lastClientRef.current = {
          clientX: event.clientX,
          clientY: event.clientY,
        };
        zoomByWheel(event, bounds);
      } else if (gestureRef.current) cancelGesture('wheel');
    };
    const onBlur = () => cancelGesture('blur');
    root.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('blur', onBlur);
    return () => {
      root.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onBlur);
      const owner = captureRef.current;
      const gesture = gestureRef.current;
      gestureRef.current = null;
      captureRef.current = null;
      releaseCapturedPointer(owner, getGesturePointerId(gesture));
    };
  }, [containerRef, cancelGesture, zoomByWheel]);
  useEditorSynchronization({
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
  });

  function insertionContext(
    resourceId: string,
    source: 'click' | 'drag',
  ): InsertionContext {
    return {
      ...getEditorContext(state, activeViewId, graphicCatalog, preparation),
      resourceId,
      source,
    };
  }
  function resourceIsUsable(id: string) {
    return isResourceUsable(
      id,
      document,
      graphicCatalog,
      preparation,
      creationAvailable,
    );
  }
  function select(nextSelection: EditorSelection) {
    if (!isSameSelection(nextSelection, selection))
      inputs.onSelectionChange(nextSelection);
  }
  function isPrimaryStart(event: ReactPointerEvent<HTMLElement>) {
    return event.isPrimary && event.button === 0 && gestureRef.current === null;
  }
  function capture(event: ReactPointerEvent<HTMLElement>) {
    captureRef.current = event.currentTarget;
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onSceneDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (
      !isPrimaryStart(event) ||
      preparation.status !== 'ready' ||
      isInteractiveTarget(event.target)
    )
      return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const point = getViewportPoint(event, bounds);
    if (!isInsideViewport(point, size)) return;
    const insertion =
      activeResourceId && resourceIsUsable(activeResourceId)
        ? insertionContext(activeResourceId, 'click')
        : null;
    if (
      (activeResourceId && !insertion) ||
      (tool?.kind === 'surface' && !creationAvailable)
    )
      return;
    const context = getEditorContext(
      state,
      activeViewId,
      graphicCatalog,
      preparation,
    );
    const { surfaceTarget, target } = getSceneTargets(
      point,
      surfaceHandles,
      selectedSurface,
      camera,
      size,
      context,
      insertion,
    );
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    clickRef.current = null;
    const start = { clientX: event.clientX, clientY: event.clientY };
    const started = beginSceneGesture(
      event.pointerId,
      start,
      point,
      camera,
      size,
      context,
      surfaceTarget,
      insertion,
      target,
    );
    gestureRef.current = started;
    setMode(getGestureMode(started));
    if (surfaceTarget)
      updateSurfaceCursor(
        event.currentTarget,
        getSurfaceTargetCursor(surfaceTarget),
      );
    capture(event);
    lastClientRef.current = start;
    updatePointer(event, bounds);
  }
  function onResourceDown(
    event: ReactPointerEvent<HTMLButtonElement>,
    resourceId: string,
  ) {
    if (!isPrimaryStart(event) || !resourceIsUsable(resourceId)) return;
    clickRef.current = null;
    event.currentTarget.focus({ preventScroll: true });
    const start = { clientX: event.clientX, clientY: event.clientY };
    gestureRef.current = beginResourceGesture(
      event.pointerId,
      start,
      insertionContext(resourceId, 'drag'),
      size,
    );
    capture(event);
    setMode('panel-pending');
    setGhost(null);
  }
  function onResourceActivate(
    resourceId: string,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) {
    const native = event.nativeEvent;
    const pointerId =
      'pointerId' in native && typeof native.pointerId === 'number'
        ? native.pointerId
        : null;
    const decision = consumeResourceClick(clickRef.current, resourceId, {
      pointerId,
      detail: event.detail,
    });
    clickRef.current = decision.token;
    if (!decision.allow) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (!gestureRef.current && resourceIsUsable(resourceId))
      inputs.onToolChange({ kind: 'resource', resourceId });
  }
  function advanceScene(
    event: ReactPointerEvent<HTMLElement>,
    gesture: Extract<EditorGesture, { kind: 'scene' }>,
    point: ScreenPoint,
  ) {
    const step = advanceViewportGesture(gesture.scene, event);
    let scene = step.gesture;
    if (scene.kind === 'pan') panBy(step.deltaX, step.deltaY);
    if (scene.kind === 'move' && scene.preparation.status === 'ready') {
      if (gesture.scene.kind === 'pending')
        select({ kind: 'placement', placementId: scene.target.placement.id });
      const next = prepareSceneMovement(
        scene,
        point,
        scene.preparation.placements,
      );
      scene = { ...scene, preview: next };
      setMovement(next);
    }
    const next = { ...gesture, scene };
    gestureRef.current = next;
    setMode(scene.kind);
    if (gesture.insertion && scene.kind === 'pending')
      showInsertion(event, gesture.insertion.resourceId);
    else if (gesture.insertion) setGhost(null);
    return next;
  }
  function gestureIsCurrent(gesture: EditorGesture) {
    return isEditorGestureCurrent(
      gesture,
      state,
      activeViewId,
      graphicCatalog,
      preparation,
      size,
    );
  }
  function onPointerMove(event: ReactPointerEvent<HTMLElement>) {
    if (!event.isPrimary) return;
    const gesture = gestureRef.current;
    const pointerId = getGesturePointerId(gesture);
    if (pointerId !== undefined && pointerId !== event.pointerId) return;
    if (gesture && !gestureIsCurrent(gesture)) {
      cancelGesture('context');
      return;
    }
    const bounds = containerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const point = getViewportPoint(event, bounds);
    lastClientRef.current = { clientX: event.clientX, clientY: event.clientY };
    if (gesture?.kind === 'scene') advanceScene(event, gesture, point);
    else if (
      gesture?.kind === 'surface' ||
      (gesture?.kind === 'surface-edit' && preparation.status === 'ready')
    ) {
      const next = advanceSurfaceInteraction(
        gesture,
        event,
        point,
        preparation.status === 'ready' ? preparation.surfaces : [],
      );
      gestureRef.current = next;
      setMode(getGestureMode(next));
      if (next.kind === 'surface-edit') setSurfaceEditing(next.edit.preview);
      else setSurfacePreview(next.drawing.preview);
    } else if (isPanelGesture(gesture)) {
      const next = advanceResourceGesture(gesture, event);
      gestureRef.current = next;
      setMode(next.kind);
      if (next.kind === 'panel-drag') {
        setDraggedResourceId(gesture.context.resourceId);
        showInsertion(event, gesture.context.resourceId);
      }
    } else showInsertion(event, activeResourceId);
    if (isInsideViewport(point, bounds)) updatePointer(event, bounds);
    else clearPointer();
  }
  function finishSceneGesture(
    event: ReactPointerEvent<HTMLElement>,
    gesture: Extract<
      EditorGesture,
      { kind: 'scene' | 'surface' | 'surface-edit' }
    >,
    bounds: DOMRectReadOnly,
    point: ScreenPoint,
  ) {
    if (!isInsideViewport(point, bounds)) {
      cancelGesture('outside');
      return;
    }
    if (gesture.kind === 'surface-edit' && preparation.status !== 'ready') {
      cancelGesture('context');
      return;
    }
    const next =
      gesture.kind === 'scene'
        ? advanceScene(event, gesture, point)
        : advanceSurfaceInteraction(
            gesture,
            event,
            point,
            preparation.status === 'ready' ? preparation.surfaces : [],
          );
    const completion = completeSceneGesture(
      next,
      point,
      camera,
      size,
      graphicCatalog,
      ghostRef.current,
    );
    finishCapture();
    restorePointer(event, bounds, completion.kind === 'insertion');
    switch (completion.kind) {
      case 'surface-update':
        if (completion.rectangle)
          inputs.onSurfaceUpdate(
            {
              viewId: activeViewId,
              surfaceId: completion.surfaceId,
              rectangle: completion.rectangle,
            },
            completion.context,
            preparation,
          );
        break;
      case 'surface-create':
        if (completion.rectangle)
          inputs.onCreateSurface(
            completion.rectangle,
            completion.context,
            preparation,
          );
        break;
      case 'insertion':
        if (completion.cell)
          inputs.onCreate(completion.cell, completion.context, preparation);
        break;
      case 'scene':
        if (completion.selection !== undefined) select(completion.selection);
        if (completion.request)
          inputs.onMove(completion.request, completion.document);
        break;
    }
  }

  function restorePointer(
    event: ReactPointerEvent<HTMLElement>,
    bounds: DOMRectReadOnly,
    trackPosition: boolean,
  ) {
    if (event.pointerType === 'mouse') {
      if (trackPosition)
        lastClientRef.current = {
          clientX: event.clientX,
          clientY: event.clientY,
        };
      updatePointer(event, bounds);
    } else {
      if (trackPosition) lastClientRef.current = null;
      clearPointer();
    }
  }
  function finishPanelGesture(
    event: ReactPointerEvent<HTMLElement>,
    gesture: Extract<EditorGesture, { kind: 'panel-pending' | 'panel-drag' }>,
    bounds: DOMRectReadOnly,
    point: ScreenPoint,
  ) {
    const completion = finishResourceGesture(
      gesture,
      event,
      point,
      isClientInsideElement(event, captureRef.current),
      camera,
      size,
      graphicCatalog,
      ghostRef.current,
    );
    clickRef.current = completion.token;
    finishCapture();
    if (event.pointerType === 'mouse' && isInsideViewport(point, bounds)) {
      updatePointer(event, bounds);
      lastClientRef.current = {
        clientX: event.clientX,
        clientY: event.clientY,
      };
    } else {
      clearPointer();
      lastClientRef.current = null;
    }
    if (completion.intent) {
      containerRef.current?.focus({ preventScroll: true });
      inputs.onCreate(completion.intent.cell, gesture.context, preparation);
    }
  }
  function onPointerUp(event: ReactPointerEvent<HTMLElement>) {
    const gesture = gestureRef.current;
    if (
      !event.isPrimary ||
      !gesture ||
      getGesturePointerId(gesture) !== event.pointerId
    )
      return;
    const bounds = containerRef.current?.getBoundingClientRect();
    if (!bounds) {
      cancelGesture('context');
      return;
    }
    if (bounds.width !== size.width || bounds.height !== size.height) {
      cancelGesture('resize');
      return;
    }
    if (!gestureIsCurrent(gesture)) {
      cancelGesture('context');
      return;
    }
    const point = getViewportPoint(event, bounds);
    if (event.pointerType === 'mouse')
      lastClientRef.current = {
        clientX: event.clientX,
        clientY: event.clientY,
      };
    if (isPanelGesture(gesture))
      finishPanelGesture(event, gesture, bounds, point);
    else finishSceneGesture(event, gesture, bounds, point);
  }
  function onPointerCancel(event: ReactPointerEvent<HTMLElement>) {
    const gesture = gestureRef.current;
    if (gesture && getGesturePointerId(gesture) === event.pointerId)
      cancelGesture('pointer');
  }
  function onPointerEnter(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    lastClientRef.current = { clientX: event.clientX, clientY: event.clientY };
    updatePointer(event, event.currentTarget.getBoundingClientRect());
    if (!gestureRef.current) showInsertion(event, activeResourceId);
  }
  function onPointerLeave() {
    if (!gestureRef.current) {
      updateSurfaceCursor(containerRef.current, null);
      clearPointer();
      lastClientRef.current = null;
      setGhost(null);
    }
  }
  function requestRemoval() {
    if (!canRemoveSelection(gestureRef.current, tool, preparation, selection))
      return;
    inputs.onRemove({ viewId: activeViewId, selection }, document);
  }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const action = getEditorKeyAction(
      event,
      event.nativeEvent.isComposing,
      event.target === containerRef.current,
      isCreationToolTarget(event.target),
      gestureRef.current,
      tool,
    );
    if (action.clearClick) clickRef.current = null;
    if (action.kind === 'none') return;
    event.preventDefault();
    if (action.kind === 'escape') {
      cancelGesture('escape');
      if (action.clearSelection) select(null);
    } else if (!event.repeat) requestRemoval();
  }

  const {
    placements,
    surfaces,
    selectedPlacement,
    selectedSurface,
    selectedCellCorners,
  } = getViewportPresentation(preparation, movement, selection, surfaceEditing);
  const surfaceHandles =
    tool === null &&
    mode !== 'panel-pending' &&
    mode !== 'panel-drag' &&
    preparation.status === 'ready'
      ? getSurfaceHandles(selectedSurface, camera, size)
      : [];
  const surfaceEditMode: IsometricViewportProps['surfaceEditMode'] =
    mode === 'surface-move'
      ? 'move'
      : mode === 'surface-resize'
        ? 'resize'
        : null;
  const effectiveResourceId = draggedResourceId ?? activeResourceId;
  const insertionPreview =
    ghost?.preparation === preparation &&
    ghost.preview.resourceId === effectiveResourceId
      ? ghost.preview
      : null;
  function isGroupOperationAvailable(): boolean {
    return (
      mode === 'idle' &&
      gestureRef.current === null &&
      latestRef.current.state.tool === null &&
      latestRef.current.preparation.status === 'ready'
    );
  }
  return {
    canManageGroups:
      mode === 'idle' && tool === null && preparation.status === 'ready',
    isGroupOperationAvailable,
    preparation,
    rootRef,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onKeyDown,
    onResourceDown,
    onResourceActivate,
    requestRemoval,
    canRemove:
      mode === 'idle' &&
      tool === null &&
      (selectedPlacement !== null || selectedSurface !== null) &&
      preparation.status === 'ready',
    activeResourceId: effectiveResourceId,
    resourceDragging: mode === 'panel-drag',
    viewport: {
      preparation,
      navigation,
      placements,
      surfaces,
      surfaceHandles,
      surfaceEditMode,
      selectedPlacement,
      selectedSurface,
      selectedCellCorners,
      isPanning: mode === 'pan',
      isMoving: mode === 'move',
      invalidDestination:
        (movement !== null && !movement.valid) ||
        (surfaceEditing !== null && !surfaceEditing.valid) ||
        surfacePreview?.status === 'invalid' ||
        insertionPreview?.status === 'invalid' ||
        (mode === 'panel-drag' && insertionPreview === null),
      surfaceCreationActive:
        tool?.kind === 'surface' &&
        mode !== 'panel-pending' &&
        mode !== 'panel-drag',
      surfacePreview,
      insertionActive: activeResourceId !== null || mode === 'panel-drag',
      insertionPreview,
      onPointerDown: onSceneDown,
      onPointerEnter,
      onPointerLeave,
    },
  };
}
