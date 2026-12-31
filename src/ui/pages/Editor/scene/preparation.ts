import { validateDiagram } from '@/core/diagram/validation';
import type {
  DiagramDocument,
  DiagramIssue,
  DiagramView,
  ElementPlacement,
  FunctionalGroup,
  ModelElement,
} from '@/core/diagram/types';
import { getProjectedRectangleCorners } from '@/core/geometry/domain';
import type {
  LogicalRectangle,
  ProjectedRectangleCorners,
} from '@/core/geometry/types';
import type {
  FlatIconGraphic,
  GraphicCatalog,
  IsometricResourceGraphic,
} from '@/ui/pages/Editor/assets/types';
import { invalidGraphicFields } from '@/ui/pages/Editor/assets/validation';
import {
  comparePlacementDepth,
  preparePlacementGraphic,
  serializeSvgPoints,
} from './graphics';
import type {
  PreparedPlacement,
  PreparedSurface,
  ViewportGraphicIssue,
  ViewportPreparation,
} from './types';

type PlacementCandidate = Readonly<{
  placement: ElementPlacement;
  element: ModelElement;
  graphic: IsometricResourceGraphic | FlatIconGraphic;
  path: string;
}>;

function resolvePlacementCandidates(
  document: DiagramDocument,
  view: DiagramView,
  viewIndex: number,
  graphicCatalog: GraphicCatalog,
): Readonly<{
  candidates: readonly PlacementCandidate[];
  referenceIssues: readonly DiagramIssue[];
  missingGraphics: readonly ViewportGraphicIssue[];
}> {
  const elements = new Map(
    document.elements.map((element) => [element.id, element]),
  );
  const resources = new Map(
    document.resources.map((resource) => [resource.id, resource]),
  );
  const referenceIssues: DiagramIssue[] = [];
  const missingGraphics: ViewportGraphicIssue[] = [];
  const candidates: PlacementCandidate[] = view.placements.flatMap(
    (placement, index) => {
      const path = `$.views[${viewIndex}].placements[${index}]`;
      const element = elements.get(placement.elementId);
      if (!element) {
        referenceIssues.push({
          code: 'MISSING_REFERENCE',
          path: `${path}.elementId`,
        });
        return [];
      }
      const resource = resources.get(element.resourceId);
      if (!resource) {
        const elementIndex = document.elements.indexOf(element);
        referenceIssues.push({
          code: 'MISSING_REFERENCE',
          path: `$.elements[${elementIndex}].resourceId`,
        });
        return [];
      }
      const graphic = graphicCatalog.get(resource.id);
      if (!graphic) {
        missingGraphics.push({
          code: 'MISSING_GRAPHIC',
          path: `${path}.elementId`,
          placementId: placement.id,
          resourceId: resource.id,
          message: `Resource ${resource.id} (${resource.name}) has no representation in the catalog.`,
        });
        return [];
      }
      return [{ placement, element, graphic, path }];
    },
  );
  return { candidates, referenceIssues, missingGraphics };
}

function getGraphicIssues(
  candidates: readonly PlacementCandidate[],
): readonly ViewportGraphicIssue[] {
  const invalidGraphics: ViewportGraphicIssue[] = [];
  for (const { placement, element, graphic } of candidates) {
    for (const field of new Set(invalidGraphicFields(graphic))) {
      invalidGraphics.push({
        code: 'INVALID_GRAPHIC',
        path: `graphicCatalog[${JSON.stringify(element.resourceId)}].${field}`,
        placementId: placement.id,
        resourceId: element.resourceId,
        message: `Invalid graphic definition: ${element.resourceId}, field ${field}.`,
      });
    }
  }
  return invalidGraphics;
}

export function prepareSurfaceRectangle(
  source: Readonly<{ rectangle: LogicalRectangle }>,
):
  | Readonly<{
      status: 'ready';
      corners: ProjectedRectangleCorners;
      points: string;
    }>
  | Readonly<{ status: 'geometry-error'; message: string }> {
  let corners: ProjectedRectangleCorners;
  try {
    corners = getProjectedRectangleCorners(source.rectangle);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { status: 'geometry-error', message: error.message };
  }
  // Serialization remains outside the expected Geometry error boundary.
  return { status: 'ready', corners, points: serializeSvgPoints(corners) };
}

function prepareSurfaces(
  view: DiagramView,
  viewIndex: number,
  groups: ReadonlyMap<string, FunctionalGroup>,
):
  | Readonly<{ status: 'ready'; surfaces: readonly PreparedSurface[] }>
  | Extract<
      ViewportPreparation,
      { status: 'geometry-error' | 'invalid-document' }
    > {
  const surfaces: PreparedSurface[] = [];
  for (const [index, surface] of view.surfaces.entries()) {
    const result = prepareSurfaceRectangle(surface);
    if (result.status !== 'ready')
      return {
        status: 'geometry-error',
        issues: [
          {
            code: 'GEOMETRY_ERROR',
            path: `$.views[${viewIndex}].surfaces[${index}].rectangle`,
            targetId: surface.id,
            message: result.message,
          },
        ],
      };
    const group = surface.groupId === null ? null : groups.get(surface.groupId);
    if (surface.groupId !== null && !group)
      return {
        status: 'invalid-document',
        issues: [
          {
            code: 'MISSING_REFERENCE',
            path: `$.views[${viewIndex}].surfaces[${index}].groupId`,
          },
        ],
      };
    surfaces.push({
      surface,
      groupName: group ? group.name : null,
      points: result.points,
      corners: result.corners,
    });
  }
  return { status: 'ready', surfaces };
}

/**
 * Pure UI preparation for typed, immutable inputs. No SVG files are fetched here.
 */
export function prepareViewport(
  document: DiagramDocument,
  activeViewId: string,
  graphicCatalog: GraphicCatalog,
): ViewportPreparation {
  const documentIssues = validateDiagram(document);
  if (documentIssues.length > 0)
    return { status: 'invalid-document', issues: documentIssues };

  const viewIndex = document.views.findIndex(
    (view) => view.id === activeViewId,
  );
  const view = document.views[viewIndex];
  if (!view) return { status: 'missing-view', viewId: activeViewId };

  const { candidates, referenceIssues, missingGraphics } =
    resolvePlacementCandidates(document, view, viewIndex, graphicCatalog);
  if (referenceIssues.length > 0)
    return { status: 'invalid-document', issues: referenceIssues };
  if (missingGraphics.length > 0)
    return { status: 'unavailable-graphics', issues: missingGraphics };

  const invalidGraphics = getGraphicIssues(candidates);
  if (invalidGraphics.length > 0)
    return { status: 'invalid-graphics', issues: invalidGraphics };

  const placements: PreparedPlacement[] = [];
  for (const { placement, element, graphic, path } of candidates) {
    const result = preparePlacementGraphic(placement, element, graphic, path);
    if (result.status !== 'ready') return result;
    placements.push(result.entry);
  }

  const groups = new Map(document.groups.map((group) => [group.id, group]));
  const surfaces = prepareSurfaces(view, viewIndex, groups);
  if (surfaces.status !== 'ready') return surfaces;

  return {
    status: 'ready',
    placements: [...placements].sort((a, b) =>
      comparePlacementDepth(a.placement, b.placement),
    ),
    surfaces: surfaces.surfaces,
  };
}
