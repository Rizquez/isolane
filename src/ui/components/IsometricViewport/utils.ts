import type { CameraTransform } from "@/core/camera/types.ts";
import {
  getProjectedCellCorners,
  logicalToProjected,
} from "@/core/geometry/domain.ts";
import type {
  Cell,
  ProjectedPoint,
  ScreenPoint,
} from "@/core/geometry/types.ts";
import {
  FIXED_SUPPORT_ICON_LOGICAL_MARGIN,
  FIXED_SUPPORT_LOGICAL_SIZE,
  FIXED_SUPPORT_PROJECTED_HEIGHT,
  TEST_RESOURCE_BASE_WIDTH,
  WHEEL_DELTA_LINE,
  WHEEL_DELTA_PAGE,
  WHEEL_LINE_STEP,
} from "./constants.ts";
import type {
  FixedSupportFaceCorners,
  TestIsometricResource,
} from "./types.ts";

export function getFixedSupportLayout(cell: Cell) {
  const inset = (1 - FIXED_SUPPORT_LOGICAL_SIZE) / 2;
  const baseCorners = getProjectedCellCorners(cell, inset);
  const elevate = (point: ProjectedPoint): ProjectedPoint => ({
    ...point,
    y: point.y - FIXED_SUPPORT_PROJECTED_HEIGHT,
  });
  const topFace: FixedSupportFaceCorners = [
    elevate(baseCorners[0]),
    elevate(baseCorners[1]),
    elevate(baseCorners[2]),
    elevate(baseCorners[3]),
  ];
  const positiveYFace: FixedSupportFaceCorners = [
    topFace[3],
    topFace[2],
    baseCorners[2],
    baseCorners[3],
  ];
  const positiveXFace: FixedSupportFaceCorners = [
    topFace[2],
    topFace[1],
    baseCorners[1],
    baseCorners[2],
  ];

  const iconCorners = getProjectedCellCorners(
    cell,
    inset + FIXED_SUPPORT_ICON_LOGICAL_MARGIN,
  );
  const iconOrigin = elevate(iconCorners[0]);
  const a = iconCorners[1].x - iconCorners[0].x;
  const b = iconCorners[1].y - iconCorners[0].y;
  const c = iconCorners[3].x - iconCorners[0].x;
  const d = iconCorners[3].y - iconCorners[0].y;
  const labelPosition = logicalToProjected({
    space: "logical",
    x: cell.x + 0.5,
    y: cell.y + 0.5,
  });

  return {
    topFace,
    positiveYFace,
    positiveXFace,
    iconTransform: `matrix(${a} ${b} ${c} ${d} ${iconOrigin.x} ${iconOrigin.y})`,
    labelPosition,
    label: `(${cell.x},${cell.y})`,
  };
}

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
