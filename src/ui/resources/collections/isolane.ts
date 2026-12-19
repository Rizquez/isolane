import { ISOLANE_ICON_BASE_URL } from '../constants';
import type { GraphicCollection } from '../types';

export const ISOLANE_COLLECTION: GraphicCollection = {
  id: 'isolane',
  name: 'IsoLane',
  resources: [
    {
      id: 'resource-api',
      name: 'API',
      graphic: {
        kind: 'flat-icon',
        href: `${ISOLANE_ICON_BASE_URL}api.svg`,
        originalWidth: 100,
        originalHeight: 100,
      },
    },
  ],
};
