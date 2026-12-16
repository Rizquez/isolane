import { useState } from "react";
import type { DiagramDocument } from "@/core/diagram/types";
import { IsometricViewport } from "@/ui/components/IsometricViewport";
import { applyPlacementMove } from "@/ui/components/IsometricViewport/movement";
import { GRAPHIC_CATALOG } from "@/ui/resources/catalog";
import { DEMO_ACTIVE_VIEW_ID, DEMO_DOCUMENT } from "./demo";

function App() {
  const [document, setDocument] = useState<DiagramDocument>(DEMO_DOCUMENT);
  const [selectedPlacementId, setSelectedPlacementId] = useState<string | null>(
    null,
  );
  return (
    <IsometricViewport
      document={document}
      activeViewId={DEMO_ACTIVE_VIEW_ID}
      graphicCatalog={GRAPHIC_CATALOG}
      selectedPlacementId={selectedPlacementId}
      onSelectionChange={setSelectedPlacementId}
      onPlacementMove={(request, expectedDocument) => {
        setDocument((current) =>
          applyPlacementMove(current, expectedDocument, request),
        );
      }}
    />
  );
}

export default App;
