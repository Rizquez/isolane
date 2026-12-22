import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  PointerEvent as ReactPointerEvent,
  MouseEvent as ReactMouseEvent,
  KeyboardEvent,
} from 'react';
import type {
  DiagramDocument,
  MovePlacementRequest,
  UpdateSurfaceRectangleRequest,
} from '@/core/diagram/types';
import type {
  Cell,
  LogicalRectangle,
  ScreenPoint,
} from '@/core/geometry/types';
import type { GraphicCatalog } from '@/ui/resources/types';
import { useIsometricViewport } from '@/ui/components/IsometricViewport/hooks/useIsometricViewport';
import {
  getMoveDestination,
  prepareMovementPreview,
} from '@/ui/components/IsometricViewport/movement';
import {
  getInsertionCell,
  prepareInsertionPreview,
} from '@/ui/components/IsometricViewport/insertion';
import {
  advanceViewportGesture,
  finishViewportGesture,
  advanceResourceDrag,
  consumeResourceClick,
  finishInsertionAttempt,
  finishSurfaceGesture,
  finishSurfaceEditGesture,
} from '@/ui/components/IsometricViewport/gestures';
import {
  hitTestTargetAtScreenPoint,
  isSameSelection,
  resolveSelection,
} from '@/ui/components/IsometricViewport/selection';
import {
  clientToScreen,
  isInsideViewport,
} from '@/ui/components/IsometricViewport/navigation';
import { prepareViewport } from '@/ui/components/IsometricViewport/preparation';
import type {
  ClientPosition,
  EditorSelection,
  EditorTool,
  SurfacePreview,
  SurfaceEditPreview,
  SurfaceEditGesture,
  SurfaceEditCursor,
  IsometricViewportProps,
  InsertionPreview,
  MovementPreview,
  ResourceClickToken,
  ViewportPreparation,
} from '@/ui/components/IsometricViewport/types';
import type {
  AppState,
  EditorContext,
  EditorGesture,
  InsertionContext,
  RemoveSelectionRequest,
  EditorCancelReason,
} from '../types';
import {
  canRemoveSelection,
  isPanelGesture,
  getEditorContext,
  shouldExitCreationTool,
  getGesturePointerId,
  getViewportPresentation,
  isEditorGestureCurrent,
  isResourceUsable,
} from '../interaction';

import { isSameTool } from '../updates';
import {
  advanceSurfaceDrawing,
  advanceSurfaceEditing,
  getSurfaceHandles,
  getSurfaceEditTarget,
  getSurfaceTargetCursor,
} from '@/ui/components/IsometricViewport/surfaces';

type EditorInputs = Readonly<{
  state: AppState;
  activeViewId: string;
  graphicCatalog: GraphicCatalog;
  creationAvailable: boolean;
  onSelectionChange: (selection: EditorSelection) => void;
  onToolChange: (tool: NonNullable<EditorTool>) => void;
  onCancelTool: () => void;
  onContextChange: () => void;
  onMove: (
    request: MovePlacementRequest,
    expectedDocument: DiagramDocument,
  ) => void;
  onCreate: (
    cell: Cell,
    context: InsertionContext,
    preparation: ViewportPreparation,
  ) => void;
  onCreateSurface: (
    rectangle: LogicalRectangle,
    context: EditorContext,
    preparation: ViewportPreparation,
  ) => void;
  onSurfaceUpdate: (
    request: UpdateSurfaceRectangleRequest,
    context: EditorContext,
    preparation: ViewportPreparation,
  ) => void;
  onRemove: (
    request: RemoveSelectionRequest,
    expectedDocument: DiagramDocument,
  ) => void;
}>;

function releaseCapturedPointer(
  owner: HTMLElement | null,
  pointerId: number | undefined,
): void {
  if (owner && pointerId !== undefined && owner.hasPointerCapture(pointerId))
    owner.releasePointerCapture(pointerId);
}

function updateSurfaceCursor(
  container: HTMLElement | null,
  cursor: SurfaceEditCursor,
): void {
  if (!container) return;
  if (cursor === null) container.removeAttribute('data-surface-cursor');
  else container.setAttribute('data-surface-cursor', cursor);
}

