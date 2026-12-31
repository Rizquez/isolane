import { getRectangleCorners } from '@/core/geometry/domain';
import type { Cell, LogicalRectangle } from '@/core/geometry/types';
import type {
  DiagramDocument,
  DiagramIssue,
  DiagramView,
  ModelElement,
} from './types';
import { validateDiagram, validateGroupAssignment } from './validation';

// Compare the mathematical integer-plus-half center without rounding an unsafe sum
// Different integer parts determine the order
// An integer boundary is below the center in the same interval
// A noninteger boundary implies that half-integers in this interval are representable,
// so only that branch forms the midpoint
function compareCellCenter(coordinate: number, boundary: number): number {
  const integer = Math.floor(boundary);
  if (coordinate < integer) return -1;
  if (coordinate > integer) return 1;

  if (Number.isInteger(boundary)) return 1;

  const midpoint = coordinate + 0.5;
  if (midpoint < boundary) return -1;
  if (midpoint > boundary) return 1;

  return 0;
}

function containsCellCenter(rectangle: LogicalRectangle, cell: Cell): boolean {
  const [minimum, , maximum] = getRectangleCorners(rectangle);
  return (
    compareCellCenter(cell.x, minimum.x) >= 0 &&
    compareCellCenter(cell.x, maximum.x) < 0 &&
    compareCellCenter(cell.y, minimum.y) >= 0 &&
    compareCellCenter(cell.y, maximum.y) < 0
  );
}

// Only linked surfaces participate; their original drawing order is preserved
export function resolveCellGroup(view: DiagramView, cell: Cell): string | null {
  for (let index = view.surfaces.length - 1; index >= 0; index -= 1) {
    const surface = view.surfaces[index];
    if (
      surface.groupId !== null &&
      containsCellCenter(surface.rectangle, cell)
    ) {
      return surface.groupId;
    }
  }
  return null;
}

export function resolveMoveGroup(
  view: DiagramView,
  element: ModelElement,
  origin: Cell,
  destination: Cell,
): string | null {
  const destinationGroup = resolveCellGroup(view, destination);
  if (destinationGroup !== null) return destinationGroup;

  const ownSurface = view.surfaces.find(
    (surface) =>
      surface.groupId !== null && surface.groupId === element.groupId,
  );

  return ownSurface && containsCellCenter(ownSurface.rectangle, origin)
    ? null
    : element.groupId;
}

export function updateElementGroup(
  elements: readonly ModelElement[],
  element: ModelElement,
  groupId: string | null,
): readonly ModelElement[] {
  if (element.groupId === groupId) return elements;
  return elements.map((entry) =>
    entry === element ? { ...element, groupId } : entry,
  );
}

export function clearGroupMemberships(
  elements: readonly ModelElement[],
  groupId: string,
): readonly ModelElement[] {
  if (!elements.some((element) => element.groupId === groupId)) return elements;
  return elements.map((element) =>
    element.groupId === groupId ? { ...element, groupId: null } : element,
  );
}

export type SetElementGroupRequest = Readonly<{
  elementId: string;
  groupId: string | null;
}>;

export type SetElementGroupResult =
  | Readonly<{ status: 'updated' | 'unchanged'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-element'; elementId: string }>
  | Readonly<{ status: 'invalid-group-id'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-group'; groupId: string }>;

// Precedence: document, element lookup, request group identity/existence, unchanged
export function setElementGroup(
  document: DiagramDocument,
  request: SetElementGroupRequest,
): SetElementGroupResult {
  const issues = validateDiagram(document);
  if (issues.length) {
    return { status: 'invalid-document', issues };
  }

  const element = document.elements.find(
    (entry) => entry.id === request.elementId,
  );
  if (!element) {
    return { status: 'missing-element', elementId: request.elementId };
  }

  const groupIssue = validateGroupAssignment(document, request.groupId);
  if (groupIssue) return groupIssue;

  if (element.groupId === request.groupId) {
    return { status: 'unchanged', document };
  }

  return {
    status: 'updated',
    document: {
      ...document,
      elements: updateElementGroup(document.elements, element, request.groupId),
    },
  };
}
