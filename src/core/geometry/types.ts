export type LogicalPoint = Readonly<{
  space: 'logical';
  x: number;
  y: number;
}>;

export type ProjectedPoint = Readonly<{
  space: 'projected';
  x: number;
  y: number;
}>;

export type ScreenPoint = Readonly<{
  space: 'screen';
  x: number;
  y: number;
}>;

export type Cell = Readonly<{
  x: number;
  y: number;
}>;

export type LogicalRectangle = Readonly<{
  position: LogicalPoint;
  width: number;
  depth: number;
}>;

export type LogicalRectangleCorners = readonly [
  LogicalPoint,
  LogicalPoint,
  LogicalPoint,
  LogicalPoint,
];

export type ProjectedRectangleCorners = readonly [
  ProjectedPoint,
  ProjectedPoint,
  ProjectedPoint,
  ProjectedPoint,
];