export function useEditorInteraction(inputs: EditorInputs) {
  const { state, activeViewId, graphicCatalog, creationAvailable } = inputs;
  const { document, selection, tool } = state;
  const activeResourceId = tool?.kind === 'resource' ? tool.resourceId : null;
  const preparation = useMemo(
    () => prepareViewport(document, activeViewId, graphicCatalog),
    [document, activeViewId, graphicCatalog],
  );
  const navigation = useIsometricViewport();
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
  const [mode, setMode] = useState<
    | 'idle'
    | 'pending'
    | 'pan'
    | 'move'
    | 'panel-pending'
    | 'panel-drag'
    | 'surface-pending'
    | 'surface-drag'
    | 'surface-move-pending'
    | 'surface-move'
    | 'surface-resize-pending'
    | 'surface-resize'
  >('idle');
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
  const latest = useRef({ ...inputs, preparation, size });
  const notifiedClear = useRef<string | null>(null);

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
      const gesture = gestureRef.current;
      if (isPanelGesture(gesture))
        clickRef.current = {
          resourceId: gesture.context.resourceId,
          pointerId: gesture.pointerId,
          allow: false,
        };
      finishCapture();
      clearPointer();
      lastClientRef.current = null;
      if (reason === 'context') latest.current.onContextChange();
      else if (
        shouldExitCreationTool(gesture, latest.current.state.tool, reason)
      )
        latest.current.onCancelTool();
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
    const point = clientToScreen(
      position.clientX,
      position.clientY,
      bounds.left,
      bounds.top,
    );
    if (!isInsideViewport(point, bounds)) {
      setGhost(null);
      return;
    }
    const cell = getInsertionCell(point, camera, size);
    const preview = prepareInsertionPreview(
      resourceId,
      graphicCatalog.get(resourceId),
      cell,
      ghostRef.current,
    );
    ghostRef.current = preview;
    setGhost((previous) =>
      previous?.preparation === preparation && previous.preview === preview
        ? previous
        : { preparation, preview },
    );
  }

  useLayoutEffect(() => {
    const previous = latest.current;
    latest.current = { ...inputs, preparation, size };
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
    if (clearKey !== null && notifiedClear.current !== clearKey) {
      notifiedClear.current = clearKey;
      inputs.onSelectionChange(null);
    } else if (clearKey === null) notifiedClear.current = null;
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
  }, [navigation, preparation, selection, tool]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onWheel = (event: WheelEvent) => {
      const bounds = containerRef.current?.getBoundingClientRect();
      if (!bounds) return;
      const point = clientToScreen(
        event.clientX,
        event.clientY,
        bounds.left,
        bounds.top,
      );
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
    if (!isPrimaryStart(event) || preparation.status !== 'ready') return;
    if (
      event.target instanceof Element &&
      event.target.closest(
        'input, textarea, select, button, a[href], [contenteditable]:not([contenteditable="false"]), [role="button"], [role="textbox"]',
      )
    )
      return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const point = clientToScreen(
      event.clientX,
      event.clientY,
      bounds.left,
      bounds.top,
    );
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
    const surfaceTarget =
      tool === null
        ? getSurfaceEditTarget(
            point,
            surfaceHandles,
            selectedSurface,
            preparation,
            camera,
            size,
          )
        : null;
    const target =
      surfaceTarget || insertion || tool?.kind === 'surface'
        ? null
        : hitTestTargetAtScreenPoint(point, camera, size, preparation);
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    clickRef.current = null;
    const start = { clientX: event.clientX, clientY: event.clientY };
    if (surfaceTarget) {
      const origin = {
        pointerId: event.pointerId,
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
      gestureRef.current = {
        kind: 'surface-edit',
        edit,
        context: getEditorContext(
          state,
          activeViewId,
          graphicCatalog,
          preparation,
        ),
      };
      setMode(edit.kind);
      updateSurfaceCursor(
        event.currentTarget,
        getSurfaceTargetCursor(surfaceTarget),
      );
    } else if (tool?.kind === 'surface') {
      gestureRef.current = {
        kind: 'surface',
        context: getEditorContext(
          state,
          activeViewId,
          graphicCatalog,
          preparation,
        ),
        drawing: {
          kind: 'surface-pending',
          pointerId: event.pointerId,
          start,
          startCell: getInsertionCell(point, camera, size),
          camera,
          size: { ...size },
          preview: null,
        },
      };
      setMode('surface-pending');
    } else {
      gestureRef.current = {
        kind: 'scene',
        insertion,
        scene: {
          kind: 'pending',
          pointerId: event.pointerId,
          start,
          previous: start,
          startPoint: point,
          camera,
          size: { ...size },
          document,
          activeViewId,
          preparation,
          target,
        },
      };
      setMode('pending');
    }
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
    gestureRef.current = {
      kind: 'panel-pending',
      pointerId: event.pointerId,
      start,
      context: insertionContext(resourceId, 'drag'),
      size: { ...size },
    };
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
    bounds: DOMRectReadOnly,
  ) {
    const step = advanceViewportGesture(gesture.scene, event);
    let scene = step.gesture;
    if (scene.kind === 'pan') panBy(step.deltaX, step.deltaY);
    if (scene.kind === 'move' && scene.preparation.status === 'ready') {
      if (gesture.scene.kind === 'pending')
        select({ kind: 'placement', placementId: scene.target.placement.id });
      const point = clientToScreen(
        event.clientX,
        event.clientY,
        bounds.left,
        bounds.top,
      );
      const cell = getMoveDestination(
        scene.target.placement.cell,
        scene.startPoint,
        point,
        scene.camera,
        scene.size,
      );
      const next = prepareMovementPreview(
        scene.preparation.placements,
        scene.target,
        cell,
        scene.preview,
      );
      scene = { ...scene, preview: next };
      setMovement(next);
    }
    const next: EditorGesture = { ...gesture, scene };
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
    const point = clientToScreen(
      event.clientX,
      event.clientY,
      bounds.left,
      bounds.top,
    );
    lastClientRef.current = { clientX: event.clientX, clientY: event.clientY };
    if (gesture?.kind === 'scene') advanceScene(event, gesture, bounds);
    else if (
      gesture?.kind === 'surface-edit' &&
      preparation.status === 'ready'
    ) {
      const edit = advanceSurfaceEditing(
        gesture.edit,
        event,
        point,
        preparation.surfaces,
      );
      gestureRef.current = { ...gesture, edit };
      setMode(edit.kind);
      setSurfaceEditing(edit.preview);
    } else if (gesture?.kind === 'surface') {
      const drawing = advanceSurfaceDrawing(gesture.drawing, event, point);
      gestureRef.current = { ...gesture, drawing };
      setMode(drawing.kind);
      setSurfacePreview(drawing.preview);
    } else if (isPanelGesture(gesture)) {
      const dragging = advanceResourceDrag(
        gesture.start,
        event,
        gesture.kind === 'panel-drag',
      );
      const next: EditorGesture = {
        ...gesture,
        kind: dragging ? 'panel-drag' : 'panel-pending',
      };
      gestureRef.current = next;
      setMode(next.kind);
      if (dragging) {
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
    if (gesture.kind === 'surface-edit') {
      if (preparation.status !== 'ready') {
        cancelGesture('context');
        return;
      }
      const edit = advanceSurfaceEditing(
        gesture.edit,
        event,
        point,
        preparation.surfaces,
      );
      const completion = finishSurfaceEditGesture(edit, point);
      finishCapture();
      if (event.pointerType === 'mouse') updatePointer(event, bounds);
      else clearPointer();
      if (completion.rectangle)
        inputs.onSurfaceUpdate(
          {
            viewId: activeViewId,
            surfaceId: gesture.edit.target.surface.id,
            rectangle: completion.rectangle,
          },
          gesture.context,
          preparation,
        );
      return;
    }
    if (gesture.kind === 'surface') {
      const drawing = advanceSurfaceDrawing(gesture.drawing, event, point);
      const completion = finishSurfaceGesture(drawing, point);
      finishCapture();
      if (event.pointerType === 'mouse') updatePointer(event, bounds);
      else clearPointer();
      if (completion.rectangle)
        inputs.onCreateSurface(
          completion.rectangle,
          gesture.context,
          preparation,
        );
      return;
    }
    const next = advanceScene(event, gesture, bounds);
    if (next.insertion) {
      const preview = prepareInsertionPreview(
        next.insertion.resourceId,
        graphicCatalog.get(next.insertion.resourceId),
        getInsertionCell(point, camera, size),
        ghostRef.current,
      );
      const completion = finishInsertionAttempt(
        next.insertion,
        preview,
        next.scene.kind === 'pending',
      );
      finishCapture();
      if (event.pointerType === 'mouse') {
        lastClientRef.current = {
          clientX: event.clientX,
          clientY: event.clientY,
        };
        updatePointer(event, bounds);
      } else {
        lastClientRef.current = null;
        clearPointer();
      }
      if (completion.intent)
        inputs.onCreate(completion.intent.cell, next.insertion, preparation);
    } else {
      const completion = finishViewportGesture(next.scene, point);
      finishCapture();
      if (event.pointerType === 'mouse') updatePointer(event, bounds);
      else clearPointer();
      if (completion.selection !== undefined) select(completion.selection);
      if (completion.request)
        inputs.onMove(completion.request, next.scene.document);
    }
  }
  function finishPanelGesture(
    event: ReactPointerEvent<HTMLElement>,
    gesture: Extract<EditorGesture, { kind: 'panel-pending' | 'panel-drag' }>,
    bounds: DOMRectReadOnly,
    point: ScreenPoint,
  ) {
    const dragging = advanceResourceDrag(
      gesture.start,
      event,
      gesture.kind === 'panel-drag',
    );
    const buttonBounds = captureRef.current?.getBoundingClientRect();
    const buttonPoint = buttonBounds
      ? clientToScreen(
          event.clientX,
          event.clientY,
          buttonBounds.left,
          buttonBounds.top,
        )
      : null;
    clickRef.current = {
      pointerId: gesture.pointerId,
      resourceId: gesture.context.resourceId,
      allow:
        !dragging &&
        !!buttonBounds &&
        !!buttonPoint &&
        isInsideViewport(buttonPoint, buttonBounds),
    };
    const preview =
      dragging && isInsideViewport(point, bounds)
        ? prepareInsertionPreview(
            gesture.context.resourceId,
            graphicCatalog.get(gesture.context.resourceId),
            getInsertionCell(point, camera, size),
            ghostRef.current,
          )
        : null;
    const completion = finishInsertionAttempt(
      gesture.context,
      preview,
      dragging,
    );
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
    const point = clientToScreen(
      event.clientX,
      event.clientY,
      bounds.left,
      bounds.top,
    );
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
    const viewportFocus = event.target === containerRef.current;
    const toolFocus =
      event.target instanceof Element &&
      !!event.target.closest(
        'button[data-resource-button], button[data-surface-tool]',
      );
    if (event.key === 'Enter' || event.key === ' ') clickRef.current = null;
    if (event.defaultPrevented) return;
    if (event.key === 'Escape' && (viewportFocus || toolFocus)) {
      event.preventDefault();
      const insertion = tool !== null || isPanelGesture(gestureRef.current);
      const panelGesture = isPanelGesture(gestureRef.current);
      const surfaceEdit = gestureRef.current?.kind === 'surface-edit';
      cancelGesture('escape');
      if (!surfaceEdit && !panelGesture && !insertion && viewportFocus)
        select(null);
      return;
    }
    if (
      !viewportFocus ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      event.nativeEvent.isComposing ||
      !['Delete', 'Backspace'].includes(event.key)
    )
      return;
    event.preventDefault();
    if (!event.repeat) requestRemoval();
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
      latest.current.state.tool === null &&
      latest.current.preparation.status === 'ready'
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
