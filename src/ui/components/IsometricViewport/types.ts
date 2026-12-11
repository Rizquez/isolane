export type ClientPosition = Readonly<{
  clientX: number;
  clientY: number;
}>;

export type PanGesture = Readonly<
  ClientPosition & {
    pointerId: number;
  }
>;
