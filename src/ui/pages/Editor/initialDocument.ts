import type { DiagramDocument } from '@/core/diagram/types';
import { DOCUMENT_RESOURCES } from '@/ui/pages/Editor/assets';

export const INITIAL_ACTIVE_VIEW_ID = 'view-main';

export const INITIAL_DOCUMENT: DiagramDocument = {
  id: 'diagram',
  resources: DOCUMENT_RESOURCES,
  elements: [],
  groups: [],
  views: [
    {
      id: INITIAL_ACTIVE_VIEW_ID,
      name: 'Main',
      placements: [],
      surfaces: [],
    },
  ],
};
