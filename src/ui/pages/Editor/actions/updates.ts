import {
  createElementPlacement,
  movePlacement,
  removePlacement,
} from '@/core/diagram/placements';
import {
  createSurface,
  removeSurface,
  updateSurfaceRectangle,
} from '@/core/diagram/surfaces';
import type {
  CreateElementPlacementRequest,
  MovePlacementRequest,
} from '@/core/diagram/placements';
import type {
  CreateSurfaceRequest,
  UpdateSurfaceRectangleRequest,
} from '@/core/diagram/surfaces';
import type { DiagramDocument } from '@/core/diagram/types';
import type { GraphicCatalog } from '@/ui/pages/Editor/assets/types';
import type {
  EditorTool,
  ViewportPreparation,
} from '@/ui/pages/Editor/scene/types';
import type {
  EditorContext,
  EditorState,
  InsertionContext,
  RemoveSelectionRequest,
} from '@/ui/pages/Editor/types';

import { isSameSelection } from '@/ui/pages/Editor/scene/selection';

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

function rejectContext(state: EditorState, stale = false): EditorState {
  return {
    ...state,
    operationIssue: {
      code: stale ? 'STALE_DOCUMENT' : 'INVALID_CONTEXT',
      message: stale
        ? 'The document has changed. Retry the operation in the current view.'
        : 'The interaction no longer matches the current tool, view or selection.',
    },
  };
}

export function isSameTool(first: EditorTool, second: EditorTool): boolean {
  if (first === second) return true;
  if (first === null || second === null || first.kind !== second.kind)
    return false;
  return (
    first.kind === 'surface' ||
    (second.kind === 'resource' && first.resourceId === second.resourceId)
  );
}

export function toggleTool(
  state: EditorState,
  tool: NonNullable<EditorTool>,
): EditorState {
  return {
    ...state,
    tool: isSameTool(state.tool, tool) ? null : tool,
    operationIssue: null,
  };
}

function isEditorContextCurrent(
  state: EditorState,
  context: EditorContext,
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
    isSameTool(state.tool, context.tool) &&
    isSameSelection(state.selection, context.selection)
  );
}

export function isCreationContextCurrent(
  state: EditorState,
  context: InsertionContext,
  activeViewId: string,
  catalog: GraphicCatalog,
  preparation: ViewportPreparation,
): boolean {
  return (
    isEditorContextCurrent(
      state,
      context,
      activeViewId,
      catalog,
      preparation,
    ) &&
    (context.source === 'drag' ||
      (context.tool?.kind === 'resource' &&
        context.tool.resourceId === context.resourceId))
  );
}

export function isSurfaceCreationContextCurrent(
  state: EditorState,
  context: EditorContext,
  activeViewId: string,
  catalog: GraphicCatalog,
  preparation: ViewportPreparation,
): boolean {
  return (
    context.tool?.kind === 'surface' &&
    isEditorContextCurrent(state, context, activeViewId, catalog, preparation)
  );
}

export function applyCreation(
  state: EditorState,
  request: CreateElementPlacementRequest,
  context: InsertionContext,
  activeViewId: string,
  catalog: GraphicCatalog,
  preparation: ViewportPreparation,
): EditorState {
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
    tool: null,
    operationIssue: null,
  };
}

export function applyRemoval(
  state: EditorState,
  request: RemoveSelectionRequest,
  expectedDocument: DiagramDocument,
  activeViewId: string,
): EditorState {
  if (state.document !== expectedDocument) return rejectContext(state, true);
  if (
    request.viewId !== activeViewId ||
    state.selection === null ||
    !isSameSelection(state.selection, request.selection) ||
    state.tool !== null
  )
    return rejectContext(state);
  const result =
    request.selection.kind === 'placement'
      ? removePlacement(state.document, {
          viewId: request.viewId,
          placementId: request.selection.placementId,
        })
      : removeSurface(state.document, {
          viewId: request.viewId,
          surfaceId: request.selection.surfaceId,
        });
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
  state: EditorState,
  request: MovePlacementRequest,
  expectedDocument: DiagramDocument,
  activeViewId: string,
): EditorState {
  if (state.document !== expectedDocument) return rejectContext(state, true);
  if (request.viewId !== activeViewId || state.tool !== null)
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

export function applySurfaceCreation(
  state: EditorState,
  request: CreateSurfaceRequest,
  context: EditorContext,
  activeViewId: string,
  catalog: GraphicCatalog,
  preparation: ViewportPreparation,
): EditorState {
  if (state.document !== context.document) return rejectContext(state, true);
  if (
    request.viewId !== activeViewId ||
    !isSurfaceCreationContextCurrent(
      state,
      context,
      activeViewId,
      catalog,
      preparation,
    )
  )
    return rejectContext(state);
  const result = createSurface(state.document, request);
  if (result.status !== 'created')
    return {
      ...state,
      operationIssue: { code: 'SURFACE_CREATION_REJECTED', result },
    };
  return {
    document: result.document,
    selection: { kind: 'surface', surfaceId: request.surfaceId },
    tool: null,
    operationIssue: null,
  };
}

export function isSurfaceEditContextCurrent(
  state: EditorState,
  context: EditorContext,
  activeViewId: string,
  catalog: GraphicCatalog,
  preparation: ViewportPreparation,
): boolean {
  const selection = context.selection;
  return (
    context.tool === null &&
    selection?.kind === 'surface' &&
    isEditorContextCurrent(
      state,
      context,
      activeViewId,
      catalog,
      preparation,
    ) &&
    preparation.status === 'ready' &&
    preparation.surfaces.some(
      (entry) => entry.surface.id === selection.surfaceId,
    )
  );
}

export function applySurfaceUpdate(
  state: EditorState,
  request: UpdateSurfaceRectangleRequest,
  context: EditorContext,
  activeViewId: string,
  catalog: GraphicCatalog,
  preparation: ViewportPreparation,
): EditorState {
  if (state.document !== context.document) return rejectContext(state, true);
  if (
    !isSurfaceEditContextCurrent(
      state,
      context,
      activeViewId,
      catalog,
      preparation,
    ) ||
    context.selection?.kind !== 'surface' ||
    context.selection.surfaceId !== request.surfaceId ||
    request.viewId !== activeViewId
  )
    return rejectContext(state);
  const result = updateSurfaceRectangle(state.document, request);
  if ('document' in result) {
    return result.status === 'unchanged'
      ? state
      : { ...state, document: result.document, operationIssue: null };
  }
  return {
    ...state,
    operationIssue: { code: 'SURFACE_UPDATE_REJECTED', result },
  };
}
