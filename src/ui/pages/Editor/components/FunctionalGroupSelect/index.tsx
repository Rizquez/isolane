import type { FunctionalGroup } from '@/core/diagram/types';
import { useId } from 'react';
import './styles.css';

type FunctionalGroupSelectProps = Readonly<{
  groups: readonly FunctionalGroup[];
  value: string | null;
  disabled: boolean;
  disabledGroupIds?: ReadonlySet<string>;
  onChange: (groupId: string | null) => void;
}>;

export function FunctionalGroupSelect({
  groups,
  value,
  disabled,
  disabledGroupIds,
  onChange,
}: FunctionalGroupSelectProps) {
  const selectId = useId();
  return (
    <div className="functional-group-select">
      <label htmlFor={selectId}>Functional group</label>
      <select
        id={selectId}
        value={value === null ? '' : value}
        disabled={disabled}
        onChange={(event) =>
          onChange(event.target.value === '' ? null : event.target.value)
        }
      >
        <option value="">Unassigned</option>
        {groups.map((group) => (
          <option
            key={group.id}
            value={group.id}
            disabled={disabledGroupIds?.has(group.id)}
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
    </div>
  );
}
