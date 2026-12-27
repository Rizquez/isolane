import type { CameraTransform } from '@/core/camera/types.ts';
import type { ElementPlacement, ModelElement } from '@/core/diagram/types';
import {
  getProjectedCellCorners,
  logicalToProjected,
} from '@/core/geometry/domain.ts';
import type { Cell, ProjectedPoint } from '@/core/geometry/types.ts';
import type {
  FlatIconGraphic,
  IsometricResourceGraphic,
} from '@/ui/resources/types';
import {
  FIXED_SUPPORT_ICON_LOGICAL_MARGIN,
  FIXED_SUPPORT_LOGICAL_SIZE,
  FIXED_SUPPORT_PROJECTED_HEIGHT,
  ISOMETRIC_RESOURCE_MAX_VISUAL_HEIGHT,
  ISOMETRIC_RESOURCE_MAX_VISUAL_WIDTH,
  ISOMETRIC_RESOURCE_TARGET_BASE_WIDTH,
} from './constants.ts';
import type {
  FixedSupportFaceCorners,
  FixedSupportLayout,
  IsometricResourceLayout,
  PlacementPreparation,
  GraphicAtCellResult,
} from './types.ts';
import {
  getIsometricHitBounds,
  hasUsableSupportFaces,
  isUsableHitBounds,
} from './selection';

function elevateSupportPoint(point: ProjectedPoint): ProjectedPoint {
  return {
    ...point,
    y: point.y - FIXED_SUPPORT_PROJECTED_HEIGHT,
  };
}

