import type { DiagramDocument } from '@/core/diagram/types';
import { DOCUMENT_RESOURCES } from '@/ui/resources/catalog';

export const DEMO_ACTIVE_VIEW_ID = 'view-main';

export const DEMO_DOCUMENT: DiagramDocument = {
  id: 'demo-diagram',
  resources: DOCUMENT_RESOURCES,
  elements: [
    {
      groupId: null,
      id: 'element-server',
      name: 'Server',
      resourceId: 'resource-server',
    },
    {
      groupId: null,
      id: 'element-storage',
      name: 'Storage',
      resourceId: 'resource-storage',
    },
    {
      groupId: null,
      id: 'element-switch',
      name: 'Switch-module',
      resourceId: 'resource-switch',
    },
    {
      groupId: null,
      id: 'element-api',
      name: 'API',
      resourceId: 'resource-api',
    },
    {
      groupId: null,
      id: 'element-server-secondary',
      name: 'Secondary server',
      resourceId: 'resource-server',
    },
  ],
  groups: [],
  views: [
    {
      id: 'view-main',
      name: 'Main',
      placements: [
        {
          id: 'placement-server-main',
          elementId: 'element-server',
          cell: { x: 0, y: 0 },
        },
        {
          id: 'placement-api-main',
          elementId: 'element-api',
          cell: { x: 0, y: 1 },
        },
        {
          id: 'placement-storage-main',
          elementId: 'element-storage',
          cell: { x: 1, y: 0 },
        },
        {
          id: 'placement-switch-main',
          elementId: 'element-switch',
          cell: { x: 2, y: 1 },
        },
      ],
      surfaces: [
        {
          id: 'surface-main',
          groupId: null,
          rectangle: {
            position: { space: 'logical', x: -1, y: -1 },
            width: 4,
            depth: 3,
          },
        },
      ],
    },
    {
      id: 'view-secondary',
      name: 'Comparison',
      placements: [
        {
          id: 'placement-server-secondary-view',
          elementId: 'element-server',
          cell: { x: -2, y: 1 },
        },
        {
          id: 'placement-other-server',
          elementId: 'element-server-secondary',
          cell: { x: 1, y: -1 },
        },
      ],
      surfaces: [],
    },
  ],
};
