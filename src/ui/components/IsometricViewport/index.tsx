import { useId, useMemo } from "react";
import { TILE_HEIGHT, TILE_WIDTH } from "@/core/geometry/constants.ts";
import { useIsometricViewport } from "./hooks/useIsometricViewport";
import { useViewportInteraction } from "./hooks/useViewportInteraction";
import { getSupportOutline } from "./selection";
import type { IsometricViewportProps } from "./types";
import {
  prepareViewport,
  serializeCameraTransform,
  serializeSvgPoints,
} from "./utils.ts";
import "./styles.css";

export function IsometricViewport({
  document,
  activeViewId,
  graphicCatalog,
  selectedPlacementId,
  onSelectionChange,
  onPlacementMove,
}: IsometricViewportProps) {
  const patternId = useId();
  const instructionsId = useId();
  const preparation = useMemo(
    () => prepareViewport(document, activeViewId, graphicCatalog),
    [document, activeViewId, graphicCatalog],
  );
  const navigation = useIsometricViewport();
  const {
    containerRef,
    camera,
    size,
    hoveredCell,
    cameraTransform,
    highlightCorners,
  } = navigation;
  const {
    placements,
    selectedPlacement,
    selectedCellCorners,
    isPanning,
    isMoving,
    invalidDestination,
    onPointerDown,
    onPointerMove,
    onPointerEnter,
    onPointerUp,
    onPointerCancel,
    onPointerLeave,
    onKeyDown,
  } = useViewportInteraction({
    document,
    activeViewId,
    graphicCatalog,
    preparation,
    selectedPlacementId,
    onSelectionChange,
    onPlacementMove,
    navigation,
  });
  const isHoveringSelectedCell =
    selectedPlacement !== null &&
    hoveredCell?.x === selectedPlacement.placement.cell.x &&
    hoveredCell?.y === selectedPlacement.placement.cell.y;
  const cameraTransformSerialized = serializeCameraTransform(cameraTransform);

  return (
    <div
      ref={containerRef}
      className={`isometric-viewport${isPanning ? " is-panning" : ""}${isMoving ? " is-moving" : ""}${invalidDestination ? " has-invalid-destination" : ""}`}
      role="region"
      aria-label="Espacio de trabajo isométrico"
      aria-describedby={instructionsId}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerEnter={onPointerEnter}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onPointerCancel}
      onPointerLeave={onPointerLeave}
    >
      <span id={instructionsId} className="viewport-instructions">
        Pulsa un elemento para seleccionarlo o arrástralo para moverlo entre
        celdas. Arrastra el fondo para desplazar la cámara y usa la rueda para
        acercar o alejar. Escape cancela el movimiento y limpia la selección.
      </span>
      <span
        className="viewport-selection-status"
        role="status"
        aria-atomic="true"
      >
        {invalidDestination
          ? "Destino inválido. El movimiento no se confirmará."
          : isMoving && selectedPlacement
            ? `Moviendo: ${selectedPlacement.element.name} a ${selectedPlacement.layout.label}.`
            : selectedPlacement
              ? `Seleccionado: ${selectedPlacement.element.name} ${selectedPlacement.layout.label}. Colocación ${selectedPlacement.placement.id}.`
              : "Sin selección."}
      </span>
      {preparation.status !== "ready" && (
        <div className="viewport-diagnostics" role="alert">
          <p>No se puede representar la vista.</p>
          {preparation.status === "missing-view" ? (
            <p>Vista inexistente: {preparation.viewId}</p>
          ) : (
            <ul>
              {preparation.issues.map((issue) => (
                <li
                  key={JSON.stringify([
                    issue.code,
                    issue.path,
                    "placementId" in issue ? issue.placementId : "",
                  ])}
                >
                  <strong>{issue.code}</strong>: {issue.path}
                  {"placementId" in issue && (
                    <>
                      {" "}
                      — Colocación {issue.placementId}, recurso{" "}
                      {issue.resourceId}.
                    </>
                  )}
                  {"targetId" in issue && <> — {issue.targetId}.</>}
                  {"message" in issue && <> {issue.message}</>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {preparation.status === "ready" && size.width > 0 && size.height > 0 && (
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
                className="viewport-surface"
                points={points}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {selectedCellCorners && (
              <polygon
                className="viewport-selected-cell"
                points={serializeSvgPoints(selectedCellCorners)}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            )}
            {!isMoving && highlightCorners && (
              <polygon
                className={`viewport-cell-highlight${isHoveringSelectedCell ? " is-selected" : ""}`}
                points={serializeSvgPoints(highlightCorners)}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {placements.map((entry) => (
              <g
                key={entry.placement.id}
                role="img"
                aria-label={`${entry.element.name} ${entry.layout.label}`}
                className={
                  entry.kind === "flat-icon"
                    ? "viewport-fixed-support"
                    : undefined
                }
              >
                <title>{`${entry.element.name} ${entry.layout.label}`}</title>
                {entry.kind === "isometric" ? (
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
                )}
                {entry.placement.id === selectedPlacement?.placement.id &&
                  (entry.kind === "isometric" ? (
                    <rect
                      className="viewport-selection-frame"
                      x={entry.hitBounds.x}
                      y={entry.hitBounds.y}
                      width={entry.hitBounds.width}
                      height={entry.hitBounds.height}
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />
                  ) : (
                    <polygon
                      className="viewport-selection-frame"
                      points={serializeSvgPoints(
                        getSupportOutline(entry.layout),
                      )}
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />
                  ))}
              </g>
            ))}
            {placements.map((entry) => (
              <text
                key={entry.placement.id}
                className="viewport-coordinate-label"
                x={entry.layout.labelPosition.x}
                y={entry.layout.labelPosition.y}
              >
                {entry.layout.label}
              </text>
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}
