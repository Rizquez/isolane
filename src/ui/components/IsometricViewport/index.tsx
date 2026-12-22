import { useId } from 'react';
import { projectedToScreen } from '@/core/camera/domain';
import type { Camera, ViewportSize } from '@/core/camera/types';
import { TILE_HEIGHT, TILE_WIDTH } from '@/core/geometry/constants.ts';
import type { Cell } from '@/core/geometry/types';
import { interleaveInsertionPreview } from './insertion';
import { SURFACE_HANDLE_SIZE } from './constants';
import type {
  IsometricViewportProps,
  PreparedGraphic,
  PreparedSurface,
  ViewportPreparation,
} from './types';
import { serializeCameraTransform, serializeSvgPoints } from './graphics';
import './styles.css';

function renderSurfaceName(
  entry: PreparedSurface,
  camera: Camera,
  size: ViewportSize,
) {
  if (entry.groupName === null) return null;
  const point = projectedToScreen(entry.corners[0], camera, size);
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  return (
    <text
      key={entry.surface.id}
      className="viewport-surface-name"
      x={point.x}
      y={point.y - 8}
      textAnchor="middle"
    >
      {entry.groupName}
    </text>
  );
}

function formatCellCoordinates(cell: Cell): string {
  return `(${cell.x},${cell.y})`;
}

function renderResourceGraphic(entry: PreparedGraphic) {
  return entry.kind === 'isometric' ? (
    <image
      href={entry.graphic.href}
      x={entry.layout.x}
      y={entry.layout.y}
      width={entry.layout.width}
      height={entry.layout.height}
      preserveAspectRatio="xMidYMid meet"
    />
  ) : (
    <>
      <polygon
        className="viewport-support-face viewport-support-side-left"
        points={serializeSvgPoints(entry.layout.positiveYFace)}
        vectorEffect="non-scaling-stroke"
      />
      <polygon
        className="viewport-support-face viewport-support-side-right"
        points={serializeSvgPoints(entry.layout.positiveXFace)}
        vectorEffect="non-scaling-stroke"
      />
      <polygon
        className="viewport-support-face viewport-support-top"
        points={serializeSvgPoints(entry.layout.topFace)}
        vectorEffect="non-scaling-stroke"
      />
      <image
        href={entry.graphic.href}
        x={0}
        y={0}
        width={1}
        height={1}
        preserveAspectRatio="xMidYMid meet"
        transform={entry.layout.iconTransform}
      />
    </>
  );
}

