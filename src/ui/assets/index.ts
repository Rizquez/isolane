import type { GraphicResource } from '@/core/diagram/types';
import { ISOFLOW_COLLECTION } from './source/isoflow';
import { AWS_COLLECTION } from './source/aws';
import { AZURE_COLLECTION } from './source/azure';
import { GCP_COLLECTION } from './source/gcp';
import type { GraphicCatalog, GraphicCollection } from './types';

export const GRAPHIC_COLLECTIONS: readonly GraphicCollection[] = [
  ISOFLOW_COLLECTION,
  AWS_COLLECTION,
  AZURE_COLLECTION,
  GCP_COLLECTION,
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
