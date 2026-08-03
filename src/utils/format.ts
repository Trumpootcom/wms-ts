import { CONTROL_DISPLAY_CONFIG } from "../config/controlDisplay.ts";

export function roundToSigFigs(
  value: number,
  significantFigures = CONTROL_DISPLAY_CONFIG.significantFigures,
): number {
  if (!Number.isFinite(value) || value === 0) return value;
  return Number(value.toPrecision(significantFigures));
}

export function formatSigFigs(
  value: number,
  significantFigures = CONTROL_DISPLAY_CONFIG.significantFigures,
): string {
  if (!Number.isFinite(value)) return String(value);
  if (value === 0) return `0.${"0".repeat(Math.max(0, significantFigures - 1))}`;

  const magnitude = Math.floor(Math.log10(Math.abs(value)));
  const decimalPlaces = significantFigures - magnitude - 1;
  if (decimalPlaces > 0) return value.toFixed(decimalPlaces);
  return String(Math.round(value / 10 ** -decimalPlaces) * 10 ** -decimalPlaces);
}

export function formatValueWithUnit(
  value: number,
  unit?: string,
  displayScale = 1,
): string {
  const formatted = formatSigFigs(value * displayScale);
  if (!unit) return formatted;
  const tightUnit = unit === "%" || unit === "°" || unit === "′" || unit === "″";
  return `${formatted}${tightUnit ? "" : " "}${unit}`;
}

export function formatInches(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
