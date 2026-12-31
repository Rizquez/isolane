import { IsometricViewport } from '@/ui/pages/Editor/components/IsometricViewport';
import { ResourcePanel } from '@/ui/pages/Editor/components/ResourcePanel';
import { FunctionalGroupPanel } from '@/ui/pages/Editor/components/FunctionalGroupPanel';
import { SurfaceProperties } from '@/ui/pages/Editor/components/SurfaceProperties';
import { ElementProperties } from '@/ui/pages/Editor/components/ElementProperties';
import { GRAPHIC_CATALOG, GRAPHIC_COLLECTIONS } from '@/ui/pages/Editor/assets';
import { getRemovalLabel } from '@/ui/pages/Editor/interaction/guards';
import { useEditor } from './hooks/useEditor';
import './styles.css';
export default function Editor() {
  const {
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
  } = useEditor();
  const {
    rootRef,
    viewport,
    preparation,
    canManageGroups,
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
  } = interaction;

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
            onCreate={onCreateGroup}
            onRename={onRenameGroup}
            onRemove={onRemoveGroup}
          />
          {selectedPlacement ? (
            <ElementProperties
              element={selectedPlacement.element}
              groups={state.document.groups}
              disabled={!canManageGroups}
              onGroupChange={onAssignElementGroup}
            />
          ) : (
            <SurfaceProperties
              surface={selectedSurface}
              surfaces={activeView ? activeView.surfaces : []}
              groups={state.document.groups}
              disabled={!canManageGroups}
              onGroupChange={onAssignSurfaceGroup}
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
          onClick={onToggleSurfaceTool}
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
