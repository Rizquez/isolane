import {
  createFunctionalGroup,
  renameFunctionalGroup,
  removeFunctionalGroup,
  setSurfaceGroup,
  setElementGroup,
} from '@/core/diagram/domain';
import type {
  DiagramDocument,
  CreateFunctionalGroupRequest,
  RenameFunctionalGroupRequest,
  RemoveFunctionalGroupRequest,
  SetSurfaceGroupRequest,
  SetElementGroupRequest,
} from '@/core/diagram/types';
import type { AppState } from './types';

function rejectGroupContext(
  state: AppState,
  expectedDocument: DiagramDocument,
): AppState | null {
  if (state.document !== expectedDocument)
    return {
      ...state,
      operationIssue: {
        code: 'STALE_DOCUMENT',
        message:
          'The document has changed. Retry the operation in the current view.',
      },
    };
  if (state.tool !== null)
    return {
      ...state,
      operationIssue: {
        code: 'INVALID_CONTEXT',
        message:
          'Group operations are unavailable while a creation tool is active.',
      },
    };
  return null;
}

export function applyGroupCreation(
  state: AppState,
  request: CreateFunctionalGroupRequest,
  expectedDocument: DiagramDocument,
): AppState {
  const rejection = rejectGroupContext(state, expectedDocument);
  if (rejection) return rejection;
  const result = createFunctionalGroup(state.document, request);
  return result.status === 'created'
    ? { ...state, document: result.document, operationIssue: null }
    : {
        ...state,
        operationIssue: { code: 'GROUP_OPERATION_REJECTED', result },
      };
}

export function applyGroupRename(
  state: AppState,
  request: RenameFunctionalGroupRequest,
  expectedDocument: DiagramDocument,
): AppState {
  const rejection = rejectGroupContext(state, expectedDocument);
  if (rejection) return rejection;
  const result = renameFunctionalGroup(state.document, request);
  if ('document' in result)
    return result.status === 'unchanged' && state.operationIssue === null
      ? state
      : { ...state, document: result.document, operationIssue: null };
  return {
    ...state,
    operationIssue: { code: 'GROUP_OPERATION_REJECTED', result },
  };
}

export function applyGroupRemoval(
  state: AppState,
  request: RemoveFunctionalGroupRequest,
  expectedDocument: DiagramDocument,
): AppState {
  const rejection = rejectGroupContext(state, expectedDocument);
  if (rejection) return rejection;
  const result = removeFunctionalGroup(state.document, request);
  return result.status === 'removed'
    ? { ...state, document: result.document, operationIssue: null }
    : {
        ...state,
        operationIssue: { code: 'GROUP_OPERATION_REJECTED', result },
      };
}

export function applySurfaceGroup(
  state: AppState,
  request: SetSurfaceGroupRequest,
  expectedDocument: DiagramDocument,
  activeViewId: string,
): AppState {
  const rejection = rejectGroupContext(state, expectedDocument);
  if (rejection) return rejection;
  if (
    request.viewId !== activeViewId ||
    state.selection?.kind !== 'surface' ||
    state.selection.surfaceId !== request.surfaceId
  )
    return {
      ...state,
      operationIssue: {
        code: 'INVALID_CONTEXT',
        message:
          'Select the current surface before changing its functional group.',
      },
    };
  const result = setSurfaceGroup(state.document, request);
  if ('document' in result)
    return result.status === 'unchanged' && state.operationIssue === null
      ? state
      : { ...state, document: result.document, operationIssue: null };
  return {
    ...state,
    operationIssue: { code: 'GROUP_OPERATION_REJECTED', result },
  };
}

function rejectElementContext(state: AppState): AppState {
  return {
    ...state,
    operationIssue: {
      code: 'INVALID_CONTEXT',
      message:
        'Select the current placement before changing its element functional group.',
    },
  };
}

export function applyElementGroup(
  state: AppState,
  request: SetElementGroupRequest,
  expectedDocument: DiagramDocument,
  context: Readonly<{ viewId: string; placementId: string }>,
  activeViewId: string,
): AppState {
  const rejection = rejectGroupContext(state, expectedDocument);
  if (rejection) return rejection;
  if (
    context.viewId !== activeViewId ||
    state.selection?.kind !== 'placement' ||
    state.selection.placementId !== context.placementId
  )
    return rejectElementContext(state);
  const view = state.document.views.find(
    (entry) => entry.id === context.viewId,
  );
  const placement = view?.placements.find(
    (entry) => entry.id === context.placementId,
  );
  if (!placement || placement.elementId !== request.elementId)
    return rejectElementContext(state);
  const result = setElementGroup(state.document, request);
  if ('document' in result)
    return result.status === 'unchanged' && state.operationIssue === null
      ? state
      : { ...state, document: result.document, operationIssue: null };
  return {
    ...state,
    operationIssue: { code: 'GROUP_OPERATION_REJECTED', result },
  };
}
