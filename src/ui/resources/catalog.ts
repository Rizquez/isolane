import type { GraphicResource } from '@/core/diagram/types';
import { ISOFLOW_COLLECTION } from './collections/isoflow';
import { ISOLANE_COLLECTION } from './collections/isolane';
import type { GraphicCatalog, GraphicCollection } from './types';

export const GRAPHIC_COLLECTIONS: readonly GraphicCollection[] = [
  ISOFLOW_COLLECTION,
  ISOLANE_COLLECTION,
];

const resources = GRAPHIC_COLLECTIONS.flatMap(
  (collection) => collection.resources,
);

export const GRAPHIC_CATALOG: GraphicCatalog = new Map(
  resources.map((resource) => [resource.id, resource.graphic]),
);

// The document receives only its existing domain contract, never UI metadata
export const DOCUMENT_RESOURCES: readonly GraphicResource[] = resources.map(
  ({ id, name }) => ({
    id,
    name,
  }),
);
