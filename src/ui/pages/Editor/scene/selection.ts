import { screenToLogical, screenToProjected } from '@/core/camera/domain';
import type { Camera, ViewportSize } from '@/core/camera/types';
import type {
  LogicalPoint,
  ProjectedPoint,
  ScreenPoint,
} from '@/core/geometry/types';
import type { IsometricResourceGraphic } from '@/ui/pages/Editor/assets/types';
import { HIT_BOUNDARY_TOLERANCE } from './constants';
import type {
  EditorSelection,
  FixedSupportLayout,
  IsometricResourceLayout,
  PreparedPlacement,
  PreparedSurface,
  ProjectedHitBounds,
  SelectionScope,
  ViewportGesture,
  ViewportPreparation,
} from './types';

import { isInsideViewport } from './navigation';

// Logical distance only; placement hit tolerance remains in projected units.
const SURFACE_HIT_BOUNDARY_TOLERANCE = 1e-9;

export function getIsometricHitBounds(
  graphic: IsometricResourceGraphic,
  layout: IsometricResourceLayout,
): ProjectedHitBounds {
  const bounds = graphic.approximateHitBounds;
  const x = layout.x + bounds.x * layout.scale;
  const y = layout.y + bounds.y * layout.scale;
  const right = layout.x + (bounds.x + bounds.width) * layout.scale;
  const bottom = layout.y + (bounds.y + bounds.height) * layout.scale;
  return { x, y, width: right - x, height: bottom - y };
}

export function isUsableHitBounds(bounds: ProjectedHitBounds): boolean {
  const right = bounds.x + bounds.width;
  const bottom = bounds.y + bounds.height;
  return (
    [bounds.x, bounds.y, bounds.width, bounds.height, right, bottom].every(
      Number.isFinite,
    ) &&
    bounds.width > 0 &&
    bounds.height > 0 &&
    right > bounds.x &&
    bottom > bounds.y
  );
}

function isUsableFace(corners: readonly ProjectedPoint[]): boolean {
  const origin = corners[0];
  if (
    !origin ||
    !corners.every(
      (point) => Number.isFinite(point.x) && Number.isFinite(point.y),
    )
  )
    return false;
  let twiceArea = 0;
  for (let index = 1; index < corners.length - 1; index += 1) {
    const first = corners[index];
    const second = corners[index + 1];
    twiceArea +=
      (first.x - origin.x) * (second.y - origin.y) -
      (first.y - origin.y) * (second.x - origin.x);
  }
  return Number.isFinite(twiceArea) && twiceArea !== 0;
}

export function hasUsableSupportFaces(layout: FixedSupportLayout): boolean {
  return [layout.topFace, layout.positiveXFace, layout.positiveYFace].every(
    isUsableFace,
  );
}

function containsPoint(
  corners: readonly ProjectedPoint[],
  point: ProjectedPoint,
): boolean {
  if (!isUsableFace(corners)) return false;
  let positive = false;
  let negative = false;
  for (let index = 0; index < corners.length; index += 1) {
    const from = corners[index];
    const to = corners[(index + 1) % corners.length];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) continue;
    // Divide the cross product by edge length: tolerance is a distance
    const distance =
      (dx * (point.y - from.y) - dy * (point.x - from.x)) / length;
    if (distance > HIT_BOUNDARY_TOLERANCE) positive = true;
    if (distance < -HIT_BOUNDARY_TOLERANCE) negative = true;
    if (positive && negative) return false;
  }
  return true;
}

