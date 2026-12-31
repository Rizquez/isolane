import type { SurfaceEditCursor } from '@/ui/pages/Editor/scene/types';
import type { ClientPosition } from '@/ui/pages/Editor/scene/types';
import {
  clientToScreen,
  isInsideViewport,
} from '@/ui/pages/Editor/scene/navigation';

export function getViewportPoint(
  position: ClientPosition,
  bounds: Pick<DOMRectReadOnly, 'left' | 'top'>,
) {
  return clientToScreen(
    position.clientX,
    position.clientY,
    bounds.left,
    bounds.top,
  );
}

export function isClientInsideElement(
  position: ClientPosition,
  element: HTMLElement | null,
): boolean {
  const bounds = element?.getBoundingClientRect();
  return (
    !!bounds && isInsideViewport(getViewportPoint(position, bounds), bounds)
  );
}

export function isInteractiveTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest(
      'input, textarea, select, button, a[href], [contenteditable]:not([contenteditable="false"]), [role="button"], [role="textbox"]',
    )
  );
}

export function isCreationToolTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest('button[data-resource-button], button[data-surface-tool]')
  );
}

export function updateSurfaceCursor(
  container: HTMLElement | null,
  cursor: SurfaceEditCursor,
): void {
  if (!container) return;
  if (cursor === null) container.removeAttribute('data-surface-cursor');
  else container.setAttribute('data-surface-cursor', cursor);
}

export function releaseCapturedPointer(
  owner: HTMLElement | null,
  pointerId: number | undefined,
): void {
  if (owner && pointerId !== undefined && owner.hasPointerCapture(pointerId))
    owner.releasePointerCapture(pointerId);
}
