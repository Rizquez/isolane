import {
  createFunctionalGroup,
  removeFunctionalGroup,
  renameFunctionalGroup,
} from '@/core/diagram/groups';
import { setElementGroup } from '@/core/diagram/membership';
import { setSurfaceGroup } from '@/core/diagram/surfaces';
import type {
  CreateFunctionalGroupRequest,
  RemoveFunctionalGroupRequest,
  RenameFunctionalGroupRequest,
} from '@/core/diagram/groups';
import type { DiagramDocument } from '@/core/diagram/types';
import type { SetElementGroupRequest } from '@/core/diagram/membership';
import type { SetSurfaceGroupRequest } from '@/core/diagram/surfaces';
import type { EditorState } from '@/ui/pages/Editor/types';

function rejectGroupContext(
  state: EditorState,
  expectedDocument: DiagramDocument,
): EditorState | null {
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
  state: EditorState,
  request: CreateFunctionalGroupRequest,
  expectedDocument: DiagramDocument,
): EditorState {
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
  state: EditorState,
  request: RenameFunctionalGroupRequest,
  expectedDocument: DiagramDocument,
): EditorState {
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
  state: EditorState,
  request: RemoveFunctionalGroupRequest,
  expectedDocument: DiagramDocument,
): EditorState {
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
  state: EditorState,
  request: SetSurfaceGroupRequest,
  expectedDocument: DiagramDocument,
  activeViewId: string,
): EditorState {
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

function rejectElementContext(state: EditorState): EditorState {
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
  state: EditorState,
  request: SetElementGroupRequest,
  expectedDocument: DiagramDocument,
  context: Readonly<{ viewId: string; placementId: string }>,
  activeViewId: string,
): EditorState {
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
