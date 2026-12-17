export type IsometricResourceGraphic = Readonly<{
  kind: "isometric";
  href: string;
  originalWidth: number;
  originalHeight: number;
  approximateBaseWidth: number;
  approximateAnchor: Readonly<{ x: number; y: number }>;
  // Estimated interaction area, not an exact silhouette or a base footprint.
  approximateHitBounds: Readonly<{
    x: number;
    y: number;
    width: number;
    height: number;
  }>;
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

/** Catalog classification belongs to UI, independently of document grouping. */
export type CatalogResource = Readonly<{
  id: string;
  name: string;
  graphic: IsometricResourceGraphic | FlatIconGraphic;
}>;

export type GraphicCollection = Readonly<{
  id: string;
  name: string;
  resources: readonly CatalogResource[];
}>;
