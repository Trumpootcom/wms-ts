import { IMAGE_ADJUSTMENT_CONFIG as imageConfig } from "../../slicer/imageAdjustmentConfig.ts";
import { GRID_LINE_STYLE_LABELS } from "../../slicer/gridLinePatternConfig.ts";
import { GRID_CONTROL_CONFIG } from "../../slicer/gridControlConfig.ts";

export const BOTTOM_MENU_CATEGORY_IDS = [
  "project",
  "image",
  "grid",
  "pdf",
] as const;

export type BottomMenuCategoryId = (typeof BOTTOM_MENU_CATEGORY_IDS)[number];

export type BottomControlKind =
  | "action"
  | "collection"
  | "segmented"
  | "slider"
  | "toggle"
  | "vector"
  | "hybrid";

export type BottomControlAxis = {
  label: string;
  min: number;
  max: number;
  step: number;
  neutral: number;
  origin?: number;
  direction?: "ascending" | "descending";
  unit?: string;
  displayScale?: number;
  valueLabels?: readonly string[];
};

export type BottomControlDefinition = {
  id: string;
  category: BottomMenuCategoryId;
  label: string;
  kind: BottomControlKind;
  order: number;
  requiresImage?: boolean;
  description?: string;
  surface?: "vector" | "curve" | "color" | "grid-style" | "corner-angle" | "side-angle" | "grid-count" | "page-size";
  xAxis?: BottomControlAxis;
  yAxis?: BottomControlAxis;
};

export type BottomMenuCategoryDefinition = {
  id: BottomMenuCategoryId;
  label: string;
  order: number;
  defaultControlId: string;
};

export const BOTTOM_MENU_CATEGORIES: readonly BottomMenuCategoryDefinition[] = [
  { id: "project", label: "Project Menu", order: 0, defaultControlId: "project-library" },
  { id: "image", label: "Image Controls", order: 1, defaultControlId: "choose-image" },
  { id: "grid", label: "Grid Controls", order: 2, defaultControlId: "grid-type" },
  { id: "pdf", label: "PDF Controls", order: 3, defaultControlId: "page-size" },
] as const;

const percentAxis = (label: string, neutral: number): BottomControlAxis => ({
  label,
  min: imageConfig.saturation.min,
  max: imageConfig.saturation.max,
  step: imageConfig.saturation.step,
  neutral,
  unit: "%",
});

