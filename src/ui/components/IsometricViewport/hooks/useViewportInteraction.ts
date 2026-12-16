import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { getProjectedCellCorners } from "@/core/geometry/domain";
import {
  advanceViewportGesture,
  finishViewportGesture,
  getMoveDestination,
  isGestureContextCurrent,
  isInsideViewport,
  prepareMovementPreview,
} from "../movement";
import {
  hitTestPlacementAtScreenPoint,
  resolveSelectionId,
} from "../selection";
import type {
  IsometricViewportProps,
  MovementPreview,
  ViewportGesture,
  ViewportPreparation,
} from "../types";
import { clientToScreen } from "../utils";
import type { useIsometricViewport } from "./useIsometricViewport";

export function useViewportInteraction({
  document,
  activeViewId,
  graphicCatalog,
  preparation,
  selectedPlacementId,
  onSelectionChange,
  onPlacementMove,
  navigation,
}: IsometricViewportProps &
  Readonly<{
    preparation: ViewportPreparation;
    navigation: ReturnType<typeof useIsometricViewport>;
  }>) {
  const {
    containerRef,
    camera,
    size,
    clearPointer,
    updatePointer,
    panBy,
    zoomByWheel,
  } = navigation;
  const gestureRef = useRef<ViewportGesture | null>(null);
  const [mode, setMode] = useState<"idle" | "pending" | "pan" | "move">("idle");
  const [preview, setPreview] = useState<MovementPreview | null>(null);
  const lastInputs = useRef({
    document,
    activeViewId,
    graphicCatalog,
    preparation,
    size,
  });
  const notifiedClear = useRef<string | null>(null);

  const cancelGesture = useCallback(() => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    setMode("idle");
    setPreview(null);
    clearPointer();
    const container = containerRef.current;
    if (gesture && container?.hasPointerCapture(gesture.pointerId))
      container.releasePointerCapture(gesture.pointerId);
  }, [containerRef, clearPointer]);

  useLayoutEffect(() => {
    const previous = lastInputs.current;
    const nextId = resolveSelectionId(
      preparation,
      selectedPlacementId,
      { documentId: previous.document.id, viewId: previous.activeViewId },
      { documentId: document.id, viewId: activeViewId },
    );
    if (
      gestureRef.current &&
      (previous.document !== document ||
        previous.activeViewId !== activeViewId ||
        previous.graphicCatalog !== graphicCatalog ||
        previous.preparation !== preparation ||
        previous.size !== size)
    )
      cancelGesture();
    lastInputs.current = {
      document,
      activeViewId,
      graphicCatalog,
      preparation,
      size,
    };
    const clearKey =
      selectedPlacementId !== null && nextId === null
        ? JSON.stringify([document.id, activeViewId, selectedPlacementId])
        : null;
    if (clearKey !== null && notifiedClear.current !== clearKey) {
      notifiedClear.current = clearKey;
      onSelectionChange(null);
    } else if (clearKey === null) notifiedClear.current = null;
  }, [
    document,
    activeViewId,
    graphicCatalog,
    preparation,
    size,
    selectedPlacementId,
    onSelectionChange,
    cancelGesture,
  ]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      cancelGesture();
      zoomByWheel(event, container.getBoundingClientRect());
    };
    container.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("blur", cancelGesture);
    return () => {
      container.removeEventListener("wheel", onWheel);
      window.removeEventListener("blur", cancelGesture);
      const gesture = gestureRef.current;
      gestureRef.current = null;
      if (gesture && container.hasPointerCapture(gesture.pointerId))
        container.releasePointerCapture(gesture.pointerId);
    };
  }, [containerRef, cancelGesture, zoomByWheel]);

  function isCurrent(gesture: ViewportGesture) {
    return isGestureContextCurrent(
      gesture,
      document,
      activeViewId,
      preparation,
      size,
    );
  }

  function notifySelection(id: string | null) {
    if (id !== selectedPlacementId) onSelectionChange(id);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      gestureRef.current ||
      preparation.status !== "ready"
    )
      return;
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
    const id = hitTestPlacementAtScreenPoint(
      point,
      camera,
      size,
      preparation.placements,
    );
    const target =
      preparation.placements.find((entry) => entry.placement.id === id) ?? null;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    const start = { clientX: event.clientX, clientY: event.clientY };
    gestureRef.current = {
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
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setMode("pending");
    updatePointer(event, bounds);
  }

  function advance(
    event: ReactPointerEvent<HTMLDivElement>,
    gesture: ViewportGesture,
    bounds: DOMRectReadOnly,
  ) {
    const step = advanceViewportGesture(gesture, {
      clientX: event.clientX,
      clientY: event.clientY,
    });
    let next = step.gesture;
    if (next.kind === "pan") panBy(step.deltaX, step.deltaY);
    if (next.kind === "move" && next.preparation.status === "ready") {
      if (gesture.kind === "pending") notifySelection(next.target.placement.id);
      const point = clientToScreen(
        event.clientX,
        event.clientY,
        bounds.left,
        bounds.top,
      );
      const cell = getMoveDestination(
        next.target.placement.cell,
        next.startPoint,
        point,
        next.camera,
        next.size,
      );
      const nextPreview = prepareMovementPreview(
        next.preparation.placements,
        next.target,
        cell,
        next.preview,
      );
      next = { ...next, preview: nextPreview };
      setPreview(nextPreview);
    }
    gestureRef.current = next;
    setMode(next.kind);
    return next;
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    const gesture = gestureRef.current;
    if (gesture && gesture.pointerId !== event.pointerId) return;
    if (gesture && !isCurrent(gesture)) {
      cancelGesture();
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    if (gesture) advance(event, gesture, bounds);
    updatePointer(event, bounds);
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current;
    if (!event.isPrimary || !gesture || gesture.pointerId !== event.pointerId)
      return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const point = clientToScreen(
      event.clientX,
      event.clientY,
      bounds.left,
      bounds.top,
    );
    if (
      !isCurrent(gesture) ||
      !isInsideViewport(point, bounds) ||
      bounds.width !== gesture.size.width ||
      bounds.height !== gesture.size.height
    ) {
      cancelGesture();
      return;
    }
    const next = advance(event, gesture, bounds);
    const completion = finishViewportGesture(next, point);
    // Consume first: normal lostpointercapture and the confirmed prop update see idle.
    gestureRef.current = completion.gesture;
    setMode("idle");
    setPreview(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (event.pointerType === "mouse") updatePointer(event, bounds);
    else clearPointer();
    if (completion.selectionId !== undefined)
      notifySelection(completion.selectionId);
    if (completion.request) onPlacementMove(completion.request, next.document);
  }

  function onPointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    if (gestureRef.current?.pointerId === event.pointerId) cancelGesture();
  }
  function onPointerEnter(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.isPrimary)
      updatePointer(event, event.currentTarget.getBoundingClientRect());
  }
  function onPointerLeave() {
    if (!gestureRef.current) clearPointer();
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (
      event.defaultPrevented ||
      event.key !== "Escape" ||
      event.target !== event.currentTarget
    )
      return;
    event.preventDefault();
    cancelGesture();
    notifySelection(null);
  }

  const visiblePreview =
    preparation.status === "ready" && preview?.source === preparation.placements
      ? preview
      : null;
  const placements =
    preparation.status === "ready"
      ? (visiblePreview?.placements ?? preparation.placements)
      : [];
  const selectedPlacement =
    placements.find((entry) => entry.placement.id === selectedPlacementId) ??
    null;
  const selectedCellCorners = selectedPlacement
    ? getProjectedCellCorners(selectedPlacement.placement.cell)
    : null;
  return {
    placements,
    selectedPlacement,
    selectedCellCorners,
    isPanning: mode === "pan",
    isMoving: mode === "move" && visiblePreview !== null,
    invalidDestination: visiblePreview !== null && !visiblePreview.valid,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onPointerEnter,
    onPointerLeave,
    onKeyDown,
  };
}
