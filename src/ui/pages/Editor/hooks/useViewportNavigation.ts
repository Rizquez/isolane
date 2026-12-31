import { DEFAULT_CAMERA } from '@/core/camera/constants';
import {
  getCameraTransform,
  getCellAtScreenPoint,
  panCamera,
  zoomAtPoint,
} from '@/core/camera/domain';
import type { Camera, ViewportSize } from '@/core/camera/types';
import { getProjectedCellCorners } from '@/core/geometry/domain';
import type { ScreenPoint } from '@/core/geometry/types';
import { ZOOM_SENSITIVITY } from '@/ui/pages/Editor/scene/constants';
import {
  clientToScreen,
  normalizeWheelDelta,
} from '@/ui/pages/Editor/scene/navigation';
import type { ClientPosition } from '@/ui/pages/Editor/scene/types';
import { useCallback, useEffect, useRef, useState } from 'react';

export function useViewportNavigation() {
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
