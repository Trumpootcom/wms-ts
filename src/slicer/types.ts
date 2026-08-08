export type GridColor = string;
export type GridMode =
  | "none"
  | "line"
  | "dash16"
  | "dash12"
  | "dash"
  | "dash4"
  | "corner";

export type SliceSize = "8x10" | "8x10.5" | "ledger";
export type SliceOrientation = "portrait" | "landscape";
export type GridSize = number;

export type ImageAdjustments = {
  brightness: number;
  contrast: number;
  saturation: number;
  vibrance: number;
  gamma: number;
  exposure: number;
  shadows: number;
  highlights: number;
  curveInput: number;
  curveOutput: number;
  tiltX: number;
  tiltY: number;
  /** Legacy single-axis perspective value retained for project compatibility. */
  perspective: number;
  levelsBlack: number;
  levelsWhite: number;
};

export type ImageRotation = "0" | "90ccw" | "180" | "90cw";

export type Tile = {
  row: number;
  col: number;
  xIn: number;
  yIn: number;
  widthIn: number;
  heightIn: number;
  label: string;
};

export type SliceEstimate = {
  cols: number;
  rows: number;
  total: number;
  tiles: Tile[];
};

export type GridSettings = {
  mode: GridMode;
  color: GridColor;
  sizeIn: GridSize;

  phaseX: number;
  phaseY: number;

  rotation: number;
  perspectiveAngle: number;
};
