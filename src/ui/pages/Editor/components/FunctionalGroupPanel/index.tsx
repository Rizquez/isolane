import type { FunctionalGroupPanelProps } from './types';
import { useFunctionalGroupPanel } from './hooks/useFunctionalGroupPanel';
import { useId } from 'react';
import './styles.css';

export function FunctionalGroupPanel({
  groups,
  disabled,
  creationAvailable,
  onCreate,
  onRename,
  onRemove,
}: FunctionalGroupPanelProps) {
  const nameId = useId();
  const renameId = useId();
  const {
    name,
    editing,
    invalidName,
    onCreateChange,
    onCreateSubmit,
    onCreateKeyDown,
    onRenameChange,
    onRenameSubmit,
    onRenameKeyDown,
    beginRename,
    cancelRename,
  } = useFunctionalGroupPanel({
    disabled,
    creationAvailable,
    onCreate,
    onRename,
  });

  return (
    <details className="functional-group-panel">
      <summary>
        <span>Functional groups</span>
        <small>{groups.length}</small>
      </summary>
      <form onKeyDown={onCreateKeyDown} onSubmit={onCreateSubmit}>
        <label htmlFor={nameId}>Group name</label>
        <input
          id={nameId}
          value={name}
          disabled={disabled || !creationAvailable}
          aria-invalid={invalidName}
          onChange={onCreateChange}
        />
        {invalidName && (
          <small role="status">Group names cannot be blank.</small>
        )}
        <button
          type="submit"
          disabled={disabled || !creationAvailable || !name.trim()}
        >
          Add group
        </button>
      </form>
      {!creationAvailable && (
        <p role="status">
          Creating groups requires a secure context with crypto.randomUUID
          available. Existing groups can still be managed.
        </p>
      )}
      {groups.length === 0 ? (
        <p>No functional groups.</p>
      ) : (
        <ul>
          {groups.map((group) => (
            <li key={group.id}>
              <span className="functional-group-name">{group.name}</span>
              {groups.some(
                (other) => other.id !== group.id && other.name === group.name,
              ) && <small className="functional-group-id">{group.id}</small>}
              {editing?.groupId === group.id ? (
                <form onSubmit={onRenameSubmit} onKeyDown={onRenameKeyDown}>
                  <label htmlFor={renameId}>Group name</label>
                  <input
                    id={renameId}
                    value={editing.name}
                    disabled={disabled}
                    aria-invalid={!editing.name.trim()}
                    onChange={onRenameChange}
                    autoFocus
                  />
                  <div className="functional-group-actions">
                    <button
                      type="submit"
                      disabled={disabled || !editing.name.trim()}
                    >
                      Save
                    </button>
                    <button type="button" onClick={cancelRename}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="functional-group-actions">
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Rename group ${group.name} (${group.id})`}
                    onClick={() => beginRename(group)}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Remove group ${group.name} (${group.id})`}
                    onClick={() => onRemove(group.id)}
                  >
                    Remove group
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
