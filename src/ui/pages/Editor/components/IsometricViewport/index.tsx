import type { IsometricViewportProps } from './types';
import { useId } from 'react';
import { ViewportFeedback } from './Feedback';
import { ViewportScene } from './Scene';
import './styles.css';

export function IsometricViewport(props: IsometricViewportProps) {
  const {
    preparation,
    navigation,
    isPanning,
    isMoving,
    invalidDestination,
    surfaceCreationActive,
    insertionActive,
    surfaceEditMode,
    onPointerDown,
    onPointerEnter,
    onPointerLeave,
  } = props;
  const { containerRef, size } = navigation;
  const patternId = useId();
  const instructionsId = useId();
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
      <ViewportFeedback {...props} />
      {preparation.status === 'ready' && size.width > 0 && size.height > 0 && (
        <ViewportScene {...props} patternId={patternId} />
      )}
    </div>
  );
}
