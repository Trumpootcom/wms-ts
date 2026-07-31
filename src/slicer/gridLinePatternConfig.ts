export type GridLinePatternId =
  | "solid"
  | "dash16"
  | "dash12"
  | "dash8"
  | "dash4"
  | "corners"
  | "none";

export const GRID_LINE_PATTERN_CONFIG: Record<
  GridLinePatternId,
  readonly number[]
> = {
  solid: [64],
  dash16: [8, 16, 16, 16, 8],
  dash12: [6, 9, 12, 10, 12, 9, 6],
  dash8: [4, 8, 8, 8, 8, 8, 8, 8, 4],
  dash4: [2, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 2],
  corners: [8, 48, 8],
  none: [],
};

export const DEFAULT_DASH_PATTERN_ID: GridLinePatternId = "dash8";

export const GRID_LINE_STYLE_ORDER = [
  "solid",
  "dash16",
  "dash12",
  "dash8",
  "dash4",
  "corners",
  "none",
] as const;

export const GRID_LINE_STYLE_LABELS = [
  "Solid",
  "D-1/2",
  "D-1/3",
  "D-1/4",
  "D-1/8",
  "Corners",
  "None",
] as const;

export function gridModeFromStyleIndex(index: number) {
  return ["line", "dash16", "dash12", "dash", "dash4", "corner", "none"][
    Math.min(6, Math.max(0, Math.round(index)))
  ] as import("./types.ts").GridMode;
}

export function styleIndexFromGridMode(mode: import("./types.ts").GridMode): number {
  return {
    line: 0,
    dash16: 1,
    dash12: 2,
    dash: 3,
    dash4: 4,
    corner: 5,
    none: 6,
  }[mode];
}
