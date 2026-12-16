import type { CameraTransform } from "@/core/camera/types.ts";
import { invalidGraphicFields } from "@/ui/resources/utils";
import { validateDiagram } from "@/core/diagram/domain";
import type {
  DiagramDocument,
  DiagramIssue,
  ElementPlacement,
  ModelElement,
} from "@/core/diagram/types";
import {
  getProjectedCellCorners,
  getProjectedRectangleCorners,
  logicalToProjected,
} from "@/core/geometry/domain.ts";
import type {
  Cell,
  ProjectedPoint,
  ProjectedRectangleCorners,
  ScreenPoint,
} from "@/core/geometry/types.ts";
import type {
  FlatIconGraphic,
  GraphicCatalog,
  IsometricResourceGraphic,
} from "@/ui/resources/types";
import {
  FIXED_SUPPORT_ICON_LOGICAL_MARGIN,
  FIXED_SUPPORT_LOGICAL_SIZE,
  FIXED_SUPPORT_PROJECTED_HEIGHT,
  ISOMETRIC_RESOURCE_TARGET_BASE_WIDTH,
  WHEEL_DELTA_LINE,
  WHEEL_DELTA_PAGE,
  WHEEL_LINE_STEP,
} from "./constants.ts";
import type {
  FixedSupportFaceCorners,
  FixedSupportLayout,
  IsometricResourceLayout,
  PreparedPlacement,
  PlacementPreparation,
  GraphicAtCellResult,
  PreparedSurface,
  ViewportGraphicIssue,
  ViewportPreparation,
} from "./types.ts";
import {
  getIsometricHitBounds,
  hasUsableSupportFaces,
  isUsableHitBounds,
} from "./selection";

export function getFixedSupportLayout(cell: Cell) {
  const inset = (1 - FIXED_SUPPORT_LOGICAL_SIZE) / 2;
  const baseCorners = getProjectedCellCorners(cell, inset);
  const elevate = (point: ProjectedPoint): ProjectedPoint => ({
    ...point,
    y: point.y - FIXED_SUPPORT_PROJECTED_HEIGHT,
  });
  const topFace: FixedSupportFaceCorners = [
    elevate(baseCorners[0]),
    elevate(baseCorners[1]),
    elevate(baseCorners[2]),
    elevate(baseCorners[3]),
  ];
  const positiveYFace: FixedSupportFaceCorners = [
    topFace[3],
    topFace[2],
    baseCorners[2],
    baseCorners[3],
  ];
  const positiveXFace: FixedSupportFaceCorners = [
    topFace[2],
    topFace[1],
    baseCorners[1],
    baseCorners[2],
  ];

  const iconCorners = getProjectedCellCorners(
    cell,
    inset + FIXED_SUPPORT_ICON_LOGICAL_MARGIN,
  );
  const iconOrigin = elevate(iconCorners[0]);
  const a = iconCorners[1].x - iconCorners[0].x;
  const b = iconCorners[1].y - iconCorners[0].y;
  const c = iconCorners[3].x - iconCorners[0].x;
  const d = iconCorners[3].y - iconCorners[0].y;
  const labelPosition = logicalToProjected({
    space: "logical",
    x: cell.x + 0.5,
    y: cell.y + 0.5,
  });

  return {
    topFace,
    positiveYFace,
    positiveXFace,
    iconTransform: `matrix(${a} ${b} ${c} ${d} ${iconOrigin.x} ${iconOrigin.y})`,
    labelPosition,
    label: `(${cell.x},${cell.y})`,
  };
}

export function getIsometricResourceLayout(
  graphic: IsometricResourceGraphic,
  cell: Cell,
): IsometricResourceLayout {
  const labelPosition = logicalToProjected({
    space: "logical",
    x: cell.x + 0.5,
    y: cell.y + 0.5,
  });
  const scale =
    ISOMETRIC_RESOURCE_TARGET_BASE_WIDTH / graphic.approximateBaseWidth;

  return {
    scale,
    x: labelPosition.x - graphic.approximateAnchor.x * scale,
    y: labelPosition.y - graphic.approximateAnchor.y * scale,
    width: graphic.originalWidth * scale,
    height: graphic.originalHeight * scale,
    labelPosition,
    label: `(${cell.x},${cell.y})`,
  };
}

