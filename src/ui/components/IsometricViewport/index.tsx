import { useId } from 'react';
import { TILE_HEIGHT, TILE_WIDTH } from '@/core/geometry/constants.ts';
import type { Cell } from '@/core/geometry/types';
import { interleaveInsertionPreview } from './insertion';
import type {
  IsometricViewportProps,
  PreparedGraphic,
  ViewportPreparation,
} from './types';
import { serializeCameraTransform, serializeSvgPoints } from './graphics';
import './styles.css';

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
): string {
  if (insertionActive) {
    if (invalidDestination) return 'Invalid insertion destination.';
    return 'Insertion mode active. Click a cell or cancel with Escape.';
  }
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
  selectedPlacement,
  selectedSurface,
  selectedCellCorners,
  isPanning,
  isMoving,
  invalidDestination,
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
      className={`isometric-viewport${isPanning ? ' is-panning' : ''}${isMoving ? ' is-moving' : ''}${insertionActive ? ' is-inserting' : ''}${invalidDestination ? ' has-invalid-destination' : ''}`}
      role="region"
      aria-label="Isometric workspace"
      aria-describedby={instructionsId}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <span id={instructionsId} className="viewport-instructions">
        Click an element to select it or drag it to move it between cells. Click
        a free area of a surface to select it. Click the background to clear the
        selection. Activate a resource in the panel and click a cell, or drag it
        from the panel. Remove placement, Delete or Backspace remove only the
        selected placement. Drag surfaces or the background to pan and use the
        wheel to zoom in or out. Escape cancels movement and clears the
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
            {preparation.surfaces.map(({ surface, points }) => (
              <polygon
                key={surface.id}
                className={`viewport-surface${selectedSurface?.surface.id === surface.id ? ' is-selected' : ''}`}
                points={points}
                vectorEffect="non-scaling-stroke"
              />
            ))}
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
            {!isMoving && !insertionActive && highlightCorners && (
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
        </svg>
      )}
    </div>
  );
}
