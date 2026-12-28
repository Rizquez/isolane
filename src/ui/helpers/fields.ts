import type { IsometricResourceGraphic, FlatIconGraphic } from '../assets/types';

export function invalidGraphicFields(
  graphic: IsometricResourceGraphic | FlatIconGraphic,
): string[] {
  const fields: string[] = [];
  if (graphic.href.trim().length === 0) fields.push('href');

  for (const dimension of ['originalWidth', 'originalHeight'] as const) {
    if (!Number.isFinite(graphic[dimension]) || graphic[dimension] <= 0) {
      fields.push(dimension);
    }
  }

  if (graphic.kind === 'isometric') {
    if (
      !Number.isFinite(graphic.approximateBaseWidth) ||
      graphic.approximateBaseWidth <= 0
    ) {
      fields.push('approximateBaseWidth');
    }

    if (!Number.isFinite(graphic.approximateAnchor.x)) {
      fields.push('approximateAnchor.x');
    }

    if (!Number.isFinite(graphic.approximateAnchor.y)) {
      fields.push('approximateAnchor.y');
    }

    const bounds = graphic.approximateHitBounds;

    if (!Number.isFinite(bounds.x) || bounds.x < 0) {
      fields.push('approximateHitBounds.x');
    }

    if (!Number.isFinite(bounds.y) || bounds.y < 0) {
      fields.push('approximateHitBounds.y');
    }

    if (!Number.isFinite(bounds.width) || bounds.width <= 0) {
      fields.push('approximateHitBounds.width');
    }

    if (!Number.isFinite(bounds.height) || bounds.height <= 0) {
      fields.push('approximateHitBounds.height');
    }

    if (
      !Number.isFinite(bounds.x + bounds.width) ||
      bounds.x + bounds.width > graphic.originalWidth
    ) {
      fields.push('approximateHitBounds.width');
    }

    if (
      !Number.isFinite(bounds.y + bounds.height) ||
      bounds.y + bounds.height > graphic.originalHeight
    ) {
      fields.push('approximateHitBounds.height');
    }
  }
  return fields;
}
