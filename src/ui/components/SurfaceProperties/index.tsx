import { useId } from 'react';
import type { FunctionalGroup, VisualSurface } from '@/core/diagram/types';
import './styles.css';

type SurfacePropertiesProps = Readonly<{
  surface: VisualSurface | null;
  surfaces: readonly VisualSurface[];
  groups: readonly FunctionalGroup[];
  disabled: boolean;
  onGroupChange: (groupId: string | null) => void;
}>;

export function SurfaceProperties({
  surface,
  surfaces,
  groups,
  disabled,
  onGroupChange,
}: SurfacePropertiesProps) {
  const headingId = useId();
  const selectId = useId();
  return (
    <section className="surface-properties" aria-labelledby={headingId}>
      <h2 id={headingId}>Properties</h2>
      {!surface ? (
        <p>Select a surface to view its properties.</p>
      ) : (
        <>
          <p>Surface</p>
          <label htmlFor={selectId}>Functional group</label>
          <select
            id={selectId}
            value={surface.groupId === null ? '' : surface.groupId}
            disabled={disabled}
            onChange={(event) =>
              onGroupChange(
                event.target.value === '' ? null : event.target.value,
              )
            }
          >
            <option value="">Unassigned</option>
            {groups.map((group) => (
              <option
                key={group.id}
                value={group.id}
                disabled={surfaces.some(
                  (entry) =>
                    entry.id !== surface.id && entry.groupId === group.id,
                )}
              >
                {group.name}
                {groups.some(
                  (other) => other.id !== group.id && other.name === group.name,
                )
                  ? ` (${group.id})`
                  : ''}
              </option>
            ))}
          </select>
        </>
      )}
    </section>
  );
}
