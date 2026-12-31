import type { FunctionalGroup, VisualSurface } from '@/core/diagram/types';
import { FunctionalGroupSelect } from '@/ui/pages/Editor/components/FunctionalGroupSelect';
import { useId } from 'react';
import './styles.css';

type SurfacePropertiesProps = Readonly<{
  surface: VisualSurface | null;
  surfaces: readonly VisualSurface[];
  groups: readonly FunctionalGroup[];
  disabled: boolean;
  onGroupChange: (groupId: string | null) => void;
}>;

function getOccupiedGroups(
  surfaces: readonly VisualSurface[],
  surfaceId: string,
): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const surface of surfaces)
    if (surface.id !== surfaceId && surface.groupId !== null)
      ids.add(surface.groupId);
  return ids;
}

export function SurfaceProperties({
  surface,
  surfaces,
  groups,
  disabled,
  onGroupChange,
}: SurfacePropertiesProps) {
  const headingId = useId();
  return (
    <section className="surface-properties" aria-labelledby={headingId}>
      <h2 id={headingId}>Properties</h2>
      {!surface ? (
        <p>Select an element or surface to view its properties.</p>
      ) : (
        <>
          <p>Surface</p>
          <FunctionalGroupSelect
            groups={groups}
            value={surface.groupId}
            disabled={disabled}
            disabledGroupIds={getOccupiedGroups(surfaces, surface.id)}
            onChange={onGroupChange}
          />
        </>
      )}
    </section>
  );
}
