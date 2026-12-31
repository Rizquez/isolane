import { useState } from 'react';
import type { ChangeEvent, FormEvent, KeyboardEvent } from 'react';
import type { FunctionalGroup } from '@/core/diagram/types';
import type { FunctionalGroupPanelProps } from '../types';

export function useFunctionalGroupPanel({
  disabled,
  creationAvailable,
  onCreate,
  onRename,
}: Pick<
  FunctionalGroupPanelProps,
  'disabled' | 'creationAvailable' | 'onCreate' | 'onRename'
>) {
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<Readonly<{
    groupId: string;
    name: string;
  }> | null>(null);
  const invalidName = name.length > 0 && name.trim().length === 0;
  const onCreateKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setName('');
    }
  };
  const onCreateSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled || !creationAvailable || !name.trim()) return;
    onCreate(name);
    setName('');
  };
  const onCreateChange = (event: ChangeEvent<HTMLInputElement>) =>
    setName(event.target.value);
  const onRenameSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled || !editing || !editing.name.trim()) return;
    onRename(editing.groupId, editing.name);
    setEditing(null);
  };
  const onRenameKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setEditing(null);
    }
  };
  const onRenameChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (!editing) return;
    setEditing({
      groupId: editing.groupId,
      name: event.target.value,
    });
  };
  function beginRename(group: FunctionalGroup) {
    setEditing({ groupId: group.id, name: group.name });
  }
  function cancelRename() {
    setEditing(null);
  }
  return {
    name,
    editing,
    invalidName,
    onCreateKeyDown,
    onCreateSubmit,
    onCreateChange,
    onRenameSubmit,
    onRenameKeyDown,
    onRenameChange,
    beginRename,
    cancelRename,
  };
}
