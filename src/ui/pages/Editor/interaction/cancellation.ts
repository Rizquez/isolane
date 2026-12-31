import type { EditorTool } from '@/ui/pages/Editor/scene/types';
import type {
  EditorCancelReason,
  EditorGesture,
} from '@/ui/pages/Editor/types';
import { isPanelGesture } from './guards';

export function shouldExitCreationTool(
  gesture: EditorGesture | null,
  tool: EditorTool,
  reason: EditorCancelReason,
): boolean {
  if (isPanelGesture(gesture)) return false;
  if (tool?.kind === 'surface') return reason === 'escape';
  const clickInsertion =
    gesture?.kind === 'scene'
      ? gesture.insertion !== null
      : !gesture && tool?.kind === 'resource';
  return clickInsertion && ['pointer', 'escape', 'blur'].includes(reason);
}

export function getGestureCancellation(
  gesture: EditorGesture | null,
  tool: EditorTool,
  reason: EditorCancelReason,
) {
  const clickToken = isPanelGesture(gesture)
    ? {
        resourceId: gesture.context.resourceId,
        pointerId: gesture.pointerId,
        allow: false,
      }
    : null;
  const notification =
    reason === 'context'
      ? 'context'
      : shouldExitCreationTool(gesture, tool, reason)
        ? 'tool'
        : null;
  return { clickToken, notification };
}
