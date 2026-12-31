import type { Cell } from '@/core/geometry/types';
import {
  submitResourceCreation,
  submitSurfaceCreation,
} from '@/ui/pages/Editor/actions/creation';
import {
  applyElementGroup,
  applyGroupCreation,
  applyGroupRemoval,
  applyGroupRename,
  applySurfaceGroup,
} from '@/ui/pages/Editor/actions/groups';
import {
  applyMovement,
  applyRemoval,
  applySurfaceUpdate,
  toggleTool,
} from '@/ui/pages/Editor/actions/updates';
import { GRAPHIC_CATALOG } from '@/ui/pages/Editor/assets';
import { isSameSelection } from '@/ui/pages/Editor/scene/selection';
import type { ViewportPreparation } from '@/ui/pages/Editor/scene/types';
import {
  INITIAL_ACTIVE_VIEW_ID,
  INITIAL_DOCUMENT,
} from '@/ui/pages/Editor/initialDocument';
import type { EditorState, InsertionContext } from '@/ui/pages/Editor/types';
import { useState } from 'react';
import { useEditorInteraction } from './useEditorInteraction';

function clearToolState(current: EditorState): EditorState {
  return current.tool === null && current.operationIssue === null
    ? current
    : { ...current, tool: null, operationIssue: null };
}

function formatOperationIssue(
  issue: EditorState['operationIssue'],
): string | null {
  if (!issue) return null;
  if ('message' in issue) return issue.message;
  const message = `Could not complete the operation: ${issue.result.status}.`;
  if (!('issues' in issue.result)) return message;
  const details = issue.result.issues
    .map((item) => item.code + ': ' + item.path)
    .join('; ');
  return `${message} ${details}`;
}

export function useEditor() {
  const [state, setState] = useState<EditorState>({
    document: INITIAL_DOCUMENT,
    selection: null,
    tool: null,
    operationIssue: null,
  });
  const creationAvailable =
    typeof globalThis.crypto?.randomUUID === 'function' &&
    globalThis.isSecureContext === true;
  function onCreate(
    cell: Cell,
    context: InsertionContext,
    preparation: ViewportPreparation,
  ) {
    submitResourceCreation(
      cell,
      context,
      preparation,
      state,
      creationAvailable,
      setState,
    );
  }
  const interaction = useEditorInteraction({
    state,
    activeViewId: INITIAL_ACTIVE_VIEW_ID,
    graphicCatalog: GRAPHIC_CATALOG,
    creationAvailable,
    onSelectionChange: (selection) =>
      setState((current) =>
        isSameSelection(current.selection, selection)
          ? current
          : { ...current, selection, operationIssue: null },
      ),
    onToolChange: (tool) => setState((current) => toggleTool(current, tool)),
    onCancelTool: () => setState(clearToolState),
    onContextChange: () => setState(clearToolState),
    onMove: (request, expected) =>
      setState((current) =>
        applyMovement(current, request, expected, INITIAL_ACTIVE_VIEW_ID),
      ),
    onCreate,
    onCreateSurface: (rectangle, context, preparation) =>
      submitSurfaceCreation(
        rectangle,
        context,
        preparation,
        state,
        creationAvailable,
        setState,
      ),
    onSurfaceUpdate: (request, context, preparation) =>
      setState((current) =>
        applySurfaceUpdate(
          current,
          request,
          context,
          INITIAL_ACTIVE_VIEW_ID,
          GRAPHIC_CATALOG,
          preparation,
        ),
      ),
    onRemove: (request, expected) =>
      setState((current) =>
        applyRemoval(current, request, expected, INITIAL_ACTIVE_VIEW_ID),
      ),
  });
  const { viewport, isGroupOperationAvailable } = interaction;
  const selectedSurface = viewport.selectedSurface?.surface ?? null;
  const selectedPlacement = viewport.selectedPlacement;
  const activeView = state.document.views.find(
    (view) => view.id === INITIAL_ACTIVE_VIEW_ID,
  );
  const issueText = formatOperationIssue(state.operationIssue);
  const onCreateGroup = (name: string) => {
    if (
      !isGroupOperationAvailable() ||
      !creationAvailable ||
      typeof globalThis.crypto?.randomUUID !== 'function'
    )
      return;
    const request = { groupId: globalThis.crypto.randomUUID(), name };
    const expected = state.document;
    setState((current) => applyGroupCreation(current, request, expected));
  };
  const onRenameGroup = (groupId: string, name: string) => {
    if (!isGroupOperationAvailable()) return;
    const expected = state.document;
    setState((current) =>
      applyGroupRename(current, { groupId, name }, expected),
    );
  };
  const onRemoveGroup = (groupId: string) => {
    if (!isGroupOperationAvailable()) return;
    const expected = state.document;
    setState((current) => applyGroupRemoval(current, { groupId }, expected));
  };
  const onAssignElementGroup = (groupId: string | null) => {
    if (!isGroupOperationAvailable() || !selectedPlacement) return;
    const expected = state.document;
    const context = {
      viewId: INITIAL_ACTIVE_VIEW_ID,
      placementId: selectedPlacement.placement.id,
    };
    const request = {
      elementId: selectedPlacement.element.id,
      groupId,
    };
    setState((current) =>
      applyElementGroup(
        current,
        request,
        expected,
        context,
        INITIAL_ACTIVE_VIEW_ID,
      ),
    );
  };
  const onAssignSurfaceGroup = (groupId: string | null) => {
    if (!isGroupOperationAvailable() || !selectedSurface) return;
    const expected = state.document;
    const request = {
      viewId: INITIAL_ACTIVE_VIEW_ID,
      surfaceId: selectedSurface.id,
      groupId,
    };
    setState((current) =>
      applySurfaceGroup(current, request, expected, INITIAL_ACTIVE_VIEW_ID),
    );
  };
  const onToggleSurfaceTool = () =>
    setState((current) => toggleTool(current, { kind: 'surface' }));
  return {
    state,
    creationAvailable,
    interaction,
    selectedSurface,
    selectedPlacement,
    activeView,
    issueText,
    onCreateGroup,
    onRenameGroup,
    onRemoveGroup,
    onAssignElementGroup,
    onAssignSurfaceGroup,
    onToggleSurfaceTool,
  };
}
