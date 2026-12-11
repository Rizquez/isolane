import { useId } from "react";
import { TILE_HEIGHT, TILE_WIDTH } from "@/core/geometry/constants.ts";
import { TEST_CELL } from "./constants.ts";
import { useIsometricViewport } from "./hooks/useIsometricViewport";
import { serializeCameraTransform, serializeSvgPoints } from "./utils.ts";
import "./styles.css";

export function IsometricViewport() {
  const patternId = useId();
  const {
    containerRef,
    camera,
    size,
    isPanning,
    cameraTransform,
    testElementCorners,
    testLabelPosition,
    highlightCorners,
    onPointerDown,
    onPointerMove,
    onPointerEnter,
    onPointerUp,
    onPointerCancel,
    onPointerLeave,
  } = useIsometricViewport();
  const cameraTransformSerialized = serializeCameraTransform(cameraTransform);

  return (
    <div
      ref={containerRef}
      className={`isometric-viewport${isPanning ? " is-panning" : ""}`}
      role="region"
      aria-label="Espacio de trabajo isométrico"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerEnter={onPointerEnter}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onPointerCancel}
      onPointerLeave={onPointerLeave}
    >
      {size.width > 0 && size.height > 0 && (
        <svg
          viewBox={`0 0 ${size.width} ${size.height}`}
          preserveAspectRatio="none"
        >
          <title>
            Drag to scroll and use the scroll wheel to zoom in or out
          </title>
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
            <polygon
              className="viewport-test-element"
              points={serializeSvgPoints(testElementCorners)}
              vectorEffect="non-scaling-stroke"
            />
            {highlightCorners && (
              <polygon
                className="viewport-cell-highlight"
                points={serializeSvgPoints(highlightCorners)}
                vectorEffect="non-scaling-stroke"
              />
            )}
            <text
              className="viewport-test-label"
              x={testLabelPosition.x}
              y={testLabelPosition.y}
            >
              {`(${TEST_CELL.x},${TEST_CELL.y})`}
            </text>
          </g>
        </svg>
      )}
    </div>
  );
}
