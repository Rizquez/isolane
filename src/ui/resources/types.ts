export type IsometricResourceGraphic = Readonly<{
  kind: "isometric";
  href: string;
  originalWidth: number;
  originalHeight: number;
  approximateBaseWidth: number;
  approximateAnchor: Readonly<{ x: number; y: number }>;
}>;

export type FlatIconGraphic = Readonly<{
  kind: "flat-icon";
  href: string;
  // Source metadata; the SVG's own viewBox supplies its intrinsic aspect ratio.
  originalWidth: number;
  originalHeight: number;
}>;

export type GraphicCatalog = ReadonlyMap<
  string,
  IsometricResourceGraphic | FlatIconGraphic
>;
