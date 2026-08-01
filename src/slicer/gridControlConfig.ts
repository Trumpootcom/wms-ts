export const GRID_CONTROL_CONFIG = {
  count: {
    minDimension: 8,
    maxDimension: 36,
  },
  rotation: {
    min: -90,
    max: 90,
    step: 0.5,
    neutral: 0,
  },
  isoAngle: {
    min: 15,
    max: 90,
    step: 0.1,
    neutral: 90,
    internalMaxSkew: 45,
  },
} as const;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function isoDisplayAngleFromInternal(internalAngle: number): number {
  const config = GRID_CONTROL_CONFIG.isoAngle;
  const progress = clamp(internalAngle, 0, config.internalMaxSkew) /
    config.internalMaxSkew;
  return config.max - progress * (config.max - config.min);
}

export function isoInternalAngleFromDisplay(displayAngle: number): number {
  const config = GRID_CONTROL_CONFIG.isoAngle;
  const progress =
    (config.max - clamp(displayAngle, config.min, config.max)) /
    (config.max - config.min);
  return progress * config.internalMaxSkew;
}
