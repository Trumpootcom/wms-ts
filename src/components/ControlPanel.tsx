import type { useSlicerState } from "../hooks/useSlicerState.ts";
import GridControls from "./controls/GridControls.tsx";
import ImageControls from "./controls/ImageControls.tsx";
import OutputControls from "./controls/OutputControls.tsx";
import ProjectsPane, { ProjectActions } from "./controls/ProjectsPane.tsx";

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
      style={{
        minHeight: 0,
        display: "grid",
        gridTemplateRows: "auto minmax(0, 1fr)",
        gap: "4px",
        overflow: "hidden",
      }}
    >
      <ProjectActions slicer={slicer} />
      <div
        className="hidden-scrollbar"
        style={{
          minHeight: 0,
          display: "grid",
          gridAutoRows: "max-content",
          alignContent: "start",
          gap: "4px",
          overflowY: "auto",
          overscrollBehavior: "contain",
        }}
      >
        <ProjectsPane slicer={slicer} showActions={false} />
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
      </div>
    </aside>
  );
}

export default ControlPanel;
