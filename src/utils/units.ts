export const POINTS_PER_INCH = 72;
export const GRID_LINE_POINTS_PER_CONTROL_UNIT = 2;

export function gridLineControlToPoints(controlValue: number): number {
  return controlValue * GRID_LINE_POINTS_PER_CONTROL_UNIT;
}

export function pointsToInches(points: number): number {
  return points / POINTS_PER_INCH;
}

export function pointsToPixels(points: number, dpi: number): number {
  return points * dpi / POINTS_PER_INCH;
}
