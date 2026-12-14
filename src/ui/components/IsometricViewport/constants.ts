import { TILE_WIDTH, UNIT_LENGTH } from "@/core/geometry/constants.ts";
import type { Cell, LogicalRectangle } from "@/core/geometry/types.ts";
import type { TestIsometricResource } from "./types.ts";

export const TEST_SURFACE: LogicalRectangle = {
  position: { space: "logical", x: -1, y: -1 },
  width: 4,
  depth: 3,
};
export const TEST_RESOURCE_BASE_WIDTH = 0.7 * TILE_WIDTH;

export const FIXED_SUPPORT_LOGICAL_SIZE = 0.7;
export const FIXED_SUPPORT_PROJECTED_HEIGHT = 0.2 * UNIT_LENGTH;
export const FIXED_SUPPORT_ICON_LOGICAL_MARGIN = 0.1;
export const TEST_FIXED_SUPPORT_CELL: Cell = { x: 0, y: 1 };
export const TEST_API_ICON_URL = `${import.meta.env.BASE_URL}resources/isolane/api.svg`;

const isoflowResourceBaseUrl = `${import.meta.env.BASE_URL}resources/isoflow/`;

export const TEST_ISOMETRIC_RESOURCES: readonly TestIsometricResource[] = [
  {
    name: "Server",
    href: `${isoflowResourceBaseUrl}server.svg`,
    cell: { x: 0, y: 0 },
    originalWidth: 543.52399,
    originalHeight: 508.85101,
    approximateBaseWidth: 375,
    approximateAnchor: { x: 271.47, y: 360.85 },
  },
  {
    name: "Storage",
    href: `${isoflowResourceBaseUrl}storage.svg`,
    cell: { x: 1, y: 0 },
    originalWidth: 567.11798,
    originalHeight: 554.586,
    approximateBaseWidth: 360,
    approximateAnchor: { x: 282.77, y: 386.28 },
  },
  {
    name: "Switch-module",
    href: `${isoflowResourceBaseUrl}switch-module.svg`,
    cell: { x: 2, y: 1 },
    originalWidth: 701.40002,
    originalHeight: 477,
    approximateBaseWidth: 508,
    approximateAnchor: { x: 334.35, y: 291.5 },
  },
];
export const ZOOM_SENSITIVITY = 0.0015;
export const WHEEL_LINE_STEP = 16;

export const WHEEL_DELTA_LINE = 1;
export const WHEEL_DELTA_PAGE = 2;
