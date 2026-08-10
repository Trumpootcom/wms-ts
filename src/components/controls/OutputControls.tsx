import { DEFAULT_HEIGHT_IN, DEFAULT_WIDTH_IN } from "../../slicer/defaults.ts";
import { CONTROL_DISPLAY_CONFIG, CONTROL_PANE_BODY_PADDING } from "../../config/controlDisplay.ts";
import PanelSection from "../ui/PanelSection.tsx";
import {
  CycleValueControlRow,
  DualValueControlRow,
} from "../ui/ValueControlRows.tsx";
import type { SlicerControlsProps } from "./controlTypes.ts";
import SectionHelpButton from "../ui/SectionHelpButton.tsx";

type OutputControlsProps = SlicerControlsProps & {
  selectedControlId: string;
  onSelectedControlChange: (controlId: string) => void;
  onHelp?: () => void;
  helpActive?: boolean;
};

export default function OutputControls({
  slicer,
  selectedControlId,
  onSelectedControlChange,
  onHelp,
  helpActive = false,
}: OutputControlsProps) {
  return (
    <PanelSection title="Output" titlePlacement="rail" bodyPadding={CONTROL_PANE_BODY_PADDING} titleAction={onHelp ? <SectionHelpButton section="Output" active={helpActive} onClick={onHelp} /> : null}>
      <div style={{ display: "grid", gap: `${CONTROL_DISPLAY_CONFIG.controlRowGapPx}px` }}>
      <DualValueControlRow
        label="Width · Height"
        selected={selectedControlId === "page-size"}
        disabled={false}
        onSelect={() => onSelectedControlChange("page-size")}
        onReset={() => slicer.setPaperSize(DEFAULT_WIDTH_IN, DEFAULT_HEIGHT_IN)}
        first={{
          kind: "numeric",
          label: "Width (in)",
          value: slicer.printedWidthIn,
          neutral: DEFAULT_WIDTH_IN,
          min: 8,
          max: 36,
          step: 0.1,
          onChange: slicer.updateWidth,
        }}
        second={{
          kind: "numeric",
          label: "Height (in)",
          value: slicer.printedHeightIn,
          neutral: DEFAULT_HEIGHT_IN,
          min: 8,
          max: 36,
          step: 0.1,
          onChange: slicer.updateHeight,
        }}
      />
      <CycleValueControlRow
        label="Maintain Aspect Ratio"
        disabled={!slicer.imageAspectRatio}
        value={slicer.maintainAspectRatio ? "true" : "false"}
        defaultValue="false"
        onChange={(value) => slicer.updateMaintainAspectRatio(value === "true")}
        options={[
          { value: "false", label: "False" },
          { value: "true", label: "True" },
        ]}
      />
      <CycleValueControlRow
        label="Paper Size"
        value={slicer.sliceSize}
        defaultValue="8x10.5"
        onChange={slicer.setSliceSize}
        options={[
          { value: "8x10.5", label: "Letter" },
          { value: "ledger", label: "Ledger" },
        ]}
      />
      <CycleValueControlRow
        label="Orientation"
        value={slicer.sliceOrientation}
        defaultValue="portrait"
        onChange={slicer.setSliceOrientation}
        options={[
          { value: "portrait", label: "Portrait" },
          { value: "landscape", label: "Landscape" },
        ]}
      />
      </div>
    </PanelSection>
  );
}