function getFixedSupportGeometry(cell: Cell) {
  const inset = (1 - FIXED_SUPPORT_LOGICAL_SIZE) / 2;
  const baseCorners = getProjectedCellCorners(cell, inset);
  const topFace: FixedSupportFaceCorners = [
    elevateSupportPoint(baseCorners[0]),
    elevateSupportPoint(baseCorners[1]),
    elevateSupportPoint(baseCorners[2]),
    elevateSupportPoint(baseCorners[3]),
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
  const iconOrigin = elevateSupportPoint(iconCorners[0]);
  const a = iconCorners[1].x - iconCorners[0].x;
  const b = iconCorners[1].y - iconCorners[0].y;
  const c = iconCorners[3].x - iconCorners[0].x;
  const d = iconCorners[3].y - iconCorners[0].y;
  return {
    topFace,
    positiveYFace,
    positiveXFace,
    iconCoefficients: [a, b, c, d, iconOrigin.x, iconOrigin.y] as const,
  };
}

function serializeFixedSupportLayout(
  geometry: ReturnType<typeof getFixedSupportGeometry>,
): FixedSupportLayout {
  const { iconCoefficients, ...faces } = geometry;
  const [a, b, c, d, x, y] = iconCoefficients;
  return { ...faces, iconTransform: `matrix(${a} ${b} ${c} ${d} ${x} ${y})` };
}

function getIsometricResourceLayoutAtScale(
  graphic: IsometricResourceGraphic,
  cellCenter: ProjectedPoint,
  scale: number,
): IsometricResourceLayout {
  return {
    scale,
    x: cellCenter.x - graphic.approximateAnchor.x * scale,
    y: cellCenter.y - graphic.approximateAnchor.y * scale,
    width: graphic.originalWidth * scale,
    height: graphic.originalHeight * scale,
  };
}

function isFiniteIsometricLayout(layout: IsometricResourceLayout): boolean {
  return [layout.scale, layout.x, layout.y, layout.width, layout.height].every(
    Number.isFinite,
  );
}

export function getFixedSupportLayout(cell: Cell): FixedSupportLayout {
  return serializeFixedSupportLayout(getFixedSupportGeometry(cell));
}

export function getIsometricResourceLayout(
  graphic: IsometricResourceGraphic,
  cell: Cell,
): IsometricResourceLayout {
  const cellCenter = logicalToProjected({
    space: 'logical',
    x: cell.x + 0.5,
    y: cell.y + 0.5,
  });

  const baseScale =
    ISOMETRIC_RESOURCE_TARGET_BASE_WIDTH / graphic.approximateBaseWidth;

  const baseLayout = getIsometricResourceLayoutAtScale(
    graphic,
    cellCenter,
    baseScale,
  );

  // Keep the existing diagnostic for metadata that overflows at the base scale
  if (!isFiniteIsometricLayout(baseLayout)) return baseLayout;

  const { width, height } = graphic.approximateHitBounds;

  // Leave invalid bounds to the existing interaction-bounds validation
  if (![width, height].every((value) => Number.isFinite(value) && value > 0))
    return baseLayout;

  const scale = Math.min(
    baseScale,
    ISOMETRIC_RESOURCE_MAX_VISUAL_WIDTH / width,
    ISOMETRIC_RESOURCE_MAX_VISUAL_HEIGHT / height,
  );

  return scale === baseScale
    ? baseLayout
    : getIsometricResourceLayoutAtScale(graphic, cellCenter, scale);
}

export function compareCellDepth(a: Cell, b: Cell): number {
  const aDepth = BigInt(a.x) + BigInt(a.y);
  const bDepth = BigInt(b.x) + BigInt(b.y);
  if (aDepth !== bDepth) return aDepth < bDepth ? -1 : 1;
  return a.x < b.x ? -1 : a.x > b.x ? 1 : 0;
}

export function comparePlacementDepth(
  a: ElementPlacement,
  b: ElementPlacement,
): number {
  const depth = compareCellDepth(a.cell, b.cell);
  return depth || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * Renderer data only: no model or placement identities are fabricated.
 */
export function prepareGraphicAtCell(
  graphic: IsometricResourceGraphic | FlatIconGraphic,
  cell: Cell,
): GraphicAtCellResult {
  if (graphic.kind === 'isometric') {
    const layout = getIsometricResourceLayout(graphic, cell);
    if (!isFiniteIsometricLayout(layout))
      return {
        status: 'invalid-graphics',
        code: 'NON_FINITE_LAYOUT',
        message: 'The image produces non-finite coordinates or dimensions.',
      };
    const hitBounds = getIsometricHitBounds(graphic, layout);
    if (!isUsableHitBounds(hitBounds))
      return {
        status: 'invalid-graphics',
        code: 'INVALID_HIT_BOUNDS',
        message:
          'The projected interaction bounds must be finite and non-degenerate.',
      };
    return {
      status: 'ready',
      graphic: { kind: 'isometric', graphic, layout, hitBounds },
    };
  }
  let geometry: ReturnType<typeof getFixedSupportGeometry>;
  try {
    geometry = getFixedSupportGeometry(cell);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { status: 'geometry-error', message: error.message };
  }
  const values = [
    ...[
      geometry.topFace,
      geometry.positiveXFace,
      geometry.positiveYFace,
    ].flatMap((face) => face.flatMap((point) => [point.x, point.y])),
    ...geometry.iconCoefficients,
  ];
  if (!values.every(Number.isFinite))
    return {
      status: 'invalid-graphics',
      code: 'NON_FINITE_LAYOUT',
      message: 'The support produces non-finite results.',
    };
  const layout = serializeFixedSupportLayout(geometry);
  if (!hasUsableSupportFaces(layout))
    return {
      status: 'invalid-graphics',
      code: 'INVALID_HIT_BOUNDS',
      message:
        'The support interaction faces must be finite and non-degenerate.',
    };
  return { status: 'ready', graphic: { kind: 'flat-icon', graphic, layout } };
}

/**
 * Adds persistent identities and the original diagnostic paths to graphical data.
 */
export function preparePlacementGraphic(
  placement: ElementPlacement,
  element: ModelElement,
  graphic: IsometricResourceGraphic | FlatIconGraphic,
  path: string,
): PlacementPreparation {
  const result = prepareGraphicAtCell(graphic, placement.cell);
  if (result.status === 'ready')
    return {
      status: 'ready',
      entry: { ...result.graphic, placement, element },
    };
  if (result.status === 'geometry-error')
    return {
      status: 'geometry-error',
      issues: [
        {
          code: 'GEOMETRY_ERROR',
          path: `${path}.cell`,
          targetId: placement.id,
          message: result.message,
        },
      ],
    };
  const message =
    result.code === 'NON_FINITE_LAYOUT'
      ? graphic.kind === 'isometric'
        ? `The representation of ${element.resourceId} produces non-finite coordinates or dimensions.`
        : `The support for ${element.resourceId} produces non-finite results.`
      : result.message;
  return {
    status: 'invalid-graphics',
    issues: [
      {
        code: result.code,
        path,
        placementId: placement.id,
        resourceId: element.resourceId,
        message,
      },
    ],
  };
}

export function serializeSvgPoints(points: readonly ProjectedPoint[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(' ');
}

export function serializeCameraTransform(transform: CameraTransform): string {
  return `matrix(${transform.scale} 0 0 ${transform.scale} ${transform.translateX} ${transform.translateY})`;
}