function getViewportStatusMessage(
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

function renderViewportDiagnostics(preparation: ViewportPreparation) {
  return (
    preparation.status !== 'ready' && (
      <div className="viewport-diagnostics" role="alert">
        <p>Cannot render the view.</p>
        {preparation.status === 'missing-view' ? (
          <p>View not found: {preparation.viewId}</p>
        ) : (
          <ul>
            {preparation.issues.map((issue) => (
              <li
                key={JSON.stringify([
                  issue.code,
                  issue.path,
                  'placementId' in issue ? issue.placementId : '',
                ])}
              >
                <strong>{issue.code}</strong>: {issue.path}
                {'placementId' in issue && (
                  <>
                    {' '}
                    — Placement {issue.placementId}, resource {issue.resourceId}
                    .
                  </>
                )}
                {'targetId' in issue && <> — {issue.targetId}.</>}
                {'message' in issue && <> {issue.message}</>}
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  );
}

export function IsometricViewport({
  preparation,
  navigation,
  placements,
  surfaces,
  surfaceHandles,
  surfaceEditMode,
  selectedPlacement,
  selectedSurface,
  selectedCellCorners,
  isPanning,
  isMoving,
  invalidDestination,
  surfaceCreationActive,
  surfacePreview,
  insertionActive,
  insertionPreview,
  onPointerDown,
  onPointerEnter,
  onPointerLeave,
}: IsometricViewportProps) {
  const patternId = useId();
  const instructionsId = useId();
  const {
    containerRef,
    camera,
    size,
    hoveredCell,
    cameraTransform,
    highlightCorners,
  } = navigation;
  const isHoveringSelectedCell =
    selectedPlacement !== null &&
    hoveredCell?.x === selectedPlacement.placement.cell.x &&
    hoveredCell?.y === selectedPlacement.placement.cell.y;
  const cameraTransformSerialized = serializeCameraTransform(cameraTransform);
  const drawings = interleaveInsertionPreview(placements, insertionPreview);
  return (
    <div
      ref={containerRef}
      className={`isometric-viewport${isPanning ? ' is-panning' : ''}${isMoving ? ' is-moving' : ''}${surfaceCreationActive ? ' is-drawing-surface' : ''}${insertionActive ? ' is-inserting' : ''}${invalidDestination ? ' has-invalid-destination' : ''}`}
      data-surface-edit={surfaceEditMode ?? undefined}
      role="region"
      aria-label="Isometric workspace"
      aria-describedby={instructionsId}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <span id={instructionsId} className="viewport-instructions">
        Activate Add surface and drag across cells to draw a surface. A click
        alone does not create one. Escape cancels the active tool and keeps the
        previous selection. Click an element to select it or drag it to move it
        between cells. Click a free area of a surface to select it. Click the
        background to clear the selection. Activate a resource in the panel and
        click a cell, or drag it from the panel. The contextual Remove button,
        Delete or Backspace remove only the selected placement or surface. Drag
        unselected surfaces or the background to pan when Add surface is
        inactive. Drag a free area of the selected whole-cell surface to move
        only that surface. Drag one of its four corner controls to resize it,
        keeping the opposite corner fixed. Escape during a surface edit cancels
        it and keeps the selection. Use the wheel to zoom. With no creation tool
        or surface edit active, Escape cancels movement and clears the
        selection.
      </span>
      <span
        className="viewport-selection-status"
        role="status"
        aria-atomic="true"
      >
        {getViewportStatusMessage(
          insertionActive,
          invalidDestination,
          isMoving,
          selectedPlacement,
          selectedSurface,
          surfaceCreationActive,
          surfaceEditMode,
        )}
      </span>
      {renderViewportDiagnostics(preparation)}
      {preparation.status === 'ready' && size.width > 0 && size.height > 0 && (
        <svg
          viewBox={`0 0 ${size.width} ${size.height}`}
          preserveAspectRatio="none"
        >
          <defs>
            <pattern
              id={patternId}
              patternUnits="userSpaceOnUse"
              width={TILE_WIDTH}
              height={TILE_HEIGHT}
              patternTransform={cameraTransformSerialized}
            >
              <path
                className="viewport-grid"
                strokeWidth={1 / camera.zoom}
                d={`M 0 0 L ${TILE_WIDTH} ${TILE_HEIGHT} M 0 ${TILE_HEIGHT} L ${TILE_WIDTH} 0`}
              />
            </pattern>
          </defs>
          <rect
            width={size.width}
            height={size.height}
            fill={`url(#${patternId})`}
          />
          <g transform={cameraTransformSerialized} pointerEvents="none">
            {surfaces.map(({ surface, points }) => (
              <polygon
                key={surface.id}
                className={`viewport-surface${selectedSurface?.surface.id === surface.id ? ' is-selected' : ''}`}
                points={points}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {surfacePreview?.status === 'ready' && (
              <polygon
                className="viewport-surface viewport-surface-preview"
                points={surfacePreview.points}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
                aria-hidden="true"
              />
            )}
            {insertionPreview?.status === 'ready' && (
              <polygon
                className="viewport-insertion-cell"
                points={serializeSvgPoints(insertionPreview.cellCorners)}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {selectedCellCorners && (
              <polygon
                className="viewport-selected-cell"
                points={serializeSvgPoints(selectedCellCorners)}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            )}
            {!isMoving &&
              !surfaceEditMode &&
              !insertionActive &&
              !surfaceCreationActive &&
              highlightCorners && (
                <polygon
                  className={`viewport-cell-highlight${isHoveringSelectedCell ? ' is-selected' : ''}`}
                  points={serializeSvgPoints(highlightCorners)}
                  vectorEffect="non-scaling-stroke"
                />
              )}
            {drawings.map((entry) =>
              entry.kind === 'insertion' ? (
                <g
                  key={JSON.stringify(['insertion'])}
                  className="viewport-insertion-preview"
                  aria-hidden="true"
                >
                  {renderResourceGraphic(entry.preview.graphic)}
                </g>
              ) : (
                <g
                  key={JSON.stringify(['placement', entry.placement.id])}
                  role="img"
                  aria-label={`${entry.element.name} ${formatCellCoordinates(entry.placement.cell)}`}
                >
                  {renderResourceGraphic(entry)}
                </g>
              ),
            )}
          </g>
          <g className="viewport-surface-names" pointerEvents="none">
            {surfaces.map((entry) => renderSurfaceName(entry, camera, size))}
          </g>
          <g
            className="viewport-surface-handles"
            pointerEvents="none"
            aria-hidden="true"
          >
            {surfaceHandles.map((handle) => (
              <rect
                key={handle.corner}
                className="viewport-surface-handle"
                data-corner={handle.corner}
                x={handle.point.x - SURFACE_HANDLE_SIZE / 2}
                y={handle.point.y - SURFACE_HANDLE_SIZE / 2}
                width={SURFACE_HANDLE_SIZE}
                height={SURFACE_HANDLE_SIZE}
              />
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}
