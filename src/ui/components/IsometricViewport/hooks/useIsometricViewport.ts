import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { DEFAULT_CAMERA } from "@/core/camera/constants.ts";
import {
  getCameraTransform,
  getCellAtScreenPoint,
  panCamera,
  zoomAtPoint,
} from "@/core/camera/domain.ts";
import type { Camera, ViewportSize } from "@/core/camera/types.ts";
import {
  getProjectedCellCorners,
  logicalToProjected,
} from "@/core/geometry/domain.ts";
import type { ScreenPoint } from "@/core/geometry/types.ts";
import {
  TEST_CELL,
  TEST_ELEMENT_INSET,
  TEST_LABEL_POSITION,
  ZOOM_SENSITIVITY,
} from "../constants.ts";
import type { ClientPosition, PanGesture } from "../types.ts";
import { clientToScreen, normalizeWheelDelta } from "../utils.ts";

const testElementCorners = getProjectedCellCorners(
  TEST_CELL,
  TEST_ELEMENT_INSET,
);
const testLabelPosition = logicalToProjected(TEST_LABEL_POSITION);

export function useIsometricViewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef<PanGesture | null>(null);
  const lastPointerRef = useRef<ClientPosition | null>(null);
  const [camera, setCamera] = useState<Camera>(DEFAULT_CAMERA);
  const [size, setSize] = useState<ViewportSize>({ width: 0, height: 0 });
  const [pointer, setPointer] = useState<ScreenPoint | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  const clearPointer = useCallback(() => {
    lastPointerRef.current = null;
    setPointer(null);
  }, []);

  const endOffset = useCallback(() => {
    const gesture = offsetRef.current;
    offsetRef.current = null;
    setIsPanning(false);

    const container = containerRef.current;
    if (gesture && container?.hasPointerCapture(gesture.pointerId)) {
      container.releasePointerCapture(gesture.pointerId);
    }
  }, []);

  const updatePointer = useCallback(
    (position: ClientPosition, bounds: DOMRectReadOnly): ScreenPoint => {
      lastPointerRef.current = {
        clientX: position.clientX,
        clientY: position.clientY,
      };
      const point = clientToScreen(
        position.clientX,
        position.clientY,
        bounds.left,
        bounds.top,
      );
      setPointer(point);
      return point;
    },
    [],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const bounds = container.getBoundingClientRect();
      setSize({ width: bounds.width, height: bounds.height });

      const lastPointer = lastPointerRef.current;
      if (lastPointer) updatePointer(lastPointer, bounds);
      else setPointer(null);
    });
    observer.observe(container);

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = container.getBoundingClientRect();
      const point = updatePointer(event, bounds);
      const viewport = { width: bounds.width, height: bounds.height };
      const delta = normalizeWheelDelta(
        event.deltaY,
        event.deltaMode,
        viewport.height,
      );

      setCamera((current) =>
        zoomAtPoint(
          current,
          point,
          viewport,
          current.zoom * Math.exp(-delta * ZOOM_SENSITIVITY),
        ),
      );
    };

    const onBlur = () => {
      endOffset();
      clearPointer();
    };
    container.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("blur", onBlur);

    return () => {
      observer.disconnect();
      container.removeEventListener("wheel", onWheel);
      window.removeEventListener("blur", onBlur);
      const gesture = offsetRef.current;
      offsetRef.current = null;
      if (gesture && container.hasPointerCapture(gesture.pointerId)) {
        container.releasePointerCapture(gesture.pointerId);
      }
    };
  }, [clearPointer, endOffset, updatePointer]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || offsetRef.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    offsetRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
    };
    setIsPanning(true);
    updatePointer(event, event.currentTarget.getBoundingClientRect());
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    const gesture = offsetRef.current;
    if (gesture && gesture.pointerId !== event.pointerId) return;

    if (gesture) {
      const deltaX = event.clientX - gesture.clientX;
      const deltaY = event.clientY - gesture.clientY;
      offsetRef.current = {
        ...gesture,
        clientX: event.clientX,
        clientY: event.clientY,
      };
      setCamera((current) => panCamera(current, deltaX, deltaY));
    }
    updatePointer(event, event.currentTarget.getBoundingClientRect());
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (offsetRef.current?.pointerId !== event.pointerId) return;
    endOffset();
    if (event.pointerType === "mouse") {
      updatePointer(event, event.currentTarget.getBoundingClientRect());
    } else {
      clearPointer();
    }
  }

  function onPointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    if (offsetRef.current?.pointerId !== event.pointerId) return;
    endOffset();
    clearPointer();
  }

  function onPointerEnter(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.isPrimary) {
      updatePointer(event, event.currentTarget.getBoundingClientRect());
    }
  }

  function onPointerLeave() {
    if (!offsetRef.current) clearPointer();
  }

  const hoveredCell = getCellAtScreenPoint(pointer, camera, size);
  const highlightCorners = hoveredCell
    ? getProjectedCellCorners(hoveredCell)
    : null;
  const cameraTransform = getCameraTransform(camera, size);

  return {
    containerRef,
    camera,
    size,
    isPanning,
    cameraTransform,
    testElementCorners,
    testLabelPosition,
    highlightCorners,
    onPointerDown,
    onPointerMove,
    onPointerEnter,
    onPointerUp,
    onPointerCancel,
    onPointerLeave,
  };
}
