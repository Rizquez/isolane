import type { Cell } from '@/core/geometry/types';
import type { IsometricViewportProps } from './types';

export function formatCellCoordinates(cell: Cell): string {
  return `(${cell.x},${cell.y})`;
}

export function getViewportStatusMessage(
  insertionActive: boolean,
  invalidDestination: boolean,
  isMoving: boolean,
  selectedPlacement: IsometricViewportProps['selectedPlacement'],
  selectedSurface: IsometricViewportProps['selectedSurface'],
  surfaceCreationActive: boolean,
  surfaceEditMode: IsometricViewportProps['surfaceEditMode'],
): string {
  if (surfaceCreationActive)
    return invalidDestination
      ? 'Invalid surface destination. The surface will not be created.'
      : 'Surface creation mode active. Drag across cells to draw a surface. Escape cancels.';
  if (insertionActive) {
    if (invalidDestination) return 'Invalid insertion destination.';
    return 'Insertion mode active. Click a cell or cancel with Escape.';
  }
  if (surfaceEditMode)
    return invalidDestination
      ? 'Invalid surface destination. The edit will not be confirmed.'
      : surfaceEditMode === 'move'
        ? 'Moving selected surface. Escape cancels and keeps the selection.'
        : 'Resizing selected surface. Escape cancels and keeps the selection.';
  if (invalidDestination)
    return 'Invalid destination. The move will not be confirmed.';
  if (isMoving && selectedPlacement)
    return `Moving: ${selectedPlacement.element.name} to ${formatCellCoordinates(selectedPlacement.placement.cell)}.`;
  if (selectedPlacement)
    return `Selected: ${selectedPlacement.element.name} ${formatCellCoordinates(selectedPlacement.placement.cell)}. Placement ${selectedPlacement.placement.id}.`;
  if (selectedSurface)
    return `Selected surface: ${selectedSurface.surface.id}.`;
  return 'No selection.';
}
