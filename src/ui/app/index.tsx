import { useState } from "react";
import { IsometricViewport } from "@/ui/components/IsometricViewport";
import { GRAPHIC_CATALOG } from "@/ui/resources/catalog";
import { DEMO_ACTIVE_VIEW_ID, DEMO_DOCUMENT } from "./demo";

function App() {
  const [selectedPlacementId, setSelectedPlacementId] = useState<string | null>(
    null,
  );
  return (
    <IsometricViewport
      document={DEMO_DOCUMENT}
      activeViewId={DEMO_ACTIVE_VIEW_ID}
      graphicCatalog={GRAPHIC_CATALOG}
      selectedPlacementId={selectedPlacementId}
      onSelectionChange={setSelectedPlacementId}
    />
  );
}

export default App;
