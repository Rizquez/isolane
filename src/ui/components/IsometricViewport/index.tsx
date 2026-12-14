import { Fragment, useId } from "react";
import { TILE_HEIGHT, TILE_WIDTH } from "@/core/geometry/constants.ts";
import { getProjectedRectangleCorners } from "@/core/geometry/domain.ts";
import {
  TEST_API_ICON_URL,
  TEST_FIXED_SUPPORT_CELL,
  TEST_ISOMETRIC_RESOURCES,
  TEST_SURFACE,
} from "./constants.ts";
import { useIsometricViewport } from "./hooks/useIsometricViewport";
import {
  getFixedSupportLayout,
  getTestResourceLayout,
  serializeCameraTransform,
  serializeSvgPoints,
} from "./utils.ts";
import "./styles.css";

const testSurfacePoints = serializeSvgPoints(
  getProjectedRectangleCorners(TEST_SURFACE),
);
const testResources = TEST_ISOMETRIC_RESOURCES.map(getTestResourceLayout);
const fixedSupport = getFixedSupportLayout(TEST_FIXED_SUPPORT_CELL);

export function IsometricViewport() {
  const patternId = useId();
  const {
    containerRef,
    camera,
    size,
    isPanning,
    cameraTransform,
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
              className="viewport-test-surface"
              points={testSurfacePoints}
              vectorEffect="non-scaling-stroke"
            />
            {highlightCorners && (
              <polygon
                className="viewport-cell-highlight"
                points={serializeSvgPoints(highlightCorners)}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {testResources.map((resource, index) => (
              <Fragment key={resource.href}>
                <image
                  href={resource.href}
                  x={resource.x}
                  y={resource.y}
                  width={resource.width}
                  height={resource.height}
                  preserveAspectRatio="xMidYMid meet"
                  role="img"
                  aria-label={`${resource.name} ${resource.label}`}
                >
                  <title>{`${resource.name} ${resource.label}`}</title>
                </image>
                {index === 0 && (
                  <g
                    className="viewport-fixed-support"
                    role="img"
                    aria-label={`API ${fixedSupport.label}`}
                  >
                    <title>{`API ${fixedSupport.label}`}</title>
                    <polygon
                      className="viewport-support-face viewport-support-side-left"
                      points={serializeSvgPoints(fixedSupport.positiveYFace)}
                      vectorEffect="non-scaling-stroke"
                    />
                    <polygon
                      className="viewport-support-face viewport-support-side-right"
                      points={serializeSvgPoints(fixedSupport.positiveXFace)}
                      vectorEffect="non-scaling-stroke"
                    />
                    <polygon
                      className="viewport-support-face viewport-support-top"
                      points={serializeSvgPoints(fixedSupport.topFace)}
                      vectorEffect="non-scaling-stroke"
                    />
                    <image
                      href={TEST_API_ICON_URL}
                      x={0}
                      y={0}
                      width={1}
                      height={1}
                      preserveAspectRatio="xMidYMid meet"
                      transform={fixedSupport.iconTransform}
                    >
                      <title>Icono API</title>
                    </image>
                  </g>
                )}
              </Fragment>
            ))}
            <text
              className="viewport-test-label"
              x={fixedSupport.labelPosition.x}
              y={fixedSupport.labelPosition.y}
            >
              {fixedSupport.label}
            </text>
            {testResources.map((resource) => (
              <text
                key={resource.href}
                className="viewport-test-label"
                x={resource.labelPosition.x}
                y={resource.labelPosition.y}
              >
                {resource.label}
              </text>
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}
