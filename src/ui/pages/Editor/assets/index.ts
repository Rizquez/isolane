import type { GraphicResource } from '@/core/diagram/types';
import { AWS_COLLECTION } from '@/ui/pages/Editor/assets/source/aws';
import { AZURE_COLLECTION } from '@/ui/pages/Editor/assets/source/azure';
import { GCP_COLLECTION } from '@/ui/pages/Editor/assets/source/gcp';
import { ISOFLOW_COLLECTION } from '@/ui/pages/Editor/assets/source/isoflow';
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
