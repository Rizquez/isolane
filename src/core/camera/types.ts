export type ViewportSize = Readonly<{
  width: number;
  height: number;
}>;

export type Camera = Readonly<{
  offsetX: number;
  offsetY: number;
  zoom: number;
}>;

export type CameraTransform = Readonly<{
  scale: number;
  translateX: number;
  translateY: number;
}>;
