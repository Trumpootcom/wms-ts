import type { useSlicerState } from "../hooks/useSlicerState.ts";
import GridControls from "./controls/GridControls.tsx";
import ImageControls from "./controls/ImageControls.tsx";
import OutputControls from "./controls/OutputControls.tsx";
import ProjectsPane, { ProjectActions } from "./controls/ProjectsPane.tsx";
import type { HelpTopic } from "../help/topics.ts";

type ControlPanelProps = {
  slicer: ReturnType<typeof useSlicerState>;
  selectedImageControlId: string;
  onSelectedImageControlChange: (controlId: string) => void;
  activeHelpTopic: HelpTopic | null;
  onToggleHelp: (topic: HelpTopic) => void;
  onShowHistory: (projectId: string) => void;
};

function ControlPanel({
  slicer,
  selectedImageControlId,
  onSelectedImageControlChange,
  activeHelpTopic,
  onToggleHelp,
  onShowHistory,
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
        <ProjectsPane slicer={slicer} showActions={false} onHelp={() => onToggleHelp("projects")} helpActive={activeHelpTopic === "projects"} onShowHistory={onShowHistory} />
        <ImageControls
          slicer={slicer}
          selectedControlId={selectedImageControlId}
          onSelectedControlChange={onSelectedImageControlChange}
          onHelp={() => onToggleHelp("image")}
          helpActive={activeHelpTopic === "image"}
        />
        <GridControls
          slicer={slicer}
          selectedControlId={selectedImageControlId}
          onSelectedControlChange={onSelectedImageControlChange}
          onHelp={() => onToggleHelp("grid")}
          helpActive={activeHelpTopic === "grid"}
        />
        <OutputControls
          slicer={slicer}
          selectedControlId={selectedImageControlId}
          onSelectedControlChange={onSelectedImageControlChange}
          onHelp={() => onToggleHelp("output")}
          helpActive={activeHelpTopic === "output"}
        />
      </div>
    </aside>
  );
}

export default ControlPanel;
