import type { EditorTool } from '@/ui/pages/Editor/scene/types';
import type { EditorGesture } from '@/ui/pages/Editor/types';
import { isPanelGesture } from './guards';

type EditorKey = Readonly<{
  key: string;
  defaultPrevented: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}>;

type KeyAction =
  | Readonly<{ kind: 'none'; clearClick: boolean }>
  | Readonly<{ kind: 'escape'; clearClick: boolean; clearSelection: boolean }>
  | Readonly<{ kind: 'remove'; clearClick: boolean }>;

export function getEditorKeyAction(
  event: EditorKey,
  isComposing: boolean,
  viewportFocus: boolean,
  toolFocus: boolean,
  gesture: EditorGesture | null,
  tool: EditorTool,
): KeyAction {
  const clearClick = event.key === 'Enter' || event.key === ' ';
  if (event.defaultPrevented) return { kind: 'none', clearClick };
  if (event.key === 'Escape' && (viewportFocus || toolFocus)) {
    const panelGesture = isPanelGesture(gesture);
    const insertion = tool !== null || panelGesture;
    return {
      kind: 'escape',
      clearClick,
      clearSelection:
        gesture?.kind !== 'surface-edit' &&
        !panelGesture &&
        !insertion &&
        viewportFocus,
    };
  }
  if (
    !viewportFocus ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey ||
    isComposing ||
    !['Delete', 'Backspace'].includes(event.key)
  )
    return { kind: 'none', clearClick };
  return { kind: 'remove', clearClick };
}
