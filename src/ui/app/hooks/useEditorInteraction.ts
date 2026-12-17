import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  PointerEvent as ReactPointerEvent,
  MouseEvent as ReactMouseEvent,
  KeyboardEvent,
} from "react";
import type {
  DiagramDocument,
  MovePlacementRequest,
  RemovePlacementRequest,
} from "@/core/diagram/types";
import { getProjectedCellCorners } from "@/core/geometry/domain";
import type { Cell } from "@/core/geometry/types";
import type { GraphicCatalog } from "@/ui/resources/types";
import { invalidGraphicFields } from "@/ui/resources/utils";
import { useIsometricViewport } from "@/ui/components/IsometricViewport/hooks/useIsometricViewport";
import {
  advanceViewportGesture,
  finishViewportGesture,
  getMoveDestination,
  isGestureContextCurrent,
  isInsideViewport,
  prepareMovementPreview,
} from "@/ui/components/IsometricViewport/movement";
import {
  advanceResourceDrag,
  consumeResourceClick,
  finishInsertionAttempt,
  getInsertionCell,
  prepareInsertionPreview,
} from "@/ui/components/IsometricViewport/insertion";
import type { ResourceClickToken } from "@/ui/components/IsometricViewport/insertion";
import {
  hitTestPlacementAtScreenPoint,
  resolveSelectionId,
} from "@/ui/components/IsometricViewport/selection";
import {
  clientToScreen,
  prepareViewport,
} from "@/ui/components/IsometricViewport/utils";
import type {
  ClientPosition,
  InsertionPreview,
  MovementPreview,
  ViewportPreparation,
} from "@/ui/components/IsometricViewport/types";
import type { AppState, EditorGesture, InsertionContext } from "../types";
import { isCreationContextCurrent } from "../updates";

type EditorInputs = Readonly<{
  state: AppState;
  activeViewId: string;
  graphicCatalog: GraphicCatalog;
  creationAvailable: boolean;
  onSelectionChange: (id: string | null) => void;
  onResourceChange: (id: string) => void;
  onCancelInsertion: () => void;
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
  onRemove: (
    request: RemovePlacementRequest,
    expectedDocument: DiagramDocument,
  ) => void;
}>;
type CancelReason =
  | "pointer"
  | "outside"
  | "escape"
  | "blur"
  | "wheel"
  | "resize"
  | "context"
  | "mode";

