import type { FunctionalGroup, ModelElement } from '@/core/diagram/types';
import { FunctionalGroupSelect } from '@/ui/pages/Editor/components/FunctionalGroupSelect';
import { useId } from 'react';
import './styles.css';

type ElementPropertiesProps = Readonly<{
  element: ModelElement;
  groups: readonly FunctionalGroup[];
  disabled: boolean;
  onGroupChange: (groupId: string | null) => void;
}>;

export function ElementProperties({
  element,
  groups,
  disabled,
  onGroupChange,
}: ElementPropertiesProps) {
  const headingId = useId();
  return (
    <section className="element-properties" aria-labelledby={headingId}>
      <h2 id={headingId}>Properties</h2>
      <p>Element</p>
      <p className="element-properties-name">{element.name}</p>
      <FunctionalGroupSelect
        groups={groups}
        value={element.groupId}
        disabled={disabled}
        onChange={onGroupChange}
      />
    </section>
  );
}
