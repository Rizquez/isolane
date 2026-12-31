import type { GraphicResource } from '@/core/diagram/types';
import type {
  GraphicCatalog,
  GraphicCollection,
} from '@/ui/pages/Editor/assets/types';
import { invalidGraphicFields } from '@/ui/pages/Editor/assets/validation';
import type { MouseEvent, PointerEvent } from 'react';
import { useId } from 'react';
import './styles.css';

type ResourcePanelProps = Readonly<{
  collections: readonly GraphicCollection[];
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
  collections,
  resources,
  catalog,
  activeResourceId,
  disabled,
  onPointerDown,
  onActivate,
}: ResourcePanelProps) {
  const headingId = useId();
  const documentResources = new Map(
    resources.map((resource) => [resource.id, resource]),
  );
  return (
    <section className="resource-panel" aria-labelledby={headingId}>
      <h1 id={headingId}>Resources</h1>
      {collections.map((collection) => {
        const entries = collection.resources
          .flatMap(({ id }) => {
            const resource = documentResources.get(id);
            return resource ? [resource] : [];
          })
          .sort(
            (a, b) =>
              a.name.localeCompare(b.name, 'en') ||
              (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
          );
        if (entries.length === 0) return null;
        return (
          <details className="resource-panel-collection" key={collection.id}>
            <summary>
              <span>{collection.name}</span>
              <small>{entries.length}</small>
            </summary>
            <div className="resource-panel-items">
              {entries.map((resource) => {
                const graphic = catalog.get(resource.id);
                const invalid = graphic ? invalidGraphicFields(graphic) : [];
                const reason = !graphic
                  ? 'No graphic representation'
                  : invalid.length
                    ? 'Invalid graphic definition'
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
                    title={
                      reason ? `${resource.name}: ${reason}` : resource.name
                    }
                    onPointerDown={(event) => onPointerDown(event, resource.id)}
                    onClick={(event) => onActivate(resource.id, event)}
                  >
                    {graphic && !reason && (
                      <img src={graphic.href} alt="" draggable={false} />
                    )}
                    <span>{resource.name || 'Unnamed resource'}</span>
                    {reason && <small>{reason}</small>}
                  </button>
                );
              })}
            </div>
          </details>
        );
      })}
    </section>
  );
}
