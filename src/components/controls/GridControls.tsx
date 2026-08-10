import {
  GRID_COLOR_PICKER_CONFIG,
  gridColorFromHueLightness,
  gridColorToHueLightness,
  resolveGridColor,
} from "../../slicer/gridConstants.ts";
import { CONTROL_DISPLAY_CONFIG, CONTROL_PANE_BODY_PADDING } from "../../config/controlDisplay.ts";
import {
  GRID_LINE_STYLE_LABELS,
  GRID_LINE_STYLE_ORDER,
  gridModeFromStyleIndex,
  styleIndexFromGridMode,
} from "../../slicer/gridLinePatternConfig.ts";
import { theme } from "../../theme.ts";
import PanelSection from "../ui/PanelSection.tsx";
import ControlRowShell from "../ui/ControlRowShell.tsx";
import GridStyleGlyph from "../ui/GridStyleGlyph.tsx";
import { DualValueControlRow } from "../ui/ValueControlRows.tsx";
import { SingleValueControlRow } from "../ui/ValueControlRows.tsx";
import { CycleValueControlRow } from "../ui/ValueControlRows.tsx";
import { getBottomControl } from "../bottomControls/controlRegistry.ts";
import {
  isoDisplayAngleFromInternal,
  isoInternalAngleFromDisplay,
} from "../../slicer/gridControlConfig.ts";
import type { SlicerControlsProps } from "./controlTypes.ts";
import SectionHelpButton from "../ui/SectionHelpButton.tsx";

type GridControlsProps = SlicerControlsProps & {
  selectedControlId: string;
  onSelectedControlChange: (controlId: string) => void;
  onHelp?: () => void;
  helpActive?: boolean;
};

