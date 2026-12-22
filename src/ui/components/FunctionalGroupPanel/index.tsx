import { useId, useState } from 'react';
import type { FunctionalGroup } from '@/core/diagram/types';
import './styles.css';

type FunctionalGroupPanelProps = Readonly<{
  groups: readonly FunctionalGroup[];
  disabled: boolean;
  creationAvailable: boolean;
  onCreate: (name: string) => void;
  onRename: (groupId: string, name: string) => void;
  onRemove: (groupId: string) => void;
}>;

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
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<Readonly<{
    groupId: string;
    name: string;
  }> | null>(null);
  const invalidName = name.length > 0 && name.trim().length === 0;
  return (
    <details className="functional-group-panel">
      <summary>
        <span>Functional groups</span>
        <small>{groups.length}</small>
      </summary>
      <form
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            setName('');
          }
        }}
        onSubmit={(event) => {
          event.preventDefault();
          if (disabled || !creationAvailable || !name.trim()) return;
          onCreate(name);
          setName('');
        }}
      >
        <label htmlFor={nameId}>Group name</label>
        <input
          id={nameId}
          value={name}
          disabled={disabled || !creationAvailable}
          aria-invalid={invalidName}
          onChange={(event) => setName(event.target.value)}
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
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (disabled || !editing.name.trim()) return;
                    onRename(group.id, editing.name);
                    setEditing(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      event.stopPropagation();
                      setEditing(null);
                    }
                  }}
                >
                  <label htmlFor={renameId}>Group name</label>
                  <input
                    id={renameId}
                    value={editing.name}
                    disabled={disabled}
                    aria-invalid={!editing.name.trim()}
                    onChange={(event) =>
                      setEditing({
                        groupId: group.id,
                        name: event.target.value,
                      })
                    }
                    autoFocus
                  />
                  <div className="functional-group-actions">
                    <button
                      type="submit"
                      disabled={disabled || !editing.name.trim()}
                    >
                      Save
                    </button>
                    <button type="button" onClick={() => setEditing(null)}>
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
                    onClick={() =>
                      setEditing({ groupId: group.id, name: group.name })
                    }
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
