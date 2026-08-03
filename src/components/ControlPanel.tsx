import type { useSlicerState } from "../hooks/useSlicerState.ts";
import GridControls from "./controls/GridControls.tsx";
import ImageControls from "./controls/ImageControls.tsx";
import OutputControls from "./controls/OutputControls.tsx";
import ProjectsPane from "./controls/ProjectsPane.tsx";

type ControlPanelProps = {
  slicer: ReturnType<typeof useSlicerState>;
  selectedImageControlId: string;
  onSelectedImageControlChange: (controlId: string) => void;
};

function ControlPanel({
  slicer,
  selectedImageControlId,
  onSelectedImageControlChange,
}: ControlPanelProps) {
  return (
    <aside
      className="hidden-scrollbar"
      style={{
        minHeight: 0,
        display: "grid",
        gridAutoRows: "max-content",
        alignContent: "start",
        gap: "4px",
        overflowY: "auto",
      }}
    >
      <ProjectsPane slicer={slicer} />
      <ImageControls
        slicer={slicer}
        selectedControlId={selectedImageControlId}
        onSelectedControlChange={onSelectedImageControlChange}
      />
      <GridControls
        slicer={slicer}
        selectedControlId={selectedImageControlId}
        onSelectedControlChange={onSelectedImageControlChange}
      />
      <OutputControls
        slicer={slicer}
        selectedControlId={selectedImageControlId}
        onSelectedControlChange={onSelectedImageControlChange}
      />
    </aside>
  );
}

export default ControlPanel;
