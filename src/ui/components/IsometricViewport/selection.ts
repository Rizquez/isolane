import { screenToProjected } from "@/core/camera/domain";
import type { Camera, ViewportSize } from "@/core/camera/types";
import type { ProjectedPoint, ScreenPoint } from "@/core/geometry/types";
import type { IsometricResourceGraphic } from "@/ui/resources/types";
import { HIT_BOUNDARY_TOLERANCE, PAN_THRESHOLD } from "./constants";
import type {
  ClientPosition,
  FixedSupportLayout,
  IsometricResourceLayout,
  PanGesture,
  PreparedPlacement,
  ProjectedHitBounds,
  SelectionScope,
  ViewportPreparation,
} from "./types";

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

export function getSupportOutline(
  layout: FixedSupportLayout,
): readonly ProjectedPoint[] {
  // Exterior of the union; all six points reuse the existing shared vertices.
  return [
    layout.topFace[0],
    layout.topFace[1],
    layout.positiveXFace[2],
    layout.positiveXFace[3],
    layout.positiveYFace[3],
    layout.topFace[3],
  ];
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
    // Divide the cross product by edge length: tolerance is a distance.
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
    if (entry.kind === "isometric") {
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

export function resolveSelectedPlacement(
  preparation: ViewportPreparation,
  selectedPlacementId: string | null,
): PreparedPlacement | null {
  return preparation.status === "ready" && selectedPlacementId !== null
    ? (preparation.placements.find(
        (entry) => entry.placement.id === selectedPlacementId,
      ) ?? null)
    : null;
}

export function resolveSelectionId(
  preparation: ViewportPreparation,
  selectedPlacementId: string | null,
  previousScope: SelectionScope,
  scope: SelectionScope,
): string | null {
  if (
    previousScope.documentId !== scope.documentId ||
    previousScope.viewId !== scope.viewId
  )
    return null;
  return (
    resolveSelectedPlacement(preparation, selectedPlacementId)?.placement.id ??
    null
  );
}

export function advancePanGesture(
  gesture: PanGesture,
  position: ClientPosition,
) {
  const isPanning =
    gesture.isPanning ||
    Math.hypot(
      position.clientX - gesture.start.clientX,
      position.clientY - gesture.start.clientY,
    ) >= PAN_THRESHOLD;
  const previous = gesture.isPanning ? gesture.previous : gesture.start;
  return {
    gesture: { ...gesture, previous: position, isPanning },
    deltaX: isPanning ? position.clientX - previous.clientX : 0,
    deltaY: isPanning ? position.clientY - previous.clientY : 0,
  };
}

export function getGestureClickPoint(
  gesture: PanGesture | null,
  point: ScreenPoint,
  size: ViewportSize,
): ScreenPoint | null {
  return gesture !== null &&
    !gesture.isPanning &&
    !gesture.clickCancelled &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= 0 &&
    point.y >= 0 &&
    point.x < size.width &&
    point.y < size.height
    ? point
    : null;
}
