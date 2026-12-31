import { screenToLogical } from '@/core/camera/domain';
import type { Camera, ViewportSize } from '@/core/camera/types';
import { getCell, getProjectedCellCorners } from '@/core/geometry/domain';
import type {
  Cell,
  ProjectedRectangleCorners,
  ScreenPoint,
} from '@/core/geometry/types';
import type {
  FlatIconGraphic,
  IsometricResourceGraphic,
} from '@/ui/pages/Editor/assets/types';
import { invalidGraphicFields } from '@/ui/pages/Editor/assets/validation';
import { compareCellDepth, prepareGraphicAtCell } from './graphics';
import { isInsideViewport } from './navigation';
import type {
  InsertionDrawing,
  InsertionPreview,
  PreparedPlacement,
} from './types';

export function getInsertionCell(
  point: ScreenPoint,
  camera: Camera,
  size: ViewportSize,
): Cell | null {
  if (!isInsideViewport(point, size)) return null;
  const cell = getCell(screenToLogical(point, camera, size));
  return Number.isSafeInteger(cell.x) && Number.isSafeInteger(cell.y)
    ? cell
    : null;
}

export function prepareInsertionPreview(
  resourceId: string,
  definition: IsometricResourceGraphic | FlatIconGraphic | undefined,
  cell: Cell | null,
  previous: InsertionPreview | null = null,
): InsertionPreview {
  if (
    previous?.resourceId === resourceId &&
    previous.definition === definition &&
    previous.cell?.x === cell?.x &&
    previous.cell?.y === cell?.y
  )
    return previous;
  const source = { resourceId, definition, cell };
  if (!definition)
    return {
      ...source,
      status: 'invalid',
      message: 'The resource has no graphic representation.',
    };
  const fields = invalidGraphicFields(definition);
  if (fields.length)
    return {
      ...source,
      status: 'invalid',
      message: `Invalid graphic definition: ${fields.join(', ')}.`,
    };
  if (!cell || !Number.isSafeInteger(cell.x) || !Number.isSafeInteger(cell.y))
    return {
      ...source,
      status: 'invalid',
      message: 'The destination cell is invalid.',
    };
  let cellCorners: ProjectedRectangleCorners;
  try {
    cellCorners = getProjectedCellCorners(cell);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { ...source, status: 'invalid', message: error.message };
  }
  const result = prepareGraphicAtCell(definition, cell);
  return result.status === 'ready'
    ? { ...source, cell, cellCorners, status: 'ready', graphic: result.graphic }
    : { ...source, status: 'invalid', message: result.message };
}

export function interleaveInsertionPreview(
  placements: readonly PreparedPlacement[],
  preview: InsertionPreview | null,
): readonly (PreparedPlacement | InsertionDrawing)[] {
  if (preview?.status !== 'ready') return placements;
  const index = placements.findIndex(
    (entry) => compareCellDepth(entry.placement.cell, preview.cell) > 0,
  );
  const insertionIndex = index < 0 ? placements.length : index;
  return [
    ...placements.slice(0, insertionIndex),
    { kind: 'insertion', preview },
    ...placements.slice(insertionIndex),
  ];
}
