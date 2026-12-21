import {
  createElementPlacement,
  movePlacement,
  removePlacement,
} from '@/core/diagram/domain';
import type {
  DiagramDocument,
  MovePlacementRequest,
  CreateElementPlacementRequest,
  RemovePlacementRequest,
} from '@/core/diagram/types';
import type { GraphicCatalog } from '@/ui/resources/types';
import type { AppState, InsertionContext } from './types';
import type { ViewportPreparation } from '@/ui/components/IsometricViewport/types';

import { isSameSelection } from '@/ui/components/IsometricViewport/selection';

/** Pure state updater used by App; stale snapshots never overwrite newer data. */
export function applyPlacementMove(
  current: DiagramDocument,
  expectedDocument: DiagramDocument,
  request: MovePlacementRequest,
): DiagramDocument {
  if (current !== expectedDocument) return current;
  const result = movePlacement(current, request);
  return result.status === 'moved' ? result.document : current;
}

function rejectContext(state: AppState, stale = false): AppState {
  return {
    ...state,
    operationIssue: {
      code: stale ? 'STALE_DOCUMENT' : 'INVALID_CONTEXT',
      message: stale
        ? 'The document has changed. Retry the operation in the current view.'
        : 'The interaction no longer matches the current resource, view or selection.',
    },
  };
}

export function isCreationContextCurrent(
  state: AppState,
  context: InsertionContext,
  activeViewId: string,
  catalog: GraphicCatalog,
  preparation: ViewportPreparation,
): boolean {
  return (
    state.document === context.document &&
    context.viewId === activeViewId &&
    context.catalog === catalog &&
    context.preparation === preparation &&
    preparation.status === 'ready' &&
    state.activeResourceId === context.activeResourceId &&
    isSameSelection(state.selection, context.selection) &&
    (context.source === 'drag' ||
      context.activeResourceId === context.resourceId)
  );
}

export function applyCreation(
  state: AppState,
  request: CreateElementPlacementRequest,
  context: InsertionContext,
  activeViewId: string,
  catalog: GraphicCatalog,
  preparation: ViewportPreparation,
): AppState {
  if (state.document !== context.document) return rejectContext(state, true);
  if (
    request.viewId !== activeViewId ||
    request.resourceId !== context.resourceId ||
    !isCreationContextCurrent(
      state,
      context,
      activeViewId,
      catalog,
      preparation,
    )
  )
    return rejectContext(state);
  const result = createElementPlacement(state.document, request);
  if (result.status !== 'created')
    return { ...state, operationIssue: { code: 'CREATION_REJECTED', result } };
  return {
    document: result.document,
    selection: { kind: 'placement', placementId: request.placementId },
    activeResourceId: null,
    operationIssue: null,
  };
}

export function applyRemoval(
  state: AppState,
  request: RemovePlacementRequest,
  expectedDocument: DiagramDocument,
  activeViewId: string,
): AppState {
  if (state.document !== expectedDocument) return rejectContext(state, true);
  if (
    request.viewId !== activeViewId ||
    state.selection?.kind !== 'placement' ||
    request.placementId !== state.selection.placementId ||
    state.activeResourceId !== null
  )
    return rejectContext(state);
  const result = removePlacement(state.document, request);
  if (result.status !== 'removed')
    return { ...state, operationIssue: { code: 'REMOVAL_REJECTED', result } };
  return {
    ...state,
    document: result.document,
    selection: null,
    operationIssue: null,
  };
}

export function applyMovement(
  state: AppState,
  request: MovePlacementRequest,
  expectedDocument: DiagramDocument,
  activeViewId: string,
): AppState {
  if (state.document !== expectedDocument) return rejectContext(state, true);
  if (request.viewId !== activeViewId || state.activeResourceId !== null)
    return rejectContext(state);
  const document = applyPlacementMove(
    state.document,
    expectedDocument,
    request,
  );
  return document === state.document && state.operationIssue === null
    ? state
    : { ...state, document, operationIssue: null };
}
