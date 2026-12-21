import { useState } from 'react';
import type { CreateElementPlacementRequest } from '@/core/diagram/types';
import type { Cell } from '@/core/geometry/types';
import { IsometricViewport } from '@/ui/components/IsometricViewport';
import { ResourcePanel } from '@/ui/components/ResourcePanel';
import { isSameSelection } from '@/ui/components/IsometricViewport/selection';
import { prepareInsertionPreview } from '@/ui/components/IsometricViewport/insertion';
import { GRAPHIC_CATALOG, GRAPHIC_COLLECTIONS } from '@/ui/resources/catalog';
import { DEMO_ACTIVE_VIEW_ID, DEMO_DOCUMENT } from './demo';
import { useEditorInteraction } from './hooks/useEditorInteraction';
import {
  applyCreation,
  applyMovement,
  applyRemoval,
  isCreationContextCurrent,
} from './updates';
import type { AppState, InsertionContext } from './types';
import type { ViewportPreparation } from '@/ui/components/IsometricViewport/types';
import './styles.css';

function clearInsertionState(current: AppState): AppState {
  return current.activeResourceId === null && current.operationIssue === null
    ? current
    : { ...current, activeResourceId: null, operationIssue: null };
}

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

function formatOperationIssue(
  issue: AppState['operationIssue'],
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

function App() {
  const [state, setState] = useState<AppState>({
    document: DEMO_DOCUMENT,
    selection: null,
    activeResourceId: null,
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
    if (
      !isCreationContextCurrent(
        state,
        context,
        DEMO_ACTIVE_VIEW_ID,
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
        DEMO_ACTIVE_VIEW_ID,
        GRAPHIC_CATALOG,
        preparation,
      ),
    );
  }
  const {
    rootRef,
    viewport,
    preparation,
    activeResourceId,
    canRemove,
    requestRemoval,
    resourceDragging,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onKeyDown,
    onResourceDown,
    onResourceActivate,
  } = useEditorInteraction({
    state,
    activeViewId: DEMO_ACTIVE_VIEW_ID,
    graphicCatalog: GRAPHIC_CATALOG,
    creationAvailable,
    onSelectionChange: (selection) =>
      setState((current) =>
        isSameSelection(current.selection, selection)
          ? current
          : { ...current, selection, operationIssue: null },
      ),
    onResourceChange: (id) =>
      setState((current) => ({
        ...current,
        activeResourceId: current.activeResourceId === id ? null : id,
        operationIssue: null,
      })),
    onCancelInsertion: () => setState(clearInsertionState),
    onContextChange: () => setState(clearInsertionState),
    onMove: (request, expected) =>
      setState((current) =>
        applyMovement(current, request, expected, DEMO_ACTIVE_VIEW_ID),
      ),
    onCreate,
    onRemove: (request, expected) =>
      setState((current) =>
        applyRemoval(current, request, expected, DEMO_ACTIVE_VIEW_ID),
      ),
  });
  const issueText = formatOperationIssue(state.operationIssue);
  return (
    <main
      ref={rootRef}
      className={`isolane-app${resourceDragging ? ' is-resource-dragging' : ''}${resourceDragging && viewport.invalidDestination ? ' has-invalid-insertion' : ''}`}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onPointerCancel}
      onKeyDown={onKeyDown}
    >
      <aside className="app-resources" aria-label="Resources and actions">
        <ResourcePanel
          collections={GRAPHIC_COLLECTIONS}
          resources={state.document.resources}
          catalog={GRAPHIC_CATALOG}
          activeResourceId={activeResourceId}
          disabled={!creationAvailable || preparation.status !== 'ready'}
          onPointerDown={onResourceDown}
          onActivate={onResourceActivate}
        />
        {!creationAvailable && (
          <p className="app-operation-issue" role="status">
            Cannot add resources: crypto.randomUUID is unavailable or the
            context is not secure. You can still navigate, select, move and
            remove placements.
          </p>
        )}
        <button
          type="button"
          className="app-delete"
          disabled={!canRemove}
          onClick={requestRemoval}
        >
          Remove placement
        </button>
        {issueText && (
          <p className="app-operation-issue" role="alert">
            {issueText}
          </p>
        )}
      </aside>
      <IsometricViewport {...viewport} />
    </main>
  );
}
export default App;
