import type { Camera } from "./types.ts";

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4;

export const DEFAULT_CAMERA: Camera = Object.freeze({
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
});
