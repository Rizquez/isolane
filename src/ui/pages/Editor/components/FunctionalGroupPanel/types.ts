import type { FunctionalGroup } from '@/core/diagram/types';

export type FunctionalGroupPanelProps = Readonly<{
  groups: readonly FunctionalGroup[];
  disabled: boolean;
  creationAvailable: boolean;
  onCreate: (name: string) => void;
  onRename: (groupId: string, name: string) => void;
  onRemove: (groupId: string) => void;
}>;