export function useEditorInteraction(inputs: EditorInputs) {
  const { state, activeViewId, graphicCatalog, creationAvailable } = inputs;
  const { document, selectedPlacementId, activeResourceId } = state;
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
    "idle" | "pending" | "pan" | "move" | "panel-pending" | "panel-drag"
  >("idle");
  const [draggedResourceId, setDraggedResourceId] = useState<string | null>(
    null,
  );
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
    setMode("idle");
    setMovement(null);
    setDraggedResourceId(null);
    setGhost(null);
    ghostRef.current = null;
    const pointerId =
      gesture?.kind === "scene" ? gesture.scene.pointerId : gesture?.pointerId;
    if (owner && pointerId !== undefined && owner.hasPointerCapture(pointerId))
      owner.releasePointerCapture(pointerId);
  }, []);

  const cancelGesture = useCallback(
    (reason: CancelReason) => {
      const gesture = gestureRef.current;
      if (gesture && gesture.kind !== "scene")
        clickRef.current = {
          resourceId: gesture.context.resourceId,
          pointerId: gesture.pointerId,
          allow: false,
        };
      const clickInsertion =
        gesture?.kind === "scene"
          ? gesture.insertion !== null
          : !gesture && latest.current.state.activeResourceId !== null;
      finishCapture();
      clearPointer();
      lastClientRef.current = null;
      if (reason === "context") latest.current.onContextChange();
      else if (clickInsertion && ["pointer", "escape", "blur"].includes(reason))
        latest.current.onCancelInsertion();
    },
    [finishCapture, clearPointer],
  );

  function showInsertion(position: ClientPosition, resourceId: string | null) {
    const container = containerRef.current;
    if (
      !container ||
      !resourceId ||
      !creationAvailable ||
      preparation.status !== "ready"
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
      if (gestureRef.current) cancelGesture("context");
      else {
        setGhost(null);
        ghostRef.current = null;
        inputs.onContextChange();
      }
    } else if (
      previous.state.activeResourceId !== activeResourceId ||
      previous.creationAvailable !== creationAvailable
    )
      cancelGesture("mode");
    else if (previous.size !== size && gestureRef.current)
      cancelGesture("resize");
    if (!creationAvailable && activeResourceId !== null)
      inputs.onCancelInsertion();
    const nextId = resolveSelectionId(
      preparation,
      selectedPlacementId,
      { documentId: previous.state.document.id, viewId: previous.activeViewId },
      { documentId: document.id, viewId: activeViewId },
    );
    const clearKey =
      selectedPlacementId !== null && nextId === null
        ? JSON.stringify([document.id, activeViewId, selectedPlacementId])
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
    selectedPlacementId,
    activeResourceId,
    creationAvailable,
    cancelGesture,
  ]);

  useLayoutEffect(() => {
    if (!gestureRef.current && lastClientRef.current)
      showInsertion(lastClientRef.current, activeResourceId);
  });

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
        cancelGesture("wheel");
        lastClientRef.current = {
          clientX: event.clientX,
          clientY: event.clientY,
        };
        zoomByWheel(event, bounds);
      } else if (gestureRef.current) cancelGesture("wheel");
    };
    const onBlur = () => cancelGesture("blur");
    root.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("blur", onBlur);
    return () => {
      root.removeEventListener("wheel", onWheel);
      window.removeEventListener("blur", onBlur);
      const owner = captureRef.current;
      const gesture = gestureRef.current;
      gestureRef.current = null;
      captureRef.current = null;
      const id =
        gesture?.kind === "scene"
          ? gesture.scene.pointerId
          : gesture?.pointerId;
      if (owner && id !== undefined && owner.hasPointerCapture(id))
        owner.releasePointerCapture(id);
    };
  }, [containerRef, cancelGesture, zoomByWheel]);

  function insertionContext(
    resourceId: string,
    source: "click" | "drag",
  ): InsertionContext {
    return {
      document,
      viewId: activeViewId,
      resourceId,
      activeResourceId,
      selectedPlacementId,
      source,
      catalog: graphicCatalog,
      preparation,
    };
  }
  function resourceIsUsable(id: string) {
    const graphic = graphicCatalog.get(id);
    return (
      creationAvailable &&
      preparation.status === "ready" &&
      document.resources.some((resource) => resource.id === id) &&
      graphic !== undefined &&
      invalidGraphicFields(graphic).length === 0
    );
  }
  function contextIsCurrent(context: InsertionContext) {
    return isCreationContextCurrent(
      state,
      context,
      activeViewId,
      graphicCatalog,
      preparation,
    );
  }
  function select(id: string | null) {
    if (id !== selectedPlacementId) inputs.onSelectionChange(id);
  }
  function isPrimaryStart(event: ReactPointerEvent<HTMLElement>) {
    return event.isPrimary && event.button === 0 && gestureRef.current === null;
  }
  function capture(event: ReactPointerEvent<HTMLElement>) {
    captureRef.current = event.currentTarget;
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onSceneDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!isPrimaryStart(event) || preparation.status !== "ready") return;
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
        ? insertionContext(activeResourceId, "click")
        : null;
    if (activeResourceId && !insertion) return;
    const id = insertion
      ? null
      : hitTestPlacementAtScreenPoint(
          point,
          camera,
          size,
          preparation.placements,
        );
    const target =
      preparation.placements.find((entry) => entry.placement.id === id) ?? null;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    clickRef.current = null;
    const start = { clientX: event.clientX, clientY: event.clientY };
    gestureRef.current = {
      kind: "scene",
      insertion,
      scene: {
        kind: "pending",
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
    capture(event);
    setMode("pending");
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
      kind: "panel-pending",
      pointerId: event.pointerId,
      start,
      previous: start,
      context: insertionContext(resourceId, "drag"),
      camera,
      size: { ...size },
    };
    capture(event);
    setMode("panel-pending");
    setGhost(null);
  }
  function onResourceActivate(
    resourceId: string,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) {
    const native = event.nativeEvent;
    const pointerId =
      "pointerId" in native && typeof native.pointerId === "number"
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
      inputs.onResourceChange(resourceId);
  }
  function advanceScene(
    event: ReactPointerEvent<HTMLElement>,
    gesture: Extract<EditorGesture, { kind: "scene" }>,
    bounds: DOMRectReadOnly,
  ) {
    const step = advanceViewportGesture(gesture.scene, event);
    let scene = step.gesture;
    if (scene.kind === "pan") panBy(step.deltaX, step.deltaY);
    if (scene.kind === "move" && scene.preparation.status === "ready") {
      if (gesture.scene.kind === "pending") select(scene.target.placement.id);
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
    if (gesture.insertion && scene.kind === "pending")
      showInsertion(event, gesture.insertion.resourceId);
    else if (gesture.insertion) setGhost(null);
    return next;
  }
  function gestureIsCurrent(gesture: EditorGesture) {
    return gesture.kind === "scene"
      ? isGestureContextCurrent(
          gesture.scene,
          document,
          activeViewId,
          preparation,
          size,
        ) &&
          (!gesture.insertion || contextIsCurrent(gesture.insertion))
      : contextIsCurrent(gesture.context) &&
          gesture.size.width === size.width &&
          gesture.size.height === size.height;
  }
  function onPointerMove(event: ReactPointerEvent<HTMLElement>) {
    if (!event.isPrimary) return;
    const gesture = gestureRef.current;
    const pointerId =
      gesture?.kind === "scene" ? gesture.scene.pointerId : gesture?.pointerId;
    if (pointerId !== undefined && pointerId !== event.pointerId) return;
    if (gesture && !gestureIsCurrent(gesture)) {
      cancelGesture("context");
      return;
    }
    const bounds = containerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    lastClientRef.current = { clientX: event.clientX, clientY: event.clientY };
    if (gesture?.kind === "scene") advanceScene(event, gesture, bounds);
    else if (gesture) {
      const dragging = advanceResourceDrag(
        gesture.start,
        event,
        gesture.kind === "panel-drag",
      );
      const next: EditorGesture = {
        ...gesture,
        kind: dragging ? "panel-drag" : "panel-pending",
        previous: lastClientRef.current,
      };
      gestureRef.current = next;
      setMode(next.kind);
      if (dragging) {
        setDraggedResourceId(gesture.context.resourceId);
        showInsertion(event, gesture.context.resourceId);
      }
    } else showInsertion(event, activeResourceId);
    const point = clientToScreen(
      event.clientX,
      event.clientY,
      bounds.left,
      bounds.top,
    );
    if (isInsideViewport(point, bounds)) updatePointer(event, bounds);
    else clearPointer();
  }
  function onPointerUp(event: ReactPointerEvent<HTMLElement>) {
    const gesture = gestureRef.current;
    if (
      !event.isPrimary ||
      !gesture ||
      (gesture.kind === "scene"
        ? gesture.scene.pointerId
        : gesture.pointerId) !== event.pointerId
    )
      return;
    const bounds = containerRef.current?.getBoundingClientRect();
    if (!bounds) {
      cancelGesture("context");
      return;
    }
    if (bounds.width !== size.width || bounds.height !== size.height) {
      cancelGesture("resize");
      return;
    }
    if (!gestureIsCurrent(gesture)) {
      cancelGesture("context");
      return;
    }
    const point = clientToScreen(
      event.clientX,
      event.clientY,
      bounds.left,
      bounds.top,
    );
    if (gesture.kind === "scene") {
      if (!isInsideViewport(point, bounds)) {
        cancelGesture("outside");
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
          next.scene.kind === "pending",
        );
        finishCapture();
        if (event.pointerType === "mouse") {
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
        if (event.pointerType === "mouse") updatePointer(event, bounds);
        else clearPointer();
        if (completion.selectionId !== undefined)
          select(completion.selectionId);
        if (completion.request)
          inputs.onMove(completion.request, next.scene.document);
      }
    } else {
      const dragging = advanceResourceDrag(
        gesture.start,
        event,
        gesture.kind === "panel-drag",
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
      if (event.pointerType === "mouse" && isInsideViewport(point, bounds)) {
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
  }
  function onPointerCancel(event: ReactPointerEvent<HTMLElement>) {
    const gesture = gestureRef.current;
    if (
      gesture &&
      (gesture.kind === "scene"
        ? gesture.scene.pointerId
        : gesture.pointerId) === event.pointerId
    )
      cancelGesture("pointer");
  }
  function onPointerEnter(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    lastClientRef.current = { clientX: event.clientX, clientY: event.clientY };
    updatePointer(event, event.currentTarget.getBoundingClientRect());
    if (!gestureRef.current) showInsertion(event, activeResourceId);
  }
  function onPointerLeave() {
    if (!gestureRef.current) {
      clearPointer();
      lastClientRef.current = null;
      setGhost(null);
    }
  }
  function requestRemoval() {
    if (
      gestureRef.current ||
      activeResourceId !== null ||
      preparation.status !== "ready" ||
      !selectedPlacementId ||
      !preparation.placements.some(
        (entry) => entry.placement.id === selectedPlacementId,
      )
    )
      return;
    inputs.onRemove(
      { viewId: activeViewId, placementId: selectedPlacementId },
      document,
    );
  }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const viewportFocus = event.target === containerRef.current;
    const resourceFocus =
      event.target instanceof Element &&
      !!event.target.closest("button[data-resource-button]");
    if (event.key === "Enter" || event.key === " ") clickRef.current = null;
    if (event.defaultPrevented) return;
    if (event.key === "Escape" && (viewportFocus || resourceFocus)) {
      event.preventDefault();
      const insertion =
        activeResourceId !== null ||
        (gestureRef.current !== null && gestureRef.current.kind !== "scene");
      const panelGesture =
        gestureRef.current !== null && gestureRef.current.kind !== "scene";
      cancelGesture("escape");
      if (!panelGesture && !insertion && viewportFocus) select(null);
      return;
    }
    if (
      !viewportFocus ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      event.nativeEvent.isComposing ||
      !["Delete", "Backspace"].includes(event.key)
    )
      return;
    event.preventDefault();
    if (!event.repeat) requestRemoval();
  }

  const placements =
    preparation.status === "ready"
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
  const effectiveResourceId = draggedResourceId ?? activeResourceId;
  const insertionPreview =
    ghost?.preparation === preparation &&
    ghost.preview.resourceId === effectiveResourceId
      ? ghost.preview
      : null;
  return {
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
      mode === "idle" &&
      activeResourceId === null &&
      selectedPlacement !== null &&
      preparation.status === "ready",
    activeResourceId: effectiveResourceId,
    resourceDragging: mode === "panel-drag",
    viewport: {
      preparation,
      navigation,
      placements,
      selectedPlacement,
      selectedCellCorners,
      isPanning: mode === "pan",
      isMoving: mode === "move",
      invalidDestination:
        (movement !== null && !movement.valid) ||
        insertionPreview?.status === "invalid" ||
        (mode === "panel-drag" && insertionPreview === null),
      insertionActive: activeResourceId !== null || mode === "panel-drag",
      insertionPreview,
      onPointerDown: onSceneDown,
      onPointerEnter,
      onPointerLeave,
    },
  };
}
