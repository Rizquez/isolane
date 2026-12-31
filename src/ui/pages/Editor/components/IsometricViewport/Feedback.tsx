import type { IsometricViewportProps } from './types';
import type { ViewportPreparation } from '@/ui/pages/Editor/scene/types';
import { getViewportStatusMessage } from './presentation';

function renderViewportDiagnostics(preparation: ViewportPreparation) {
  return (
    preparation.status !== 'ready' && (
      <div className="viewport-diagnostics" role="alert">
        <p>Cannot render the view.</p>
        {preparation.status === 'missing-view' ? (
          <p>View not found: {preparation.viewId}</p>
        ) : (
          <ul>
            {preparation.issues.map((issue) => (
              <li
                key={JSON.stringify([
                  issue.code,
                  issue.path,
                  'placementId' in issue ? issue.placementId : '',
                ])}
              >
                <strong>{issue.code}</strong>: {issue.path}
                {'placementId' in issue && (
                  <>
                    {' '}
                    — Placement {issue.placementId}, resource {issue.resourceId}
                    .
                  </>
                )}
                {'targetId' in issue && <> — {issue.targetId}.</>}
                {'message' in issue && <> {issue.message}</>}
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  );
}

export function ViewportFeedback({
  preparation,
  insertionActive,
  invalidDestination,
  isMoving,
  selectedPlacement,
  selectedSurface,
  surfaceCreationActive,
  surfaceEditMode,
}: IsometricViewportProps) {
  return (
    <>
      <span
        className="viewport-selection-status"
        role="status"
        aria-atomic="true"
      >
        {getViewportStatusMessage(
          insertionActive,
          invalidDestination,
          isMoving,
          selectedPlacement,
          selectedSurface,
          surfaceCreationActive,
          surfaceEditMode,
        )}
      </span>
      {renderViewportDiagnostics(preparation)}
    </>
  );
}
