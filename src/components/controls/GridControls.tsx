import {
  GRID_COLOR_PICKER_CONFIG,
  gridColorFromHueLightness,
  gridColorToHueLightness,
  resolveGridColor,
} from "../../slicer/gridConstants.ts";
import {
  GRID_LINE_STYLE_LABELS,
  gridModeFromStyleIndex,
  styleIndexFromGridMode,
} from "../../slicer/gridLinePatternConfig.ts";
import { theme } from "../../theme.ts";
import PanelSection from "../ui/PanelSection.tsx";
import ControlRowShell from "../ui/ControlRowShell.tsx";
import { DualValueControlRow } from "../ui/ValueControlRows.tsx";
import { SingleValueControlRow } from "../ui/ValueControlRows.tsx";
import { getBottomControl } from "../bottomControls/controlRegistry.ts";
import {
  isoDisplayAngleFromInternal,
  isoInternalAngleFromDisplay,
} from "../../slicer/gridControlConfig.ts";
import type { SlicerControlsProps } from "./controlTypes.ts";

type GridControlsProps = SlicerControlsProps & {
  selectedControlId: string;
  onSelectedControlChange: (controlId: string) => void;
};

export default function GridControls({
  slicer,
  selectedControlId,
  onSelectedControlChange,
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
    <PanelSection title="Grid" titlePlacement="rail" bodyPadding="4px 4px 4px 0">
      <div style={{ width: "100%", minWidth: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "4px", boxSizing: "border-box" }}>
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
          onChange: (value) => slicer.setGridMode(gridModeFromStyleIndex(value)),
        }}
      />}
      <ControlRowShell
        label="Hue · Lightness"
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
            width: "20px",
            height: "20px",
            justifySelf: "end",
            marginRight: "5px",
            border: `1px solid ${theme.control.buttonBorder}`,
            borderRadius: "50%",
            background: resolveGridColor(slicer.gridColor),
          }}
        />
      </ControlRowShell>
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
      </div>
    </PanelSection>
  );
}
