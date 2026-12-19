import type { ViewportSize } from "@/core/camera/types";
import type { ScreenPoint } from "@/core/geometry/types.ts";
import {
  WHEEL_DELTA_LINE,
  WHEEL_DELTA_PAGE,
  WHEEL_LINE_STEP,
} from "./constants.ts";

export function clientToScreen(
  clientX: number,
  clientY: number,
  viewportLeft: number,
  viewportTop: number,
): ScreenPoint {
  return {
    space: "screen",
    x: clientX - viewportLeft,
    y: clientY - viewportTop,
  };
}

export function normalizeWheelDelta(
  deltaY: number,
  deltaMode: number,
  viewportHeight: number,
): number {
  if (deltaMode === WHEEL_DELTA_LINE) return deltaY * WHEEL_LINE_STEP;
  if (deltaMode === WHEEL_DELTA_PAGE) return deltaY * viewportHeight;
  return deltaY;
}

export function isInsideViewport(
  point: ScreenPoint,
  size: ViewportSize,
): boolean {
  return (
    [point.x, point.y].every(Number.isFinite) &&
    point.x >= 0 &&
    point.y >= 0 &&
    point.x < size.width &&
    point.y < size.height
  );
}
