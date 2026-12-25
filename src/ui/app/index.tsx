import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type {
  CreateSurfaceRequest,
  CreateElementPlacementRequest,
} from '@/core/diagram/types';
import type { Cell, LogicalRectangle } from '@/core/geometry/types';
import { IsometricViewport } from '@/ui/components/IsometricViewport';
import { ResourcePanel } from '@/ui/components/ResourcePanel';
import { FunctionalGroupPanel } from '@/ui/components/FunctionalGroupPanel';
import { SurfaceProperties } from '@/ui/components/SurfaceProperties';
import { ElementProperties } from '@/ui/components/ElementProperties';
import {
  applyGroupCreation,
  applyGroupRename,
  applyGroupRemoval,
  applySurfaceGroup,
  applyElementGroup,
} from './groupUpdates';
import { isSameSelection } from '@/ui/components/IsometricViewport/selection';
import { prepareInsertionPreview } from '@/ui/components/IsometricViewport/insertion';
import { GRAPHIC_CATALOG, GRAPHIC_COLLECTIONS } from '@/ui/resources/catalog';
import { INITIAL_ACTIVE_VIEW_ID, INITIAL_DOCUMENT } from './initialDocument';
import { useEditorInteraction } from './hooks/useEditorInteraction';
import {
  applyCreation,
  applyMovement,
  applyRemoval,
  isCreationContextCurrent,
  isSurfaceCreationContextCurrent,
  applySurfaceCreation,
  applySurfaceUpdate,
  toggleTool,
} from './updates';
import type { AppState, EditorContext, InsertionContext } from './types';
import type { ViewportPreparation } from '@/ui/components/IsometricViewport/types';
import { getRemovalLabel } from './interaction';
import './styles.css';

function clearToolState(current: AppState): AppState {
  return current.tool === null && current.operationIssue === null
    ? current
    : { ...current, tool: null, operationIssue: null };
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

function submitSurfaceCreation(
  rectangle: LogicalRectangle,
  context: EditorContext,
  preparation: ViewportPreparation,
  state: AppState,
  creationAvailable: boolean,
  setState: Dispatch<SetStateAction<AppState>>,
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

function App() {
  const [state, setState] = useState<AppState>({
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
  const {
    rootRef,
    viewport,
    preparation,
    canManageGroups,
    isGroupOperationAvailable,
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
  const selectedSurface = viewport.selectedSurface?.surface ?? null;
  const selectedPlacement = viewport.selectedPlacement;
  const activeView = state.document.views.find(
    (view) => view.id === INITIAL_ACTIVE_VIEW_ID,
  );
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
        <div className="app-sidebar-sections">
          <ResourcePanel
            collections={GRAPHIC_COLLECTIONS}
            resources={state.document.resources}
            catalog={GRAPHIC_CATALOG}
            activeResourceId={activeResourceId}
            disabled={!creationAvailable || preparation.status !== 'ready'}
            onPointerDown={onResourceDown}
            onActivate={onResourceActivate}
          />
          <FunctionalGroupPanel
            groups={state.document.groups}
            disabled={!canManageGroups}
            creationAvailable={creationAvailable}
            onCreate={(name) => {
              if (
                !isGroupOperationAvailable() ||
                !creationAvailable ||
                typeof globalThis.crypto?.randomUUID !== 'function'
              )
                return;
              const request = { groupId: globalThis.crypto.randomUUID(), name };
              const expected = state.document;
              setState((current) =>
                applyGroupCreation(current, request, expected),
              );
            }}
            onRename={(groupId, name) => {
              if (!isGroupOperationAvailable()) return;
              const expected = state.document;
              setState((current) =>
                applyGroupRename(current, { groupId, name }, expected),
              );
            }}
            onRemove={(groupId) => {
              if (!isGroupOperationAvailable()) return;
              const expected = state.document;
              setState((current) =>
                applyGroupRemoval(current, { groupId }, expected),
              );
            }}
          />
          {selectedPlacement ? (
            <ElementProperties
              element={selectedPlacement.element}
              groups={state.document.groups}
              disabled={!canManageGroups}
              onGroupChange={(groupId) => {
                if (!isGroupOperationAvailable()) return;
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
              }}
            />
          ) : (
            <SurfaceProperties
              surface={selectedSurface}
              surfaces={activeView ? activeView.surfaces : []}
              groups={state.document.groups}
              disabled={!canManageGroups}
              onGroupChange={(groupId) => {
                if (!isGroupOperationAvailable() || !selectedSurface) return;
                const expected = state.document;
                const request = {
                  viewId: INITIAL_ACTIVE_VIEW_ID,
                  surfaceId: selectedSurface.id,
                  groupId,
                };
                setState((current) =>
                  applySurfaceGroup(
                    current,
                    request,
                    expected,
                    INITIAL_ACTIVE_VIEW_ID,
                  ),
                );
              }}
            />
          )}
        </div>
        {!creationAvailable && (
          <p className="app-operation-issue" role="status">
            Cannot create surfaces or add resources: crypto.randomUUID is
            unavailable or the context is not secure. You can still navigate,
            select entities, move placements and remove selections.
          </p>
        )}
        <button
          type="button"
          className="app-surface-tool"
          data-surface-tool
          aria-pressed={state.tool?.kind === 'surface'}
          disabled={!creationAvailable || preparation.status !== 'ready'}
          onClick={() =>
            setState((current) => toggleTool(current, { kind: 'surface' }))
          }
        >
          Add surface
        </button>
        <button
          type="button"
          className="app-delete"
          disabled={!canRemove}
          onClick={requestRemoval}
        >
          {getRemovalLabel(state.selection)}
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