export default function GridControls({
  slicer,
  selectedControlId,
  onSelectedControlChange,
  onHelp,
  helpActive = false,
}: GridControlsProps) {
  const selectedGridColor = gridColorToHueLightness(slicer.gridColor);
  const gridColorAtDefault =
    selectedGridColor.hue === GRID_COLOR_PICKER_CONFIG.defaultHue &&
    selectedGridColor.lightness === GRID_COLOR_PICKER_CONFIG.defaultLightness;
  const gridStyleIndex = styleIndexFromGridMode(slicer.gridMode);
  const gridStyleControl = getBottomControl("grid-style-width");
  const widthAxis = gridStyleControl?.xAxis;
  const styleAxis = gridStyleControl?.yAxis;
  const isoAngleAxis = getBottomControl("grid-iso")?.xAxis;
  const rotationAxis = getBottomControl("grid-rotation")?.xAxis;
  const gridCountControl = getBottomControl("grid-scale");
  const gridCountXAxis = gridCountControl?.xAxis;
  const gridCountYAxis = gridCountControl?.yAxis;

  return (
    <PanelSection title="Grid" titlePlacement="rail" bodyPadding={CONTROL_PANE_BODY_PADDING} titleAction={onHelp ? <SectionHelpButton section="Grid" active={helpActive} onClick={onHelp} /> : null}>
      <div style={{ width: "100%", minWidth: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: `${CONTROL_DISPLAY_CONFIG.controlRowGapPx}px`, boxSizing: "border-box" }}>
      {widthAxis && styleAxis && <DualValueControlRow
        label="Width · Style"
        selected={selectedControlId === "grid-style-width"}
        disabled={!slicer.imageUrl}
        onSelect={() => onSelectedControlChange("grid-style-width")}
        first={{
          kind: "numeric",
          label: widthAxis.label,
          value: slicer.gridLineThickness,
          neutral: widthAxis.neutral,
          min: widthAxis.min,
          max: widthAxis.max,
          step: widthAxis.step,
          onChange: slicer.setGridLineThickness,
        }}
        second={{
          kind: "discrete",
          label: styleAxis.label,
          value: gridStyleIndex,
          neutral: styleAxis.neutral,
          valueLabels: GRID_LINE_STYLE_LABELS,
          renderValue: (value) => (
            <span style={{ width: "42px", height: "16px", color: theme.control.buttonText }}>
              <GridStyleGlyph
                styleId={GRID_LINE_STYLE_ORDER[Math.round(value)]}
                lineWidth={slicer.gridLineThickness}
              />
            </span>
          ),
          onChange: (value) => slicer.setGridMode(gridModeFromStyleIndex(value)),
        }}
      />}
      <ControlRowShell
        label="Color"
        selected={selectedControlId === "grid-color"}
        disabled={!slicer.imageUrl}
        atDefault={gridColorAtDefault}
        contentColumns="1fr"
        onSelect={() => onSelectedControlChange("grid-color")}
        onReset={() => slicer.setGridColor(gridColorFromHueLightness(
          GRID_COLOR_PICKER_CONFIG.defaultHue,
          GRID_COLOR_PICKER_CONFIG.defaultLightness,
        ))}
      >
        <span
          aria-hidden="true"
          style={{
            width: "52px",
            height: "26px",
            justifySelf: "end",
            marginRight: "5px",
            border: `1px solid ${theme.control.buttonBorder}`,
            borderRadius: "3px",
            boxSizing: "border-box",
            background: resolveGridColor(slicer.gridColor),
          }}
        />
      </ControlRowShell>
      <CycleValueControlRow
        label="Grid Blend"
        disabled={!slicer.imageUrl}
        value={slicer.gridColor === "difference" ? "difference" : "normal"}
        defaultValue="normal"
        options={[
          { value: "normal", label: "Normal" },
          { value: "difference", label: "Difference" },
        ]}
        onChange={(value) => slicer.setGridColor(
          value === "difference"
            ? "difference"
            : gridColorFromHueLightness(
                GRID_COLOR_PICKER_CONFIG.defaultHue,
                GRID_COLOR_PICKER_CONFIG.defaultLightness,
              ),
        )}
      />
      {gridCountXAxis && gridCountYAxis && <DualValueControlRow
        label="Columns · Rows"
        selected={selectedControlId === "grid-scale"}
        disabled={!slicer.imageUrl}
        onSelect={() => onSelectedControlChange("grid-scale")}
        first={{
          kind: "numeric",
          label: "Columns",
          value: slicer.printedWidthIn / slicer.gridSizeIn,
          neutral: slicer.printedWidthIn,
          min: gridCountXAxis.min,
          max: gridCountXAxis.max,
          step: gridCountXAxis.step,
          onChange: (value) => slicer.setGridSizeIn(
            slicer.printedWidthIn / value,
          ),
        }}
        second={{
          kind: "numeric",
          label: "Rows",
          value: slicer.printedHeightIn / slicer.gridSizeIn,
          neutral: slicer.printedHeightIn,
          min: gridCountYAxis.min,
          max: gridCountYAxis.max,
          step: gridCountYAxis.step,
          onChange: (value) => slicer.setGridSizeIn(
            slicer.printedHeightIn / value,
          ),
        }}
      />}
      {isoAngleAxis && <SingleValueControlRow
        label="ISO Angle"
        selected={selectedControlId === "grid-iso"}
        disabled={!slicer.imageUrl}
        onSelect={() => onSelectedControlChange("grid-iso")}
        value={{
          kind: "numeric",
          label: "Angle",
          value: isoDisplayAngleFromInternal(slicer.gridPerspectiveAngle),
          neutral: isoAngleAxis.neutral,
          min: isoAngleAxis.min,
          max: isoAngleAxis.max,
          step: isoAngleAxis.step,
          onChange: (value) => slicer.setGridPerspectiveAngle(
            isoInternalAngleFromDisplay(value),
          ),
        }}
      />}
      {rotationAxis && <SingleValueControlRow
        label="Rotation"
        selected={selectedControlId === "grid-rotation"}
        disabled={!slicer.imageUrl}
        onSelect={() => onSelectedControlChange("grid-rotation")}
        value={{
          kind: "numeric",
          label: "Rotation",
          value: slicer.gridRotation,
          neutral: rotationAxis.neutral,
          min: rotationAxis.min,
          max: rotationAxis.max,
          step: rotationAxis.step,
          onChange: slicer.setGridRotation,
        }}
      />}
      <SingleValueControlRow
        label="Zoom"
        selected={selectedControlId === "grid-zoom"}
        disabled={!slicer.imageUrl}
        onSelect={() => onSelectedControlChange("grid-zoom")}
        value={{ kind: "numeric", label: "Zoom", value: slicer.gridSizeIn, neutral: 1, min: 0.5, max: 1.5, step: 0.1, onChange: slicer.setGridSizeIn }}
      />
      <DualValueControlRow
        label="Pan X · Pan Y"
        selected={selectedControlId === "grid-position"}
        disabled={!slicer.imageUrl}
        onSelect={() => onSelectedControlChange("grid-position")}
        first={{ kind: "numeric", label: "Pan X", value: slicer.gridPhaseX, neutral: 0, min: -1, max: 1, step: 0.01, onChange: slicer.setGridPhaseX }}
        second={{ kind: "numeric", label: "Pan Y", value: slicer.gridPhaseY, neutral: 0, min: -1, max: 1, step: 0.01, onChange: slicer.setGridPhaseY }}
      />
      </div>
    </PanelSection>
  );
}