export function compareCellDepth(a: Cell, b: Cell): number {
  const aDepth = BigInt(a.x) + BigInt(a.y);
  const bDepth = BigInt(b.x) + BigInt(b.y);
  if (aDepth !== bDepth) return aDepth < bDepth ? -1 : 1;
  return a.x < b.x ? -1 : a.x > b.x ? 1 : 0;
}

export function comparePlacementDepth(
  a: ElementPlacement,
  b: ElementPlacement,
): number {
  const depth = compareCellDepth(a.cell, b.cell);
  return depth || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** Renderer data only: no model or placement identities are fabricated. */
export function prepareGraphicAtCell(
  graphic: IsometricResourceGraphic | FlatIconGraphic,
  cell: Cell,
): GraphicAtCellResult {
  if (graphic.kind === "isometric") {
    const layout = getIsometricResourceLayout(graphic, cell);
    if (
      ![
        layout.scale,
        layout.x,
        layout.y,
        layout.width,
        layout.height,
        layout.labelPosition.x,
        layout.labelPosition.y,
      ].every(Number.isFinite)
    )
      return {
        status: "invalid-graphics",
        code: "NON_FINITE_LAYOUT",
        message: "La imagen produce coordenadas o dimensiones no finitas.",
      };
    const hitBounds = getIsometricHitBounds(graphic, layout);
    if (!isUsableHitBounds(hitBounds))
      return {
        status: "invalid-graphics",
        code: "INVALID_HIT_BOUNDS",
        message:
          "El área de interacción proyectada debe ser finita y no degenerada.",
      };
    return {
      status: "ready",
      graphic: { kind: "isometric", graphic, layout, hitBounds },
    };
  }
  let layout: FixedSupportLayout;
  try {
    layout = getFixedSupportLayout(cell);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { status: "geometry-error", message: error.message };
  }
  const values = [
    ...[layout.topFace, layout.positiveXFace, layout.positiveYFace].flatMap(
      (face) => face.flatMap((point) => [point.x, point.y]),
    ),
    layout.labelPosition.x,
    layout.labelPosition.y,
    ...layout.iconTransform.slice(7, -1).split(" ").map(Number),
  ];
  if (!values.every(Number.isFinite))
    return {
      status: "invalid-graphics",
      code: "NON_FINITE_LAYOUT",
      message: "El soporte produce resultados no finitos.",
    };
  if (!hasUsableSupportFaces(layout))
    return {
      status: "invalid-graphics",
      code: "INVALID_HIT_BOUNDS",
      message:
        "Las caras de interacción del soporte deben ser finitas y no degeneradas.",
    };
  return { status: "ready", graphic: { kind: "flat-icon", graphic, layout } };
}

/** Adds persistent identities and the original diagnostic paths to graphical data. */
export function preparePlacementGraphic(
  placement: ElementPlacement,
  element: ModelElement,
  graphic: IsometricResourceGraphic | FlatIconGraphic,
  path: string,
): PlacementPreparation {
  const result = prepareGraphicAtCell(graphic, placement.cell);
  if (result.status === "ready")
    return {
      status: "ready",
      entry: { ...result.graphic, placement, element },
    };
  if (result.status === "geometry-error")
    return {
      status: "geometry-error",
      issues: [
        {
          code: "GEOMETRY_ERROR",
          path: `${path}.cell`,
          targetId: placement.id,
          message: result.message,
        },
      ],
    };
  const message =
    result.code === "NON_FINITE_LAYOUT"
      ? graphic.kind === "isometric"
        ? `La representación de ${element.resourceId} produce coordenadas o dimensiones no finitas.`
        : `El soporte de ${element.resourceId} produce resultados no finitos.`
      : result.message;
  return {
    status: "invalid-graphics",
    issues: [
      {
        code: result.code,
        path,
        placementId: placement.id,
        resourceId: element.resourceId,
        message,
      },
    ],
  };
}

/** Pure UI preparation for typed, immutable inputs. No SVG files are fetched here. */
export function prepareViewport(
  document: DiagramDocument,
  activeViewId: string,
  graphicCatalog: GraphicCatalog,
): ViewportPreparation {
  const documentIssues = validateDiagram(document);
  if (documentIssues.length > 0)
    return { status: "invalid-document", issues: documentIssues };

  const viewIndex = document.views.findIndex(
    (view) => view.id === activeViewId,
  );
  const view = document.views[viewIndex];
  if (!view) return { status: "missing-view", viewId: activeViewId };

  const elements = new Map(
    document.elements.map((element) => [element.id, element]),
  );
  const resources = new Map(
    document.resources.map((resource) => [resource.id, resource]),
  );
  const referenceIssues: DiagramIssue[] = [];
  const missingGraphics: ViewportGraphicIssue[] = [];
  const candidates = view.placements.flatMap((placement, index) => {
    const path = `$.views[${viewIndex}].placements[${index}]`;
    const element = elements.get(placement.elementId);
    if (!element) {
      referenceIssues.push({
        code: "MISSING_REFERENCE",
        path: `${path}.elementId`,
      });
      return [];
    }
    const resource = resources.get(element.resourceId);
    if (!resource) {
      const elementIndex = document.elements.indexOf(element);
      referenceIssues.push({
        code: "MISSING_REFERENCE",
        path: `$.elements[${elementIndex}].resourceId`,
      });
      return [];
    }
    const graphic = graphicCatalog.get(resource.id);
    if (!graphic) {
      missingGraphics.push({
        code: "MISSING_GRAPHIC",
        path: `${path}.elementId`,
        placementId: placement.id,
        resourceId: resource.id,
        message: `El recurso ${resource.id} (${resource.name}) no tiene representación en el catálogo.`,
      });
      return [];
    }
    return [{ placement, element, graphic, path }];
  });
  if (referenceIssues.length > 0)
    return { status: "invalid-document", issues: referenceIssues };
  if (missingGraphics.length > 0)
    return { status: "unavailable-graphics", issues: missingGraphics };

  const invalidGraphics: ViewportGraphicIssue[] = [];
  for (const { placement, element, graphic } of candidates) {
    for (const field of new Set(invalidGraphicFields(graphic))) {
      invalidGraphics.push({
        code: "INVALID_GRAPHIC",
        path: `graphicCatalog[${JSON.stringify(element.resourceId)}].${field}`,
        placementId: placement.id,
        resourceId: element.resourceId,
        message: `Definición gráfica inválida: ${element.resourceId}, campo ${field}.`,
      });
    }
  }
  if (invalidGraphics.length > 0)
    return { status: "invalid-graphics", issues: invalidGraphics };

  const placements: PreparedPlacement[] = [];
  for (const { placement, element, graphic, path } of candidates) {
    const result = preparePlacementGraphic(placement, element, graphic, path);
    if (result.status !== "ready") return result;
    placements.push(result.entry);
  }

  const surfaces: PreparedSurface[] = [];
  for (const [index, surface] of view.surfaces.entries()) {
    let corners: ProjectedRectangleCorners;
    try {
      corners = getProjectedRectangleCorners(surface.rectangle);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      return {
        status: "geometry-error",
        issues: [
          {
            code: "GEOMETRY_ERROR",
            path: `$.views[${viewIndex}].surfaces[${index}].rectangle`,
            targetId: surface.id,
            message: error.message,
          },
        ],
      };
    }
    surfaces.push({ surface, points: serializeSvgPoints(corners) });
  }

  return {
    status: "ready",
    placements: [...placements].sort((a, b) =>
      comparePlacementDepth(a.placement, b.placement),
    ),
    surfaces,
  };
}

export function clientToScreen(
  clientX: number,
  clientY: number,
  viewportLeft: number,
  viewportTop: number,
): ScreenPoint {
  return {
    space: "screen",
    x: clientX - viewportLeft,
    y: clientY - viewportTop,
  };
}

export function normalizeWheelDelta(
  deltaY: number,
  deltaMode: number,
  viewportHeight: number,
): number {
  if (deltaMode === WHEEL_DELTA_LINE) return deltaY * WHEEL_LINE_STEP;
  if (deltaMode === WHEEL_DELTA_PAGE) return deltaY * viewportHeight;
  return deltaY;
}

export function serializeSvgPoints(points: readonly ProjectedPoint[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(" ");
}

export function serializeCameraTransform(transform: CameraTransform): string {
  return `matrix(${transform.scale} 0 0 ${transform.scale} ${transform.translateX} ${transform.translateY})`;
}
