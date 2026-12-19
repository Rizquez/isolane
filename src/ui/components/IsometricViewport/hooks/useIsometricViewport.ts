import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_CAMERA } from "@/core/camera/constants.ts";
import {
  getCameraTransform,
  getCellAtScreenPoint,
  panCamera,
  zoomAtPoint,
} from "@/core/camera/domain.ts";
import type { Camera, ViewportSize } from "@/core/camera/types.ts";
import { getProjectedCellCorners } from "@/core/geometry/domain.ts";
import type { ScreenPoint } from "@/core/geometry/types.ts";
import { ZOOM_SENSITIVITY } from "../constants.ts";
import type { ClientPosition } from "../types.ts";
import { clientToScreen, normalizeWheelDelta } from "../navigation";

export function useIsometricViewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastPointerRef = useRef<ClientPosition | null>(null);
  const [camera, setCamera] = useState<Camera>(DEFAULT_CAMERA);
  const [size, setSize] = useState<ViewportSize>({ width: 0, height: 0 });
  const [pointer, setPointer] = useState<ScreenPoint | null>(null);
  const clearPointer = useCallback(() => {
    lastPointerRef.current = null;
    setPointer(null);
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
  const panBy = useCallback((deltaX: number, deltaY: number) => {
    setCamera((current) => panCamera(current, deltaX, deltaY));
  }, []);
  const zoomByWheel = useCallback(
    (event: WheelEvent, bounds: DOMRectReadOnly) => {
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
    },
    [updatePointer],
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
    return () => observer.disconnect();
  }, [updatePointer]);

  const hoveredCell = getCellAtScreenPoint(pointer, camera, size);
  const highlightCorners = hoveredCell
    ? getProjectedCellCorners(hoveredCell)
    : null;
  return {
    containerRef,
    camera,
    size,
    hoveredCell,
    highlightCorners,
    cameraTransform: getCameraTransform(camera, size),
    clearPointer,
    updatePointer,
    panBy,
    zoomByWheel,
  };
}
