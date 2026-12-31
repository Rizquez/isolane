import { TILE_WIDTH, UNIT_LENGTH } from '@/core/geometry/constants';

export const ISOMETRIC_RESOURCE_TARGET_BASE_WIDTH = 0.7 * TILE_WIDTH;

export const ISOMETRIC_RESOURCE_MAX_VISUAL_WIDTH = 0.75 * TILE_WIDTH;

export const ISOMETRIC_RESOURCE_MAX_VISUAL_HEIGHT = 1.75 * UNIT_LENGTH;

export const FIXED_SUPPORT_LOGICAL_SIZE = 0.7;

export const FIXED_SUPPORT_PROJECTED_HEIGHT = 0.2 * UNIT_LENGTH;

export const FIXED_SUPPORT_ICON_LOGICAL_MARGIN = 0.05;

export const ZOOM_SENSITIVITY = 0.0015;

export const PAN_THRESHOLD = 4;

export const HIT_BOUNDARY_TOLERANCE = 1e-9; // Numerical boundary tolerance in projected units, not extra screen hit padding
export const WHEEL_LINE_STEP = 16;

export const WHEEL_DELTA_LINE = 1;

export const WHEEL_DELTA_PAGE = 2;

export const SURFACE_HANDLE_SIZE = 8;

export const SURFACE_HANDLE_HIT_SIZE = 16;