export const BOTTOM_CONTROL_REGISTRY: readonly BottomControlDefinition[] = [
  {
    id: "project-library",
    category: "project",
    label: "Project Library",
    kind: "collection",
    order: 0,
    description: "Open and manage projects saved in this browser.",
  },
  {
    id: "save-project",
    category: "project",
    label: "Save Project",
    kind: "action",
    order: 1,
    requiresImage: true,
  },
  {
    id: "import-project",
    category: "project",
    label: "Import Project",
    kind: "action",
    order: 2,
  },
  {
    id: "choose-image",
    category: "image",
    label: "Choose Image",
    kind: "action",
    order: 0,
  },
  {
    id: "rotate-image",
    category: "image",
    label: "Rotate Image",
    kind: "action",
    order: 1,
    requiresImage: true,
  },
  {
    id: "image-zoom",
    category: "image",
    label: "Zoom",
    kind: "slider",
    order: 2,
    requiresImage: true,
    xAxis: { label: "Zoom", ...imageConfig.zoom, unit: "%" },
  },
  {
    id: "zoom-pan",
    category: "image",
    label: "Pan X · Pan Y",
    kind: "vector",
    order: 3,
    requiresImage: true,
    description: "Zoom uses a slider; Pan X and Pan Y use the touch pad.",
    xAxis: { label: "Pan X", ...imageConfig.pan, unit: "%" },
    yAxis: { label: "Pan Y", ...imageConfig.pan, unit: "%" },
  },
  {
    id: "brightness-contrast",
    category: "image",
    label: "Exposure · Contrast",
    kind: "vector",
    order: 3,
    requiresImage: true,
    xAxis: { label: "Exposure", ...imageConfig.exposure, unit: "EV" },
    yAxis: { label: "Contrast", ...imageConfig.contrast, direction: "descending", unit: "%" },
  },
  {
    id: "gamma-exposure",
    category: "image",
    label: "Gamma / Exposure",
    kind: "vector",
    order: 4,
    requiresImage: true,
    xAxis: { label: "Gamma", ...imageConfig.gamma },
    yAxis: {
      label: "Exposure",
      ...imageConfig.exposure,
      direction: "descending",
      unit: "EV",
    },
  },
  {
    id: "color-balance",
    category: "image",
    label: "Color Balance",
    kind: "vector",
    order: 5,
    requiresImage: true,
    xAxis: percentAxis("Saturation", imageConfig.saturation.neutral),
    yAxis: { label: "Vibrance", ...imageConfig.vibrance, direction: "descending", unit: "%" },
  },
  {
    id: "light-balance",
    category: "image",
    label: "Light Balance",
    kind: "vector",
    order: 6,
    requiresImage: true,
    xAxis: { label: "Shadows", ...imageConfig.shadows, unit: "%" },
    yAxis: { label: "Highlights", ...imageConfig.highlights, direction: "descending", unit: "%" },
  },
  {
    id: "curves",
    category: "image",
    label: "Input/Output Curves",
    kind: "vector",
    order: 7,
    requiresImage: true,
    surface: "curve",
    xAxis: { label: "Input", min: imageConfig.curve.min, max: imageConfig.curve.max, step: imageConfig.curve.step, neutral: imageConfig.curve.neutralInput },
    yAxis: { label: "Output", min: imageConfig.curve.min, max: imageConfig.curve.max, step: imageConfig.curve.step, neutral: imageConfig.curve.neutralOutput, direction: "descending" },
  },
  {
    id: "levels",
    category: "image",
    label: "Black/White Levels",
    kind: "vector",
    order: 8,
    requiresImage: true,
    xAxis: { label: "Black", min: imageConfig.levels.blackMin, max: imageConfig.levels.blackMax, step: imageConfig.levels.step, neutral: imageConfig.levels.neutralBlack },
    yAxis: { label: "White", min: imageConfig.levels.whiteMin, max: imageConfig.levels.whiteMax, step: imageConfig.levels.step, neutral: imageConfig.levels.neutralWhite, direction: "descending" },
  },
  {
    id: "perspective",
    category: "image",
    label: "Tilt X · Tilt Y",
    kind: "vector",
    order: 9,
    requiresImage: true,
    xAxis: { label: "Tilt X", ...imageConfig.tilt, displayScale: 100, unit: "%" },
    yAxis: { label: "Tilt Y", ...imageConfig.tilt, direction: "descending", displayScale: 100, unit: "%" },
  },
  {
    id: "grid-type",
    category: "grid",
    label: "Grid Type",
    kind: "segmented",
    order: 0,
    requiresImage: true,
  },
  {
    id: "grid-color",
    category: "grid",
    label: "Grid Color",
    kind: "vector",
    order: 1,
    requiresImage: true,
    surface: "color",
    xAxis: { label: "Hue", min: 0, max: 359, step: 1, neutral: 0, unit: "°" },
    yAxis: { label: "Lightness", min: 0, max: 100, step: 1, neutral: 0, direction: "descending", unit: "%" },
  },
  {
    id: "grid-style-width",
    category: "grid",
    label: "Width · Style",
    kind: "vector",
    order: 2,
    requiresImage: true,
    surface: "grid-style",
    xAxis: { label: "Width", min: 1, max: 3, step: 0.5, neutral: 1, displayScale: 2, unit: "pt" },
    yAxis: {
      label: "Style",
      min: 0,
      max: 6,
      step: 1,
      neutral: 0,
      direction: "descending",
      valueLabels: GRID_LINE_STYLE_LABELS,
    },
  },
  {
    id: "grid-zoom",
    category: "grid",
    label: "Zoom",
    kind: "slider",
    order: 2,
    requiresImage: true,
    xAxis: { label: "Zoom", min: 0.5, max: 1.5, step: 0.1, neutral: 1 },
  },
  {
    id: "grid-position",
    category: "grid",
    label: "Grid Position",
    kind: "vector",
    order: 2,
    requiresImage: true,
    xAxis: { label: "X Offset", min: -1, max: 1, step: 0.01, neutral: 0, displayScale: 100, unit: "%" },
    yAxis: { label: "Y Offset", min: -1, max: 1, step: 0.01, neutral: 0, displayScale: 100, unit: "%" },
  },
  {
    id: "grid-scale",
    category: "grid",
    label: "Grid Dimensions",
    kind: "vector",
    order: 3,
    requiresImage: true,
    surface: "grid-count",
    xAxis: { label: "C", min: GRID_CONTROL_CONFIG.count.minDimension, max: GRID_CONTROL_CONFIG.count.maxDimension, step: 0.001, neutral: DEFAULT_WIDTH_IN, unit: "sq" },
    yAxis: { label: "R", min: GRID_CONTROL_CONFIG.count.minDimension, max: GRID_CONTROL_CONFIG.count.maxDimension, step: 0.001, neutral: DEFAULT_HEIGHT_IN, direction: "descending", unit: "sq" },
  },
  {
    id: "grid-rotation",
    category: "grid",
    label: "Grid Rotation",
    kind: "vector",
    order: 4,
    requiresImage: true,
    surface: "side-angle",
    xAxis: { label: "Rotation", ...GRID_CONTROL_CONFIG.rotation, unit: "°" },
  },
  {
    id: "grid-iso",
    category: "grid",
    label: "ISO Angle",
    kind: "vector",
    order: 5,
    requiresImage: true,
    surface: "corner-angle",
    xAxis: { label: "Angle", ...GRID_CONTROL_CONFIG.isoAngle, unit: "°" },
  },
  {
    id: "grid-thickness",
    category: "grid",
    label: "Line Thickness",
    kind: "slider",
    order: 6,
    requiresImage: true,
    xAxis: { label: "Thickness", min: 1, max: 5, step: 0.1, neutral: 1, displayScale: 2, unit: "pt" },
  },
  {
    id: "page-size",
    category: "pdf",
    label: "Width · Height",
    kind: "vector",
    order: 0,
    surface: "page-size",
    xAxis: { label: "Width", min: 8, max: 36, step: 0.1, neutral: DEFAULT_WIDTH_IN, origin: 0, unit: "in" },
    yAxis: { label: "Height", min: 8, max: 36, step: 0.1, neutral: DEFAULT_HEIGHT_IN, origin: 0, direction: "descending", unit: "in" },
  },
  {
    id: "maintain-aspect-ratio",
    category: "pdf",
    label: "Maintain Aspect Ratio",
    kind: "toggle",
    order: 1,
    requiresImage: true,
  },
  {
    id: "slice-orientation",
    category: "pdf",
    label: "Page Orientation",
    kind: "segmented",
    order: 2,
  },
  {
    id: "slice-size",
    category: "pdf",
    label: "Page Format",
    kind: "segmented",
    order: 3,
  },
  {
    id: "export-pdf",
    category: "pdf",
    label: "Export PDF",
    kind: "action",
    order: 4,
    requiresImage: true,
  },
] as const;

export function getBottomControlsForCategory(
  category: BottomMenuCategoryId,
): readonly BottomControlDefinition[] {
  return BOTTOM_CONTROL_REGISTRY
    .filter((control) => control.category === category)
    .sort((left, right) => left.order - right.order);
}

export function getBottomControl(
  controlId: string,
): BottomControlDefinition | undefined {
  return BOTTOM_CONTROL_REGISTRY.find((control) => control.id === controlId);
}
import {
  DEFAULT_HEIGHT_IN,
  DEFAULT_WIDTH_IN,
} from "../../slicer/defaults.ts";
