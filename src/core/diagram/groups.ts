import { clearGroupMemberships } from './membership';
import type { DiagramDocument, DiagramIssue, DiagramView } from './types';
import { validateId, validateGroupName, validateDiagram } from './validation';

export type CreateFunctionalGroupRequest = Readonly<{
  groupId: string;
  name: string;
}>;

export type CreateFunctionalGroupResult =
  | Readonly<{ status: 'created'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'invalid-request'; issues: readonly DiagramIssue[] }>;

export type RenameFunctionalGroupRequest = Readonly<{
  groupId: string;
  name: string;
}>;

export type RenameFunctionalGroupResult =
  | Readonly<{ status: 'renamed' | 'unchanged'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-group'; groupId: string }>
  | Readonly<{ status: 'invalid-name'; issues: readonly DiagramIssue[] }>;

export type RemoveFunctionalGroupRequest = Readonly<{
  groupId: string;
}>;

export type RemoveFunctionalGroupResult =
  | Readonly<{ status: 'removed'; document: DiagramDocument }>
  | Readonly<{ status: 'invalid-document'; issues: readonly DiagramIssue[] }>
  | Readonly<{ status: 'missing-group'; groupId: string }>;

function removeGroupAssociations(
  views: readonly DiagramView[],
  groupId: string,
): readonly DiagramView[] {
  let changed = false;

  const updated = views.map((view) => {
    if (!view.surfaces.some((surface) => surface.groupId === groupId))
      return view;

    changed = true;

    return {
      ...view,
      surfaces: view.surfaces.map((surface) =>
        surface.groupId === groupId ? { ...surface, groupId: null } : surface,
      ),
    };
  });

  return changed ? updated : views;
}

// Request diagnostics use $.groupId then $.name; the document is validated first
export function createFunctionalGroup(
  document: DiagramDocument,
  request: CreateFunctionalGroupRequest,
): CreateFunctionalGroupResult {
  const documentIssues = validateDiagram(document);
  if (documentIssues.length) {
    return { status: 'invalid-document', issues: documentIssues };
  }

  const issues: DiagramIssue[] = [];
  validateId(
    request.groupId,
    '$.groupId',
    issues,
    new Set(document.groups.map((group) => group.id)),
  );
  validateGroupName(request.name, '$.name', issues);
  if (issues.length) {
    return { status: 'invalid-request', issues };
  }

  return {
    status: 'created',
    document: {
      ...document,
      groups: [
        ...document.groups,
        {
          id: request.groupId,
          name: request.name,
        },
      ],
    },
  };
}

// Precedence: document, group lookup, name validation, exact name comparison
export function renameFunctionalGroup(
  document: DiagramDocument,
  request: RenameFunctionalGroupRequest,
): RenameFunctionalGroupResult {
  const documentIssues = validateDiagram(document);
  if (documentIssues.length) {
    return { status: 'invalid-document', issues: documentIssues };
  }

  const groupIndex = document.groups.findIndex(
    (group) => group.id === request.groupId,
  );
  const group = document.groups[groupIndex];
  if (!group) {
    return { status: 'missing-group', groupId: request.groupId };
  }

  const issues: DiagramIssue[] = [];
  validateGroupName(request.name, `$.groups[${groupIndex}].name`, issues);
  if (issues.length) {
    return { status: 'invalid-name', issues };
  }

  if (group.name === request.name) {
    return { status: 'unchanged', document };
  }

  return {
    status: 'renamed',
    document: {
      ...document,
      groups: document.groups.map((entry, index) =>
        index === groupIndex ? { ...group, name: request.name } : entry,
      ),
    },
  };
}

// Remove the group and clear its visual associations atomically
export function removeFunctionalGroup(
  document: DiagramDocument,
  request: RemoveFunctionalGroupRequest,
): RemoveFunctionalGroupResult {
  const documentIssues = validateDiagram(document);
  if (documentIssues.length) {
    return { status: 'invalid-document', issues: documentIssues };
  }

  const group = document.groups.find((entry) => entry.id === request.groupId);
  if (!group) {
    return { status: 'missing-group', groupId: request.groupId };
  }

  return {
    status: 'removed',
    document: {
      ...document,
      groups: document.groups.filter((entry) => entry !== group),
      elements: clearGroupMemberships(document.elements, group.id),
      views: removeGroupAssociations(document.views, group.id),
    },
  };
}
