import type { GraphicCatalog } from "./types";

const resourceBaseUrl = `${import.meta.env.BASE_URL}resources/`;

export const GRAPHIC_CATALOG: GraphicCatalog = new Map([
  [
    "resource-server",
    {
      kind: "isometric",
      href: `${resourceBaseUrl}isoflow/server.svg`,
      originalWidth: 543.52399,
      originalHeight: 508.85101,
      approximateBaseWidth: 375,
      approximateAnchor: { x: 271.47, y: 360.85 },
      approximateHitBounds: { x: 83, y: 0, width: 377, height: 473 },
    },
  ],
  [
    "resource-storage",
    {
      kind: "isometric",
      href: `${resourceBaseUrl}isoflow/storage.svg`,
      originalWidth: 567.11798,
      originalHeight: 554.586,
      approximateBaseWidth: 360,
      approximateAnchor: { x: 282.77, y: 386.28 },
      approximateHitBounds: { x: 104, y: 0, width: 361, height: 484 },
    },
  ],
  [
    "resource-switch",
    {
      kind: "isometric",
      href: `${resourceBaseUrl}isoflow/switch-module.svg`,
      originalWidth: 701.40002,
      originalHeight: 477,
      approximateBaseWidth: 508,
      approximateAnchor: { x: 334.35, y: 291.5 },
      approximateHitBounds: { x: 80, y: 30, width: 509, height: 411 },
    },
  ],
  [
    "resource-api",
    {
      kind: "flat-icon",
      href: `${resourceBaseUrl}isolane/api.svg`,
      originalWidth: 100,
      originalHeight: 100,
    },
  ],
]);
