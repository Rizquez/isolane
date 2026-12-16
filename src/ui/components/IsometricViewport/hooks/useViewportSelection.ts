import { useLayoutEffect, useRef } from "react";
import type { KeyboardEvent } from "react";
import type { Camera, ViewportSize } from "@/core/camera/types";
import type { ScreenPoint } from "@/core/geometry/types";
import { getProjectedCellCorners } from "@/core/geometry/domain";
import {
  hitTestPlacementAtScreenPoint,
  resolveSelectedPlacement,
  resolveSelectionId,
} from "../selection";
import type { IsometricViewportProps, ViewportPreparation } from "../types";

export function useViewportSelection({
  document,
  activeViewId,
  preparation,
  selectedPlacementId,
  onSelectionChange,
  camera,
  size,
  cancelGesture,
}: Pick<
  IsometricViewportProps,
  "document" | "activeViewId" | "selectedPlacementId" | "onSelectionChange"
> &
  Readonly<{
    preparation: ViewportPreparation;
    camera: Camera;
    size: ViewportSize;
    cancelGesture: () => void;
  }>) {
  const lastInputs = useRef({ document, activeViewId, preparation });
  const notifiedClear = useRef<string | null>(null);
  const selectedPlacement = resolveSelectedPlacement(
    preparation,
    selectedPlacementId,
  );

  // Layout timing clears a changed document/view identity before browser paint.
  // Refs are read only in effects/events, never to derive rendered selection.
  useLayoutEffect(() => {
    const previous = lastInputs.current;
    const nextId = resolveSelectionId(
      preparation,
      selectedPlacementId,
      { documentId: previous.document.id, viewId: previous.activeViewId },
      { documentId: document.id, viewId: activeViewId },
    );
    if (
      previous.document !== document ||
      previous.activeViewId !== activeViewId ||
      previous.preparation !== preparation
    )
      cancelGesture();
    lastInputs.current = { document, activeViewId, preparation };

    const clearKey =
      selectedPlacementId !== null && nextId === null
        ? JSON.stringify([document.id, activeViewId, selectedPlacementId])
        : null;
    if (clearKey !== null && notifiedClear.current !== clearKey) {
      notifiedClear.current = clearKey;
      onSelectionChange(null);
    } else if (clearKey === null) {
      notifiedClear.current = null;
    }
  }, [
    document,
    activeViewId,
    preparation,
    selectedPlacementId,
    onSelectionChange,
    cancelGesture,
  ]);

  function selectAtScreenPoint(point: ScreenPoint) {
    const committed = lastInputs.current;
    if (
      committed.document !== document ||
      committed.activeViewId !== activeViewId ||
      committed.preparation !== preparation ||
      preparation.status !== "ready"
    )
      return;
    const nextId = hitTestPlacementAtScreenPoint(
      point,
      camera,
      size,
      preparation.placements,
    );
    if (nextId !== selectedPlacementId) onSelectionChange(nextId);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Only the focusable region owns Escape, not nested or external controls.
    if (
      event.defaultPrevented ||
      event.key !== "Escape" ||
      event.target !== event.currentTarget
    )
      return;
    event.preventDefault();
    cancelGesture();
    if (selectedPlacementId !== null) onSelectionChange(null);
  }

  const selectedCellCorners = selectedPlacement
    ? getProjectedCellCorners(selectedPlacement.placement.cell)
    : null;
  return {
    selectedPlacement,
    selectedCellCorners,
    selectAtScreenPoint,
    onKeyDown,
  };
}
