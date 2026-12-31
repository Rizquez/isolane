import { projectedToScreen } from '@/core/camera/domain';
import type { Camera, ViewportSize } from '@/core/camera/types';
import { TILE_HEIGHT, TILE_WIDTH } from '@/core/geometry/constants';
import type { IsometricViewportProps } from './types';
import { SURFACE_HANDLE_SIZE } from '@/ui/pages/Editor/scene/constants';
import {
  serializeCameraTransform,
  serializeSvgPoints,
} from '@/ui/pages/Editor/scene/graphics';
import { interleaveInsertionPreview } from '@/ui/pages/Editor/scene/insertion';
import type {
  PreparedGraphic,
  PreparedSurface,
} from '@/ui/pages/Editor/scene/types';
import { formatCellCoordinates } from './presentation';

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

export function ViewportScene(
  props: IsometricViewportProps & { patternId: string },
) {
  const {
    patternId,
    placements,
    surfaces,
    surfaceHandles,
    surfacePreview,
    selectedSurface,
    selectedPlacement,
    insertionPreview,
    selectedCellCorners,
    isMoving,
    surfaceEditMode,
    insertionActive,
    surfaceCreationActive,
  } = props;
  const { camera, size, hoveredCell, cameraTransform, highlightCorners } =
    props.navigation;
  const isHoveringSelectedCell =
    selectedPlacement !== null &&
    hoveredCell?.x === selectedPlacement.placement.cell.x &&
    hoveredCell?.y === selectedPlacement.placement.cell.y;
  const cameraTransformSerialized = serializeCameraTransform(cameraTransform);
  const drawings = interleaveInsertionPreview(placements, insertionPreview);
  return (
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
      <g pointerEvents="none">
        {surfaces.map((entry) => renderSurfaceName(entry, camera, size))}
      </g>
      <g pointerEvents="none" aria-hidden="true">
        {surfaceHandles.map((handle) => (
          <rect
            key={handle.corner}
            className="viewport-surface-handle"
            x={handle.point.x - SURFACE_HANDLE_SIZE / 2}
            y={handle.point.y - SURFACE_HANDLE_SIZE / 2}
            width={SURFACE_HANDLE_SIZE}
            height={SURFACE_HANDLE_SIZE}
          />
        ))}
      </g>
    </svg>
  );
}
