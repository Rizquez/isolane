import type {
  Cell,
  LogicalPoint,
  LogicalRectangle,
  LogicalRectangleCorners,
  ProjectedPoint,
  ProjectedRectangleCorners,
} from './types.ts';
import { PROJECTION_X, PROJECTION_Y } from './constants.ts';

export function logicalToProjected(point: LogicalPoint): ProjectedPoint {
  return {
    space: 'projected',
    x: PROJECTION_X * (point.x - point.y),
    y: PROJECTION_Y * (point.x + point.y),
  };
}

export function projectedToLogical(point: ProjectedPoint): LogicalPoint {
  return {
    space: 'logical',
    x: (point.x / PROJECTION_X + point.y / PROJECTION_Y) / 2,
    y: (point.y / PROJECTION_Y - point.x / PROJECTION_X) / 2,
  };
}

export function getCell(point: LogicalPoint): Cell {
  return {
    x: Math.floor(point.x),
    y: Math.floor(point.y),
  };
}

export function getRectangleCorners(
  rectangle: LogicalRectangle,
  inset = 0,
): LogicalRectangleCorners {
  const { position, width, depth } = rectangle;
  if (
    ![position.x, position.y, width, depth, inset].every(Number.isFinite) ||
    width <= 0 ||
    depth <= 0 ||
    inset >= Math.min(width, depth) / 2
  ) {
    throw new RangeError(
      'Rectangle position, dimensions and inset must be finite; ' +
        'dimensions must be positive and inset smaller than half the shortest side.',
    );
  }

  const minX = position.x + inset;
  const minY = position.y + inset;
  const maxX = position.x + width - inset;
  const maxY = position.y + depth - inset;
  if (
    ![minX, minY, maxX, maxY].every(Number.isFinite) ||
    minX >= maxX ||
    minY >= maxY
  ) {
    throw new RangeError(
      'Rectangle corners must be finite and non-degenerate.',
    );
  }

  return [
    {
      space: 'logical',
      x: minX,
      y: minY,
    },
    {
      space: 'logical',
      x: maxX,
      y: minY,
    },
    {
      space: 'logical',
      x: maxX,
      y: maxY,
    },
    {
      space: 'logical',
      x: minX,
      y: maxY,
    },
  ];
}

function projectRectangleCorners(
  corners: LogicalRectangleCorners,
): ProjectedRectangleCorners {
  const projected: ProjectedRectangleCorners = [
    logicalToProjected(corners[0]),
    logicalToProjected(corners[1]),
    logicalToProjected(corners[2]),
    logicalToProjected(corners[3]),
  ];
  if (
    projected.some(
      (point) => !Number.isFinite(point.x) || !Number.isFinite(point.y),
    )
  ) {
    throw new RangeError('Projected rectangle corners must be finite.');
  }
  return projected;
}

export function getProjectedRectangleCorners(
  rectangle: LogicalRectangle,
  inset = 0,
): ProjectedRectangleCorners {
  return projectRectangleCorners(getRectangleCorners(rectangle, inset));
}

export function getCellCorners(cell: Cell, inset = 0): LogicalRectangleCorners {
  return getRectangleCorners(
    {
      position: {
        space: 'logical',
        x: cell.x,
        y: cell.y,
      },
      width: 1,
      depth: 1,
    },
    inset,
  );
}

export function getProjectedCellCorners(
  cell: Cell,
  inset = 0,
): ProjectedRectangleCorners {
  return projectRectangleCorners(getCellCorners(cell, inset));
}
