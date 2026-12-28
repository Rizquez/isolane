import {
  getCell,
  logicalToProjected,
  projectedToLogical,
} from '@/core/geometry/domain.ts';
import type {
  Cell,
  LogicalPoint,
  ProjectedPoint,
  ScreenPoint,
} from '@/core/geometry/types.ts';
import { MAX_ZOOM, MIN_ZOOM } from './constants.ts';
import type { Camera, CameraTransform, ViewportSize } from './types.ts';

export function projectedToScreen(
  point: ProjectedPoint,
  camera: Camera,
  size: ViewportSize,
): ScreenPoint {
  return {
    space: 'screen',
    x: size.width / 2 + camera.offsetX + camera.zoom * point.x,
    y: size.height / 2 + camera.offsetY + camera.zoom * point.y,
  };
}

export function screenToProjected(
  point: ScreenPoint,
  camera: Camera,
  size: ViewportSize,
): ProjectedPoint {
  return {
    space: 'projected',
    x: (point.x - size.width / 2 - camera.offsetX) / camera.zoom,
    y: (point.y - size.height / 2 - camera.offsetY) / camera.zoom,
  };
}

// It currently has no consumers in production, but it is part of Camera's coordinate
// conversion operations and has actual consumers in testing
export function logicalToScreen(
  point: LogicalPoint,
  camera: Camera,
  size: ViewportSize,
): ScreenPoint {
  return projectedToScreen(logicalToProjected(point), camera, size);
}

export function screenToLogical(
  point: ScreenPoint,
  camera: Camera,
  size: ViewportSize,
): LogicalPoint {
  return projectedToLogical(screenToProjected(point, camera, size));
}

export function getCellAtScreenPoint(
  point: ScreenPoint | null,
  camera: Camera,
  size: ViewportSize,
): Cell | null {
  if (
    !point ||
    point.x < 0 ||
    point.y < 0 ||
    point.x >= size.width ||
    point.y >= size.height
  ) {
    return null;
  }

  return getCell(screenToLogical(point, camera, size));
}

export function panCamera(
  camera: Camera,
  deltaX: number,
  deltaY: number,
): Camera {
  return {
    ...camera,
    offsetX: camera.offsetX + deltaX,
    offsetY: camera.offsetY + deltaY,
  };
}

export function zoomAtPoint(
  camera: Camera,
  pointer: ScreenPoint,
  size: ViewportSize,
  requestedZoom: number,
): Camera {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, requestedZoom));
  if (zoom === camera.zoom || Number.isNaN(zoom)) return camera;

  const anchor = screenToProjected(pointer, camera, size);
  return {
    zoom,
    offsetX: pointer.x - size.width / 2 - zoom * anchor.x,
    offsetY: pointer.y - size.height / 2 - zoom * anchor.y,
  };
}

export function getCameraTransform(
  camera: Camera,
  size: ViewportSize,
): CameraTransform {
  return {
    scale: camera.zoom,
    translateX: size.width / 2 + camera.offsetX,
    translateY: size.height / 2 + camera.offsetY,
  };
}
