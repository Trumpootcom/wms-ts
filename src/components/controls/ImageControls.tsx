import type { ImageAdjustments } from "../../slicer/types.ts";
import { CONTROL_DISPLAY_CONFIG, CONTROL_PANE_BODY_PADDING } from "../../config/controlDisplay.ts";
import { IMAGE_ADJUSTMENT_CONFIG as config } from "../../slicer/imageAdjustmentConfig.ts";
import PanelSection from "../ui/PanelSection.tsx";
import {
  DualValueControlRow,
  SingleValueControlRow,
  CycleValueControlRow,
} from "../ui/ValueControlRows.tsx";
import type { SlicerControlsProps } from "./controlTypes.ts";
import SectionHelpButton from "../ui/SectionHelpButton.tsx";

type ImageControlsProps = SlicerControlsProps & {
  selectedControlId: string;
  onSelectedControlChange: (controlId: string) => void;
  onHelp?: () => void;
  helpActive?: boolean;
};

type PairDefinition = {
  id: string;
  label: string;
  first: {
    key: keyof ImageAdjustments;
    label: string;
    min: number;
    max: number;
    neutral: number;
    step: number;
  };
  second: {
    key: keyof ImageAdjustments;
    label: string;
    min: number;
    max: number;
    neutral: number;
    step: number;
  };
};

const PAIRS: readonly PairDefinition[] = [
  {
    id: "levels",
    label: "Black · White",
    first: { key: "levelsBlack", label: "Black", min: config.levels.blackMin, max: config.levels.blackMax, neutral: config.levels.neutralBlack, step: config.levels.step },
    second: { key: "levelsWhite", label: "White", min: config.levels.whiteMin, max: config.levels.whiteMax, neutral: config.levels.neutralWhite, step: config.levels.step },
  },
  {
    id: "curves",
    label: "Input · Output",
    first: { key: "curveInput", label: "Input", min: config.curve.min, max: config.curve.max, neutral: config.curve.neutralInput, step: config.curve.step },
    second: { key: "curveOutput", label: "Output", min: config.curve.min, max: config.curve.max, neutral: config.curve.neutralOutput, step: config.curve.step },
  },
  {
    id: "brightness-contrast",
    label: "Exposure · Contrast",
    first: { key: "exposure", label: "Exposure", ...config.exposure },
    second: { key: "contrast", label: "Contrast", ...config.contrast },
  },
  {
    id: "light-balance",
    label: "Shadows · Highlights",
    first: { key: "shadows", label: "Shadows", ...config.shadows },
    second: { key: "highlights", label: "Highlights", ...config.highlights },
  },
  {
    id: "color-balance",
    label: "Saturation · Vibrance",
    first: { key: "saturation", label: "Saturation", ...config.saturation },
    second: { key: "vibrance", label: "Vibrance", ...config.vibrance },
  },
  {
    id: "perspective",
    label: "Tilt X · Tilt Y",
    first: { key: "tiltX", label: "Tilt X", ...config.tilt },
    second: { key: "tiltY", label: "Tilt Y", ...config.tilt },
  },
] as const;

export default function ImageControls({
  slicer,
  selectedControlId,
  onSelectedControlChange,
  onHelp,
  helpActive = false,
}: ImageControlsProps) {
  return (
    <PanelSection title="Image" titlePlacement="rail" bodyPadding={CONTROL_PANE_BODY_PADDING} titleAction={onHelp ? <SectionHelpButton section="Image" active={helpActive} onClick={onHelp} /> : null}>
      <div style={{ width: "100%", minWidth: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: `${CONTROL_DISPLAY_CONFIG.controlRowGapPx}px`, boxSizing: "border-box" }}>
        {PAIRS.map((pair) => {
          const selected = selectedControlId === pair.id;
          const disabled = !slicer.imageUrl;
          return (
            <DualValueControlRow
              key={pair.id}
              label={pair.label}
              selected={selected}
              disabled={disabled}
              onSelect={() => onSelectedControlChange(pair.id)}
              first={{
                kind: "numeric",
                label: pair.first.label,
                value: slicer.imageAdjustments[pair.first.key],
                neutral: pair.first.neutral,
                min: pair.first.min,
                max: pair.first.max,
                step: pair.first.step,
                onChange: (value) => slicer.updateImageAdjustment(pair.first.key, value),
              }}
              second={{
                kind: "numeric",
                label: pair.second.label,
                value: slicer.imageAdjustments[pair.second.key],
                neutral: pair.second.neutral,
                min: pair.second.min,
                max: pair.second.max,
                step: pair.second.step,
                onChange: (value) => slicer.updateImageAdjustment(pair.second.key, value),
              }}
            />
          );
        })}
        <CycleValueControlRow
          label="Rotation"
          disabled={!slicer.imageUrl}
          value={slicer.imageRotation}
          defaultValue="0"
          options={[
            { value: "0", label: "0°" },
            { value: "90ccw", label: "90° CCW" },
            { value: "180", label: "180°" },
            { value: "90cw", label: "90° CW" },
          ]}
          onChange={slicer.setImageRotation}
        />
        <SingleValueControlRow
          label="Zoom"
          selected={selectedControlId === "image-zoom"}
          disabled={!slicer.imageUrl}
          onSelect={() => onSelectedControlChange("image-zoom")}
          value={{
            kind: "numeric",
            label: "Zoom",
            value: slicer.imageZoom,
            neutral: config.zoom.neutral,
            min: config.zoom.min,
            max: config.zoom.max,
            step: config.zoom.step,
            onChange: slicer.setImageZoom,
          }}
        />
        <DualValueControlRow
          label="Pan X · Pan Y"
          selected={selectedControlId === "zoom-pan"}
          disabled={!slicer.imageUrl}
          onSelect={() => onSelectedControlChange("zoom-pan")}
          first={{ kind: "numeric", label: "Pan X", value: slicer.imageOffsetX, ...config.pan, onChange: slicer.setImageOffsetX }}
          second={{ kind: "numeric", label: "Pan Y", value: slicer.imageOffsetY, ...config.pan, onChange: slicer.setImageOffsetY }}
        />
      </div>
    </PanelSection>
  );
}
