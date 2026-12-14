import type { CameraTransform } from "@/core/camera/types.ts";
import { logicalToProjected } from "@/core/geometry/domain.ts";
import type { ProjectedPoint, ScreenPoint } from "@/core/geometry/types.ts";
import {
  TEST_RESOURCE_BASE_WIDTH,
  WHEEL_DELTA_LINE,
  WHEEL_DELTA_PAGE,
  WHEEL_LINE_STEP,
} from "./constants.ts";
import type { TestIsometricResource } from "./types.ts";

export function getTestResourceLayout(resource: TestIsometricResource) {
  const labelPosition = logicalToProjected({
    space: "logical",
    x: resource.cell.x + 0.5,
    y: resource.cell.y + 0.5,
  });
  const scale = TEST_RESOURCE_BASE_WIDTH / resource.approximateBaseWidth;

  return {
    name: resource.name,
    href: resource.href,
    scale,
    x: labelPosition.x - resource.approximateAnchor.x * scale,
    y: labelPosition.y - resource.approximateAnchor.y * scale,
    width: resource.originalWidth * scale,
    height: resource.originalHeight * scale,
    labelPosition,
    label: `(${resource.cell.x},${resource.cell.y})`,
  };
}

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

export function serializeSvgPoints(points: readonly ProjectedPoint[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(" ");
}

export function serializeCameraTransform(transform: CameraTransform): string {
  return `matrix(${transform.scale} 0 0 ${transform.scale} ${transform.translateX} ${transform.translateY})`;
}