export function hitTestPlacement(
  point: ProjectedPoint,
  placements: readonly PreparedPlacement[],
): string | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  for (let index = placements.length - 1; index >= 0; index -= 1) {
    const entry = placements[index];
    if (entry.kind === 'isometric') {
      const bounds = entry.hitBounds;
      if (
        isUsableHitBounds(bounds) &&
        point.x >= bounds.x - HIT_BOUNDARY_TOLERANCE &&
        point.x <= bounds.x + bounds.width + HIT_BOUNDARY_TOLERANCE &&
        point.y >= bounds.y - HIT_BOUNDARY_TOLERANCE &&
        point.y <= bounds.y + bounds.height + HIT_BOUNDARY_TOLERANCE
      )
        return entry.placement.id;
    } else if (
      [
        entry.layout.topFace,
        entry.layout.positiveXFace,
        entry.layout.positiveYFace,
      ].some((face) => containsPoint(face, point))
    ) {
      return entry.placement.id;
    }
  }
  return null;
}

export function hitTestPlacementAtScreenPoint(
  point: ScreenPoint,
  camera: Camera,
  size: ViewportSize,
  placements: readonly PreparedPlacement[],
): string | null {
  if (
    point.x < 0 ||
    point.y < 0 ||
    point.x >= size.width ||
    point.y >= size.height
  )
    return null;
  return hitTestPlacement(screenToProjected(point, camera, size), placements);
}

export function hitTestSurface(
  point: LogicalPoint,
  surfaces: readonly PreparedSurface[],
): string | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  for (let index = surfaces.length - 1; index >= 0; index -= 1) {
    const { surface } = surfaces[index];
    const { position, width, depth } = surface.rectangle;
    if (
      point.x >= position.x - SURFACE_HIT_BOUNDARY_TOLERANCE &&
      point.x <= position.x + width + SURFACE_HIT_BOUNDARY_TOLERANCE &&
      point.y >= position.y - SURFACE_HIT_BOUNDARY_TOLERANCE &&
      point.y <= position.y + depth + SURFACE_HIT_BOUNDARY_TOLERANCE
    )
      return surface.id;
  }
  return null;
}

export function hitTestTargetAtScreenPoint(
  point: ScreenPoint,
  camera: Camera,
  size: ViewportSize,
  preparation: ViewportPreparation,
): ViewportGesture['target'] {
  if (preparation.status !== 'ready' || !isInsideViewport(point, size))
    return null;
  const placementId = hitTestPlacementAtScreenPoint(
    point,
    camera,
    size,
    preparation.placements,
  );
  if (placementId !== null)
    return (
      preparation.placements.find(
        (entry) => entry.placement.id === placementId,
      ) ?? null
    );
  const surfaceId = hitTestSurface(
    screenToLogical(point, camera, size),
    preparation.surfaces,
  );
  return (
    preparation.surfaces.find((entry) => entry.surface.id === surfaceId) ?? null
  );
}

export function isSameSelection(
  first: EditorSelection,
  second: EditorSelection,
): boolean {
  if (first === second) return true;
  if (first === null || second === null) return false;
  if (first.kind === 'placement')
    return (
      second.kind === 'placement' && first.placementId === second.placementId
    );
  return second.kind === 'surface' && first.surfaceId === second.surfaceId;
}

export function resolveSelectedPlacement(
  preparation: ViewportPreparation,
  selection: EditorSelection,
): PreparedPlacement | null {
  return preparation.status === 'ready' && selection?.kind === 'placement'
    ? (preparation.placements.find(
        (entry) => entry.placement.id === selection.placementId,
      ) ?? null)
    : null;
}

export function resolveSelectedSurface(
  preparation: ViewportPreparation,
  selection: EditorSelection,
): PreparedSurface | null {
  return preparation.status === 'ready' && selection?.kind === 'surface'
    ? (preparation.surfaces.find(
        (entry) => entry.surface.id === selection.surfaceId,
      ) ?? null)
    : null;
}

export function resolveSelection(
  preparation: ViewportPreparation,
  selection: EditorSelection,
  previousScope: SelectionScope,
  scope: SelectionScope,
): EditorSelection {
  if (
    previousScope.documentId !== scope.documentId ||
    previousScope.viewId !== scope.viewId
  )
    return null;
  const exists =
    resolveSelectedPlacement(preparation, selection) !== null ||
    resolveSelectedSurface(preparation, selection) !== null;
  return exists ? selection : null;
}
