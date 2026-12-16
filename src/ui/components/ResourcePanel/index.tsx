import { useId } from "react";
import type { PointerEvent, MouseEvent } from "react";
import type { GraphicResource } from "@/core/diagram/types";
import type { GraphicCatalog } from "@/ui/resources/types";
import { invalidGraphicFields } from "@/ui/resources/utils";
import "./styles.css";

type ResourcePanelProps = Readonly<{
  resources: readonly GraphicResource[];
  catalog: GraphicCatalog;
  activeResourceId: string | null;
  disabled: boolean;
  onPointerDown: (
    event: PointerEvent<HTMLButtonElement>,
    resourceId: string,
  ) => void;
  onActivate: (
    resourceId: string,
    event: MouseEvent<HTMLButtonElement>,
  ) => void;
}>;

export function ResourcePanel({
  resources,
  catalog,
  activeResourceId,
  disabled,
  onPointerDown,
  onActivate,
}: ResourcePanelProps) {
  const headingId = useId();
  return (
    <section className="resource-panel" aria-labelledby={headingId}>
      <h1 id={headingId}>Recursos</h1>
      <div className="resource-panel-items">
        {resources.map((resource) => {
          const graphic = catalog.get(resource.id);
          const invalid = graphic ? invalidGraphicFields(graphic) : [];
          const reason = !graphic
            ? "Sin representación gráfica"
            : invalid.length
              ? "Definición gráfica inválida"
              : null;
          return (
            <button
              key={resource.id}
              type="button"
              data-resource-button=""
              draggable={false}
              className="resource-panel-button"
              disabled={disabled || reason !== null}
              aria-pressed={activeResourceId === resource.id}
              onPointerDown={(event) => onPointerDown(event, resource.id)}
              onClick={(event) => onActivate(resource.id, event)}
            >
              {graphic && !reason && (
                <img src={graphic.href} alt="" draggable={false} />
              )}
              <span>{resource.name || "Recurso sin nombre"}</span>
              {reason && <small>{reason}</small>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
