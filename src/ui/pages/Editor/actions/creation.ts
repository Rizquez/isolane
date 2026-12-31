import type { CreateElementPlacementRequest } from '@/core/diagram/placements';
import type { CreateSurfaceRequest } from '@/core/diagram/surfaces';
import type { Cell, LogicalRectangle } from '@/core/geometry/types';
import { GRAPHIC_CATALOG } from '@/ui/pages/Editor/assets';
import { prepareInsertionPreview } from '@/ui/pages/Editor/scene/insertion';
import type { ViewportPreparation } from '@/ui/pages/Editor/scene/types';
import { INITIAL_ACTIVE_VIEW_ID } from '@/ui/pages/Editor/initialDocument';
import type {
  EditorContext,
  EditorState,
  InsertionContext,
} from '@/ui/pages/Editor/types';
import type { Dispatch, SetStateAction } from 'react';
import {
  applyCreation,
  applySurfaceCreation,
  isCreationContextCurrent,
  isSurfaceCreationContextCurrent,
} from './updates';

function createPlacementRequest(
  cell: Cell,
  context: InsertionContext,
): CreateElementPlacementRequest {
  // Randomness is deliberately outside React's repeatable state updater
  const elementId = globalThis.crypto.randomUUID();
  const placementId = globalThis.crypto.randomUUID();
  return {
    viewId: context.viewId,
    resourceId: context.resourceId,
    elementId,
    placementId,
    cell,
  };
}

export function submitSurfaceCreation(
  rectangle: LogicalRectangle,
  context: EditorContext,
  preparation: ViewportPreparation,
  state: EditorState,
  creationAvailable: boolean,
  setState: Dispatch<SetStateAction<EditorState>>,
): void {
  if (
    !isSurfaceCreationContextCurrent(
      state,
      context,
      INITIAL_ACTIVE_VIEW_ID,
      GRAPHIC_CATALOG,
      preparation,
    )
  )
    return;
  if (
    !creationAvailable ||
    typeof globalThis.crypto?.randomUUID !== 'function'
  ) {
    setState((current) => ({
      ...current,
      operationIssue: {
        code: 'IDENTIFIERS_UNAVAILABLE',
        message:
          'Creating surfaces requires a secure context with crypto.randomUUID available.',
      },
    }));
    return;
  }
  const request: CreateSurfaceRequest = {
    viewId: context.viewId,
    surfaceId: globalThis.crypto.randomUUID(),
    rectangle,
  };
  setState((current) =>
    applySurfaceCreation(
      current,
      request,
      context,
      INITIAL_ACTIVE_VIEW_ID,
      GRAPHIC_CATALOG,
      preparation,
    ),
  );
}

export function submitResourceCreation(
  cell: Cell,
  context: InsertionContext,
  preparation: ViewportPreparation,
  state: EditorState,
  creationAvailable: boolean,
  setState: Dispatch<SetStateAction<EditorState>>,
) {
  if (
    !isCreationContextCurrent(
      state,
      context,
      INITIAL_ACTIVE_VIEW_ID,
      GRAPHIC_CATALOG,
      preparation,
    )
  )
    return;
  if (
    !creationAvailable ||
    typeof globalThis.crypto?.randomUUID !== 'function'
  ) {
    setState((current) => ({
      ...current,
      operationIssue: {
        code: 'IDENTIFIERS_UNAVAILABLE',
        message:
          'Adding resources requires a secure context with crypto.randomUUID available.',
      },
    }));
    return;
  }
  const preview = prepareInsertionPreview(
    context.resourceId,
    GRAPHIC_CATALOG.get(context.resourceId),
    cell,
  );
  if (preview.status !== 'ready') return;
  const request = createPlacementRequest(cell, context);
  setState((current) =>
    applyCreation(
      current,
      request,
      context,
      INITIAL_ACTIVE_VIEW_ID,
      GRAPHIC_CATALOG,
      preparation,
    ),
  );
}
