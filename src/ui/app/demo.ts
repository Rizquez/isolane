import type { DiagramDocument } from "@/core/diagram/types";

export const DEMO_ACTIVE_VIEW_ID = "view-main";

export const DEMO_DOCUMENT: DiagramDocument = {
  id: "demo-diagram",
  resources: [
    { id: "resource-server", name: "Server" },
    { id: "resource-storage", name: "Storage" },
    { id: "resource-switch", name: "Switch" },
    { id: "resource-api", name: "API" },
  ],
  elements: [
    { id: "element-server", name: "Server", resourceId: "resource-server" },
    { id: "element-storage", name: "Storage", resourceId: "resource-storage" },
    {
      id: "element-switch",
      name: "Switch-module",
      resourceId: "resource-switch",
    },
    { id: "element-api", name: "API", resourceId: "resource-api" },
    {
      id: "element-server-secondary",
      name: "Server secundario",
      resourceId: "resource-server",
    },
  ],
  views: [
    {
      id: "view-main",
      name: "Principal",
      placements: [
        {
          id: "placement-server-main",
          elementId: "element-server",
          cell: { x: 0, y: 0 },
        },
        {
          id: "placement-api-main",
          elementId: "element-api",
          cell: { x: 0, y: 1 },
        },
        {
          id: "placement-storage-main",
          elementId: "element-storage",
          cell: { x: 1, y: 0 },
        },
        {
          id: "placement-switch-main",
          elementId: "element-switch",
          cell: { x: 2, y: 1 },
        },
      ],
      surfaces: [
        {
          id: "surface-main",
          rectangle: {
            position: { space: "logical", x: -1, y: -1 },
            width: 4,
            depth: 3,
          },
        },
      ],
    },
    {
      id: "view-secondary",
      name: "Comparación",
      placements: [
        {
          id: "placement-server-secondary-view",
          elementId: "element-server",
          cell: { x: -2, y: 1 },
        },
        {
          id: "placement-other-server",
          elementId: "element-server-secondary",
          cell: { x: 1, y: -1 },
        },
      ],
      surfaces: [],
    },
  ],
};
