import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { theme } from "../../theme.ts";
import {
  formatValueWithUnit,
  roundToSigFigs,
} from "../../utils/format.ts";
import type { BottomControlAxis } from "./controlRegistry.ts";
import {
  GRID_LINE_STYLE_ORDER,
} from "../../slicer/gridLinePatternConfig.ts";
import GridStyleGlyph from "../ui/GridStyleGlyph.tsx";
import { curveValue } from "../../slicer/imageAdjustments.ts";

export type VectorTouchPadValue = {
  x?: number;
  y?: number;
};

type VectorTouchPadProps = {
  label: string;
  xAxis?: BottomControlAxis;
  yAxis?: BottomControlAxis;
  value: VectorTouchPadValue;
  onChange: (value: VectorTouchPadValue) => void;
  onCommit?: (value: VectorTouchPadValue) => void;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
  surface?: "vector" | "curve" | "color" | "grid-style" | "corner-angle" | "side-angle" | "grid-count" | "page-size";
  constraintAspectRatio?: number;
  resetValue?: VectorTouchPadValue;
  pageGridSize?: { width: number; height: number };
};

type Gesture = {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  dragging: boolean;
};

const DRAG_THRESHOLD_PX = 6;
const TAP_RESET_MAX_MS = 350;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function decimalPlaces(step: number) {
  const value = String(step);
  return value.includes(".") ? value.split(".")[1]?.length ?? 0 : 0;
}

function snapToAxis(value: number, axis: BottomControlAxis) {
  const snapped = axis.min + Math.round((value - axis.min) / axis.step) * axis.step;
  return roundToSigFigs(Number(
    clamp(snapped, axis.min, axis.max).toFixed(decimalPlaces(axis.step)),
  ));
}

function valueFromProgress(progress: number, axis: BottomControlAxis) {
  const directedProgress =
    axis.direction === "descending" ? 1 - progress : progress;
  return snapToAxis(
    axis.min + directedProgress * (axis.max - axis.min),
    axis,
  );
}

function progressFromValue(value: number | undefined, axis: BottomControlAxis) {
  const safeValue = clamp(value ?? axis.neutral, axis.min, axis.max);
  const progress = (safeValue - axis.min) / (axis.max - axis.min);
  return axis.direction === "descending" ? 1 - progress : progress;
}

function formatAxisValue(value: number | undefined, axis: BottomControlAxis) {
  const safeValue = value ?? axis.neutral;
  if (axis.valueLabels) {
    const index = Math.round((safeValue - axis.min) / axis.step);
    return axis.valueLabels[index] ?? String(safeValue);
  }
  return formatValueWithUnit(safeValue, axis.unit, axis.displayScale);
}

function cellProgress(value: number | undefined, axis: BottomControlAxis) {
  const count = Math.round((axis.max - axis.min) / axis.step) + 1;
  const index = Math.round(((value ?? axis.neutral) - axis.min) / axis.step);
  const directedIndex = axis.direction === "descending"
    ? count - 1 - index
    : index;
  return (directedIndex + 0.5) / count;
}

function cellValue(progress: number, axis: BottomControlAxis) {
  const count = Math.round((axis.max - axis.min) / axis.step) + 1;
  const displayIndex = Math.min(count - 1, Math.floor(progress * count));
  const valueIndex = axis.direction === "descending"
    ? count - 1 - displayIndex
    : displayIndex;
  return snapToAxis(axis.min + valueIndex * axis.step, axis);
}

function snapToIncrement(value: number, increment: number, axis: BottomControlAxis) {
  return clamp(Math.round(value / increment) * increment, axis.min, axis.max);
}

function closestValue(value: number, candidates: number[]) {
  return candidates.reduce((closest, candidate) =>
    Math.abs(candidate - value) < Math.abs(closest - value) ? candidate : closest
  );
}

export default function VectorTouchPad({
  label,
  xAxis,
  yAxis,
  value,
  onChange,
  onCommit,
  onInteractionStart,
  onInteractionEnd,
  surface = "vector",
  constraintAspectRatio,
  resetValue,
  pageGridSize,
}: VectorTouchPadProps) {
  const gestureRef = useRef<Gesture | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const [surfaceSize, setSurfaceSize] = useState({ width: 1, height: 1 });
  const interactionValueRef = useRef<VectorTouchPadValue>({});
  const singleAxis = xAxis && !yAxis
    ? { key: "x" as const, axis: xAxis }
    : yAxis && !xAxis
      ? { key: "y" as const, axis: yAxis }
      : null;
  const [singleAxisXProgress, setSingleAxisXProgress] = useState(0.5);
  const angularSurface = surface === "corner-angle" || surface === "side-angle";
  const displayXAxis = angularSurface
    ? xAxis
    : singleAxis
      ? undefined
      : xAxis;
  const displayYAxis = angularSurface
    ? undefined
    : yAxis ?? singleAxis?.axis;
  const gridStyleWidths = xAxis
    ? Array.from(
        {
          length: Math.round((xAxis.max - xAxis.min) / xAxis.step) + 1,
        },
        (_, index) => xAxis.min + index * xAxis.step,
      )
    : [];

  const xProgress = xAxis
    ? surface === "grid-style"
      ? cellProgress(value.x, xAxis)
      : progressFromValue(value.x, xAxis)
    : 0.5;
  const yProgress = yAxis
    ? surface === "grid-style"
      ? cellProgress(value.y, yAxis)
      : progressFromValue(value.y, yAxis)
    : 0.5;
  const singleValueProgress = singleAxis
    ? progressFromValue(value[singleAxis.key], singleAxis.axis)
    : 0;
  const cornerAngle = surface === "corner-angle"
    ? (value.x ?? xAxis?.neutral ?? 90)
    : 0;
  const cornerAngleRadians = (cornerAngle * Math.PI) / 180;
  const polarHandleRadius = Math.min(surfaceSize.width, surfaceSize.height) * 0.92;
  const polarHandleX = Math.cos(cornerAngleRadians) * polarHandleRadius;
  const polarHandleY = surfaceSize.height -
    Math.sin(cornerAngleRadians) * polarHandleRadius;
  const sideAngle = surface === "side-angle"
    ? (value.x ?? xAxis?.neutral ?? 0)
    : 0;
  const sideAngleRadians = (sideAngle * Math.PI) / 180;
  const sideHandleRadius = Math.min(
    surfaceSize.width,
    surfaceSize.height / 2,
  ) * 0.92;
  const sideHandleX = Math.cos(sideAngleRadians) * sideHandleRadius;
  const sideHandleY = surfaceSize.height / 2 -
    Math.sin(sideAngleRadians) * sideHandleRadius;
  const gridCountWidth = xAxis
    ? clamp(value.x ?? xAxis.neutral, 0, xAxis.max) / xAxis.max * surfaceSize.width
    : 0;
  const gridCountHeight = yAxis
    ? clamp(value.y ?? yAxis.neutral, 0, yAxis.max) / yAxis.max * surfaceSize.height
    : 0;
  const pageWidth = xAxis
    ? clamp(value.x ?? xAxis.neutral, 0, xAxis.max) / xAxis.max * surfaceSize.width
    : 0;
  const pageHeight = yAxis
    ? clamp(value.y ?? yAxis.neutral, 0, yAxis.max) / yAxis.max * surfaceSize.height
    : 0;
  const curvePath = surface === "curve"
    ? Array.from({ length: 65 }, (_, index) => {
        const inputValue = index / 64 * 255;
        const outputValue = curveValue(
          inputValue,
          value.x ?? xAxis?.neutral ?? 128,
          value.y ?? yAxis?.neutral ?? 128,
        );
        const x = inputValue / 255 * surfaceSize.width;
        const y = surfaceSize.height - outputValue / 255 * surfaceSize.height;
        return `${index === 0 ? "M" : "L"} ${x} ${y}`;
      }).join(" ")
    : "";
  const markerLeft = angularSurface
    ? Math.cos(cornerAngleRadians) * 92
    : singleAxis
      ? singleAxisXProgress * 100
      : xProgress * 100;
  const markerTop = angularSurface
    ? 100 - Math.sin(cornerAngleRadians) * 92
    : singleAxis
      ? (1 - singleValueProgress) * 100
      : yProgress * 100;
  const singleNeutralProgress = singleAxis
    ? progressFromValue(singleAxis.axis.neutral, singleAxis.axis)
    : 0.5;
  const xOriginProgress = singleAxis
    ? 0.5
    : xAxis
    ? progressFromValue(xAxis.origin ?? xAxis.neutral, xAxis)
    : 0.5;
  const yOriginProgress = singleAxis
    ? 1 - singleNeutralProgress
    : yAxis
    ? progressFromValue(yAxis.origin ?? yAxis.neutral, yAxis)
    : 0.5;

  useEffect(() => {
    const node = surfaceRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.max(1, entry.contentRect.width);
      const height = Math.max(1, entry.contentRect.height);
      setSurfaceSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function neutralValue(): VectorTouchPadValue {
    return resetValue ?? {
      x: xAxis?.neutral,
      y: yAxis?.neutral,
    };
  }

  function updateFromPointer(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (surface === "corner-angle" && xAxis) {
      const dx = Math.max(0, event.clientX - rect.left);
      const dy = Math.max(0, rect.bottom - event.clientY);
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const next = { x: snapToAxis(angle, xAxis) };
      interactionValueRef.current = next;
      onChange(next);
      return;
    }
    if (surface === "side-angle" && xAxis) {
      const dx = Math.max(0, event.clientX - rect.left);
      const dy = rect.top + rect.height / 2 - event.clientY;
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const next = { x: snapToAxis(angle, xAxis) };
      interactionValueRef.current = next;
      onChange(next);
      return;
    }
    if (
      surface === "grid-count" &&
      xAxis &&
      yAxis &&
      constraintAspectRatio
    ) {
      const rawX = clamp(
        ((event.clientX - rect.left) / rect.width) * xAxis.max,
        0,
        xAxis.max,
      );
      const rawY = clamp(
        ((rect.bottom - event.clientY) / rect.height) * yAxis.max,
        0,
        yAxis.max,
      );
      const directionX = constraintAspectRatio;
      const directionY = 1;
      const projectedScale =
        (rawX * directionX + rawY * directionY) /
        (directionX * directionX + directionY * directionY);
      const minScale = Math.max(
        xAxis.min / directionX,
        yAxis.min / directionY,
      );
      const maxScale = Math.min(
        xAxis.max / directionX,
        yAxis.max / directionY,
      );
      const scale = clamp(projectedScale, minScale, maxScale);
      const projectedX = directionX * scale;
      const projectedY = directionY * scale;
      const candidates = [
        {
          x: Math.round(projectedX),
          y: Math.round(projectedX) / constraintAspectRatio,
        },
        {
          x: Math.round(projectedY) * constraintAspectRatio,
          y: Math.round(projectedY),
        },
        ...(pageGridSize ? [
          {
            x: Math.round(projectedX / pageGridSize.width) * pageGridSize.width,
            y: Math.round(projectedX / pageGridSize.width) * pageGridSize.width /
              constraintAspectRatio,
          },
          {
            x: Math.round(projectedY / pageGridSize.height) * pageGridSize.height *
              constraintAspectRatio,
            y: Math.round(projectedY / pageGridSize.height) * pageGridSize.height,
          },
        ] : []),
      ].filter((candidate) =>
        candidate.x >= xAxis.min && candidate.x <= xAxis.max &&
        candidate.y >= yAxis.min && candidate.y <= yAxis.max
      );
      const next = candidates.length > 0
        ? candidates.reduce((closest, candidate) =>
            Math.hypot(candidate.x - projectedX, candidate.y - projectedY) <
                Math.hypot(closest.x - projectedX, closest.y - projectedY)
              ? candidate
              : closest
          )
        : { x: projectedX, y: projectedY };
      interactionValueRef.current = next;
      onChange(next);
      return;
    }
    if (surface === "page-size" && xAxis && yAxis) {
      const snapIncrement = 0.5;
      const snapDimension = (
        value: number,
        axis: BottomControlAxis,
        pageDimension?: number,
      ) => closestValue(value, [
        snapToIncrement(value, snapIncrement, axis),
        ...(pageDimension
          ? [snapToIncrement(value, pageDimension, axis)]
          : []),
      ]);
      const rawX = clamp(
        ((event.clientX - rect.left) / rect.width) * xAxis.max,
        xAxis.min,
        xAxis.max,
      );
      const rawY = clamp(
        ((rect.bottom - event.clientY) / rect.height) * yAxis.max,
        yAxis.min,
        yAxis.max,
      );
      let next = {
        x: snapDimension(rawX, xAxis, pageGridSize?.width),
        y: snapDimension(rawY, yAxis, pageGridSize?.height),
      };

      if (constraintAspectRatio) {
        const directionX = constraintAspectRatio;
        const projectedScale =
          (rawX * directionX + rawY) /
          (directionX * directionX + 1);
        const minScale = Math.max(xAxis.min / directionX, yAxis.min);
        const maxScale = Math.min(xAxis.max / directionX, yAxis.max);
        const scale = clamp(projectedScale, minScale, maxScale);
        const projectedX = directionX * scale;
        const projectedY = scale;
        const candidates = [
          {
            x: snapDimension(projectedX, xAxis, pageGridSize?.width),
            y: snapDimension(projectedX, xAxis, pageGridSize?.width) /
              constraintAspectRatio,
          },
          {
            x: snapDimension(projectedY, yAxis, pageGridSize?.height) *
              constraintAspectRatio,
            y: snapDimension(projectedY, yAxis, pageGridSize?.height),
          },
        ].filter((candidate) =>
          candidate.x >= xAxis.min && candidate.x <= xAxis.max &&
          candidate.y >= yAxis.min && candidate.y <= yAxis.max
        );

        if (candidates.length > 0) {
          next = candidates.reduce((closest, candidate) =>
            Math.hypot(candidate.x - projectedX, candidate.y - projectedY) <
                Math.hypot(closest.x - projectedX, closest.y - projectedY)
              ? candidate
              : closest
          );
        }
      }
      interactionValueRef.current = next;
      onChange(next);
      return;
    }
    if (singleAxis) {
      const horizontalProgress = clamp(
        (event.clientX - rect.left) / rect.width,
        0,
        1,
      );
      const verticalProgress = clamp(
        (event.clientY - rect.top) / rect.height,
        0,
        1,
      );
      const next = {
        ...interactionValueRef.current,
        [singleAxis.key]: snapToAxis(
          singleAxis.axis.min +
            (1 - verticalProgress) *
              (singleAxis.axis.max - singleAxis.axis.min),
          singleAxis.axis,
        ),
      };
      setSingleAxisXProgress(horizontalProgress);
      interactionValueRef.current = next;
      onChange(next);
      return;
    }

    const horizontalProgress = clamp(
      (event.clientX - rect.left) / rect.width,
      0,
      1,
    );
    const verticalProgress = clamp(
      (event.clientY - rect.top) / rect.height,
      0,
      1,
    );
    const next: VectorTouchPadValue = {
      x: xAxis
        ? surface === "grid-style"
          ? cellValue(horizontalProgress, xAxis)
          : valueFromProgress(horizontalProgress, xAxis)
        : interactionValueRef.current.x,
      y: yAxis
        ? surface === "grid-style"
          ? cellValue(verticalProgress, yAxis)
          : valueFromProgress(verticalProgress, yAxis)
        : interactionValueRef.current.y,
    };
    interactionValueRef.current = next;
    onChange(next);
  }

  function adjustAxis(
    axisName: "x" | "y",
    direction: number,
    multiplier: number,
  ) {
    const axis = axisName === "x" ? xAxis : yAxis;
    if (!axis) return;
    const current = value[axisName] ?? axis.neutral;
    const next = {
      ...value,
      [axisName]: snapToAxis(
        current + direction * axis.step * multiplier,
        axis,
      ),
    };
    onChange(next);
    onCommit?.(next);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const multiplier = event.shiftKey ? 10 : 1;
    if (singleAxis && event.key.startsWith("Arrow")) {
      event.preventDefault();
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const direction = event.key === "ArrowRight" ? 1 : -1;
        setSingleAxisXProgress((current) =>
          clamp(current + direction * (event.shiftKey ? 0.1 : 0.02), 0, 1),
        );
      } else {
        adjustAxis(
          singleAxis.key,
          event.key === "ArrowUp" ? 1 : -1,
          multiplier,
        );
      }
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      adjustAxis("x", -1, multiplier);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      adjustAxis("x", 1, multiplier);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      adjustAxis("y", -1, multiplier);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      adjustAxis("y", 1, multiplier);
    } else if (
      event.key === "Escape" ||
      event.key === "Backspace" ||
      event.key === "Delete" ||
      event.key === "Home"
    ) {
      event.preventDefault();
      const next = neutralValue();
      interactionValueRef.current = next;
      setSingleAxisXProgress(0.5);
      onChange(next);
      onCommit?.(next);
    }
  }

  return (
    <div
      style={{
        width: "100%",
        height: "auto",
        aspectRatio: "1 / 1",
        minHeight: 0,
        display: "grid",
        gridTemplateColumns: "32px minmax(0, 1fr)",
        gridTemplateRows: "minmax(0, 1fr) 32px",
        overflow: "hidden",
      }}
    >
      <div
        aria-live="polite"
        style={{
          gridColumn: 1,
          gridRow: 1,
          minHeight: 0,
          position: "relative",
          overflow: "hidden",
          padding: 0,
          boxSizing: "border-box",
          borderRight: "1px solid hsl(42 16% 45% / 45%)",
          background:
            "linear-gradient(to bottom, hsl(45, 40%, 90%), hsl(45, 25%, 66%))",
          color: theme.panel.text,
          fontSize: "19.2px",
          fontWeight: 700,
          fontVariantNumeric: "tabular-nums",
          textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}
      >
        {displayYAxis && (
          <>
          <span
            style={{
              position: "absolute",
              top: "7px",
              left: "50%",
              width: surface === "grid-style" ? "24px" : undefined,
              height: surface === "grid-style" ? "18px" : undefined,
              writingMode: surface === "grid-style" ? undefined : "vertical-rl",
              transform: surface === "grid-style"
                ? "translateX(-50%)"
                : "translateX(-50%) rotate(180deg)",
            }}
          >
            {surface === "grid-style" ? (
              <GridStyleGlyph
                styleId={GRID_LINE_STYLE_ORDER[
                  Math.min(
                    GRID_LINE_STYLE_ORDER.length - 1,
                    Math.max(0, Math.round(value.y ?? displayYAxis.neutral)),
                  )
                ]}
                lineWidth={value.x ?? xAxis?.neutral ?? 1}
              />
            ) : formatAxisValue(
                singleAxis ? value[singleAxis.key] : value.y,
                displayYAxis,
              )}
          </span>
          <span
            style={{
              position: "absolute",
              bottom: "7px",
              left: "50%",
              writingMode: "vertical-rl",
              transform: "translateX(-50%) rotate(180deg)",
            }}
          >
            {displayYAxis.label}:
          </span>
          </>
        )}
      </div>

    <div
      ref={surfaceRef}
      role="application"
      tabIndex={0}
      aria-label={`${label} X/Y touch pad`}
      aria-description="Drag to adjust. Quickly tap to reset. Use arrow keys for fine adjustments and Shift plus arrow keys for larger adjustments."
      title="Drag to adjust; tap to reset"
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => {
        event.preventDefault();
        onInteractionStart?.();
        event.currentTarget.setPointerCapture(event.pointerId);
        gestureRef.current = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          startTime: Date.now(),
          dragging: false,
        };
        interactionValueRef.current = value;
      }}
      onPointerMove={(event) => {
        const gesture = gestureRef.current;
        if (!gesture || gesture.pointerId !== event.pointerId) return;
        const distance = Math.hypot(
          event.clientX - gesture.startX,
          event.clientY - gesture.startY,
        );
        if (distance >= DRAG_THRESHOLD_PX) gesture.dragging = true;
        if (
          gesture.dragging &&
          event.currentTarget.hasPointerCapture(event.pointerId)
        ) {
          updateFromPointer(event);
        }
      }}
      onPointerUp={(event) => {
        const gesture = gestureRef.current;
        let committedValue = gesture?.dragging
          ? interactionValueRef.current
          : value;
        if (
          gesture?.pointerId === event.pointerId &&
          !gesture.dragging &&
          Date.now() - gesture.startTime <= TAP_RESET_MAX_MS
        ) {
          committedValue = neutralValue();
          interactionValueRef.current = committedValue;
          setSingleAxisXProgress(0.5);
          onChange(committedValue);
        }
        onCommit?.(committedValue);
        onInteractionEnd?.();
        gestureRef.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      }}
      onPointerCancel={() => {
        gestureRef.current = null;
        onCommit?.(interactionValueRef.current);
        onInteractionEnd?.();
      }}
      style={{
        gridColumn: 2,
        gridRow: 1,
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: 0,
        overflow: "hidden",
        background: surface === "color"
          ? "linear-gradient(to bottom, white 0%, transparent 50%, black 100%), linear-gradient(to right, hsl(0 95% 50%), hsl(60 95% 50%), hsl(120 95% 50%), hsl(180 95% 50%), hsl(240 95% 50%), hsl(300 95% 50%), hsl(360 95% 50%))"
          : "hsl(42 12% 82%)",
        cursor: "crosshair",
        touchAction: "none",
        outlineOffset: "-3px",
      }}
    >
        {surface === "corner-angle" && (
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${surfaceSize.width} ${surfaceSize.height}`}
            preserveAspectRatio="none"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "none",
            }}
          >
            {[0, 15, 30, 45, 60, 75, 90].map((angle) => {
              const radians = (angle * Math.PI) / 180;
              const cos = Math.cos(radians);
              const sin = Math.sin(radians);
              const distanceToRight = cos > 0.000001
                ? surfaceSize.width / cos
                : Number.POSITIVE_INFINITY;
              const distanceToTop = sin > 0.000001
                ? surfaceSize.height / sin
                : Number.POSITIVE_INFINITY;
              const radius = Math.min(distanceToRight, distanceToTop);
              return (
                <line
                  key={angle}
                  x1="0"
                  y1={surfaceSize.height}
                  x2={cos * radius}
                  y2={surfaceSize.height - sin * radius}
                  stroke="hsl(42 20% 18% / 25%)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
            {Array.from({ length: 7 }, (_, index) =>
              (index + 1) * surfaceSize.width * 0.23
            ).map((radius) => (
              <circle
                key={radius}
                cx="0"
                cy={surfaceSize.height}
                r={radius}
                fill="none"
                stroke="hsl(42 20% 18% / 28%)"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <line
              x1="0"
              y1={surfaceSize.height}
              x2={polarHandleX}
              y2={polarHandleY}
              stroke="hsl(42 25% 18% / 78%)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx="0"
              cy={surfaceSize.height}
              r="2.5"
              fill="hsl(42 25% 18%)"
            />
            <circle
              cx={polarHandleX}
              cy={polarHandleY}
              r="4"
              fill={theme.control.selectedBackground}
              stroke={theme.control.selectedBorder}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        {surface === "side-angle" && (
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${surfaceSize.width} ${surfaceSize.height}`}
            preserveAspectRatio="none"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
          >
            {Array.from({ length: 13 }, (_, index) => -90 + index * 15).map((angle) => {
              const radians = (angle * Math.PI) / 180;
              const cos = Math.cos(radians);
              const sin = Math.sin(radians);
              const distanceToRight = cos > 0.000001
                ? surfaceSize.width / cos
                : Number.POSITIVE_INFINITY;
              const verticalDistance = sin > 0.000001
                ? surfaceSize.height / 2 / sin
                : sin < -0.000001
                  ? (surfaceSize.height / 2) / -sin
                  : Number.POSITIVE_INFINITY;
              const radius = Math.min(distanceToRight, verticalDistance);
              return (
                <line
                  key={angle}
                  x1="0"
                  y1={surfaceSize.height / 2}
                  x2={cos * radius}
                  y2={surfaceSize.height / 2 - sin * radius}
                  stroke="hsl(42 20% 18% / 25%)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
            {Array.from({ length: 7 }, (_, index) =>
              (index + 1) * surfaceSize.width * 0.23
            ).map((radius) => (
              <circle
                key={radius}
                cx="0"
                cy={surfaceSize.height / 2}
                r={radius}
                fill="none"
                stroke="hsl(42 20% 18% / 28%)"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <line
              x1="0"
              y1={surfaceSize.height / 2}
              x2={sideHandleX}
              y2={sideHandleY}
              stroke="hsl(42 25% 18% / 78%)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx="0" cy={surfaceSize.height / 2} r="2.5" fill="hsl(42 25% 18%)" />
            <circle
              cx={sideHandleX}
              cy={sideHandleY}
              r="4"
              fill={theme.control.selectedBackground}
              stroke={theme.control.selectedBorder}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        {surface === "grid-count" && xAxis && yAxis && (
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${surfaceSize.width} ${surfaceSize.height}`}
            preserveAspectRatio="none"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
          >
            <defs>
              <pattern
                id="grid-count-background"
                width={surfaceSize.width / xAxis.max}
                height={surfaceSize.height / yAxis.max}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${surfaceSize.width / xAxis.max} 0 L 0 0 0 ${surfaceSize.height / yAxis.max}`}
                  fill="none"
                  stroke="hsl(42 12% 38% / 24%)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              </pattern>
              <pattern
                id="grid-count-active"
                width={surfaceSize.width / xAxis.max}
                height={surfaceSize.height / yAxis.max}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${surfaceSize.width / xAxis.max} 0 L 0 0 0 ${surfaceSize.height / yAxis.max}`}
                  fill="none"
                  stroke="hsl(42 25% 10% / 78%)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              </pattern>
            </defs>
            <rect
              x="0"
              y="0"
              width={surfaceSize.width}
              height={surfaceSize.height}
              fill="url(#grid-count-background)"
              stroke="hsl(42 15% 30% / 38%)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            <rect
              x="0"
              y={surfaceSize.height - gridCountHeight}
              width={gridCountWidth}
              height={gridCountHeight}
              fill="url(#grid-count-active)"
              stroke="hsl(42 25% 8%)"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={gridCountWidth}
              cy={surfaceSize.height - gridCountHeight}
              r="4"
              fill={theme.control.selectedBackground}
              stroke={theme.control.selectedBorder}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        {surface === "page-size" && xAxis && yAxis && (
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${surfaceSize.width} ${surfaceSize.height}`}
            preserveAspectRatio="none"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
          >
            <defs>
              <pattern
                id="page-size-background"
                width={surfaceSize.width / xAxis.max}
                height={surfaceSize.height / yAxis.max}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${surfaceSize.width / xAxis.max} 0 L 0 0 0 ${surfaceSize.height / yAxis.max}`}
                  fill="none"
                  stroke="hsl(42 12% 38% / 24%)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              </pattern>
              <pattern
                id="page-size-active"
                width={surfaceSize.width / xAxis.max}
                height={surfaceSize.height / yAxis.max}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${surfaceSize.width / xAxis.max} 0 L 0 0 0 ${surfaceSize.height / yAxis.max}`}
                  fill="none"
                  stroke="hsl(42 25% 8% / 82%)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              </pattern>
            </defs>
            <rect
              x="0"
              y="0"
              width={surfaceSize.width}
              height={surfaceSize.height}
              fill="url(#page-size-background)"
            />
            <rect
              x="0"
              y={surfaceSize.height - pageHeight}
              width={pageWidth}
              height={pageHeight}
              fill="url(#page-size-active)"
              stroke="hsl(42 25% 8%)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={pageWidth}
              cy={surfaceSize.height - pageHeight}
              r="4"
              fill={theme.control.selectedBackground}
              stroke={theme.control.selectedBorder}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        {pageGridSize && xAxis && yAxis && pageGridSize.width > 0 && pageGridSize.height > 0 && (
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${surfaceSize.width} ${surfaceSize.height}`}
            preserveAspectRatio="none"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
          >
            {Array.from(
              { length: Math.floor(xAxis.max / pageGridSize.width) + 1 },
              (_, index) => index * pageGridSize.width,
            ).map((position) => (
              <line
                key={`page-grid-x-${position}`}
                x1={(position / xAxis.max) * surfaceSize.width}
                y1="0"
                x2={(position / xAxis.max) * surfaceSize.width}
                y2={surfaceSize.height}
                stroke="hsl(0 78% 48% / 88%)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {Array.from(
              { length: Math.floor(yAxis.max / pageGridSize.height) + 1 },
              (_, index) => index * pageGridSize.height,
            ).map((position) => (
              <line
                key={`page-grid-y-${position}`}
                x1="0"
                y1={surfaceSize.height - (position / yAxis.max) * surfaceSize.height}
                x2={surfaceSize.width}
                y2={surfaceSize.height - (position / yAxis.max) * surfaceSize.height}
                stroke="hsl(0 78% 48% / 88%)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        )}
        {surface === "curve" && (
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${surfaceSize.width} ${surfaceSize.height}`}
            preserveAspectRatio="none"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
          >
            {Array.from({ length: 7 }, (_, index) => {
              const x = (index + 1) / 8 * surfaceSize.width;
              const y = (index + 1) / 8 * surfaceSize.height;
              return (
                <g key={`curve-grid-${index}`}>
                  <line x1={x} y1="0" x2={x} y2={surfaceSize.height} stroke="hsl(42 20% 20% / 22%)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1={y} x2={surfaceSize.width} y2={y} stroke="hsl(42 20% 20% / 22%)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                </g>
              );
            })}
            <line
              x1="0"
              y1={surfaceSize.height}
              x2={surfaceSize.width}
              y2="0"
              stroke="hsl(215 18% 42% / 72%)"
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={curvePath}
              fill="none"
              stroke="hsl(42 25% 14%)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx="0" cy={surfaceSize.height} r="3" fill={theme.control.selectedBackground} stroke={theme.control.selectedBorder} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx={surfaceSize.width} cy="0" r="3" fill={theme.control.selectedBackground} stroke={theme.control.selectedBorder} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
        {surface === "grid-style" && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              gridTemplateColumns: `repeat(${gridStyleWidths.length}, 1fr)`,
              gridTemplateRows: `repeat(${GRID_LINE_STYLE_ORDER.length}, 1fr)`,
              pointerEvents: "none",
            }}
          >
            {[...GRID_LINE_STYLE_ORDER].reverse().flatMap((styleId) =>
              gridStyleWidths.map((width) => (
                <span
                  key={`${styleId}-${width}`}
                  style={{
                    minWidth: 0,
                    minHeight: 0,
                    display: "grid",
                    placeItems: "center",
                    borderRight: "1px solid hsl(42 15% 35% / 16%)",
                    borderBottom: "1px solid hsl(42 15% 35% / 16%)",
                    background: "hsl(42 12% 88% / 45%)",
                  }}
                >
                  <span style={{ width: "88%", height: "70%", color: "hsl(42 25% 18%)" }}>
                    <GridStyleGlyph styleId={styleId} lineWidth={width} />
                  </span>
                </span>
              )),
            )}
          </div>
        )}
        {surface === "vector" && Array.from({ length: 7 }, (_, index) => {
          const position = ((index + 1) / 8) * 100;
          return (
            <span
              key={`vertical-grid-${index}`}
              aria-hidden="true"
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${position}%`,
                borderLeft: "1px dashed hsl(42 20% 20% / 28%)",
                pointerEvents: "none",
              }}
            />
          );
        })}
        {surface === "vector" && Array.from({ length: 7 }, (_, index) => {
          const position = ((index + 1) / 8) * 100;
          return (
            <span
              key={`horizontal-grid-${index}`}
              aria-hidden="true"
              style={{
                position: "absolute",
                right: 0,
                left: 0,
                top: `${position}%`,
                borderTop: "1px dashed hsl(42 20% 20% / 28%)",
                pointerEvents: "none",
              }}
            />
          );
        })}
        {surface === "vector" && (xAxis || singleAxis) && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${xOriginProgress * 100}%`,
              width: "2px",
              transform: "translateX(-1px)",
              background: "hsl(42 20% 18% / 62%)",
              pointerEvents: "none",
            }}
          />
        )}
        {surface === "vector" && (yAxis || singleAxis) && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              right: 0,
              left: 0,
              top: `${yOriginProgress * 100}%`,
              height: "2px",
              transform: "translateY(-1px)",
              background: "hsl(42 20% 18% / 62%)",
              pointerEvents: "none",
            }}
          />
        )}
        {!angularSurface && surface !== "grid-count" && surface !== "page-size" && <span
          aria-hidden="true"
          style={{
            position: "absolute",
            left: `${markerLeft}%`,
            top: `${markerTop}%`,
            width: "12px",
            height: "12px",
            transform: "translate(-50%, -50%)",
            border: surface === "color"
              ? "3px solid white"
              : `2px solid ${theme.control.selectedBorder}`,
            borderRadius: "50%",
            background: surface === "color"
              ? "transparent"
              : theme.control.selectedBackground,
            boxShadow: surface === "color"
              ? "0 0 0 1px hsl(0 0% 0% / 65%), 1px 1px 3px hsl(0 0% 0% / 55%)"
              : "1px 1px 2px hsl(42 20% 10% / 45%)",
            pointerEvents: "none",
          }}
        />}

    </div>

      <button
        type="button"
        aria-label={`Reset ${label}`}
        title={`Reset ${label}`}
        onClick={() => {
          const next = neutralValue();
          interactionValueRef.current = next;
          setSingleAxisXProgress(0.5);
          onChange(next);
          onCommit?.(next);
        }}
        style={{
          gridColumn: 1,
          gridRow: 2,
          width: "100%",
          height: "100%",
          display: "grid",
          placeItems: "center",
          padding: 0,
          border: 0,
          borderTop: "1px solid hsl(42 16% 45% / 45%)",
          borderRight: "1px solid hsl(42 16% 45% / 45%)",
          background: "hsl(45 25% 62%)",
          color: "hsl(45 80% 25%)",//theme.panel.text,
          cursor: "pointer",
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width="19"
          height="19"
          aria-hidden="true"
        >
          <path
            d="M5.2 8.2A8 8 0 1 1 4 14M5.2 8.2V3.8M5.2 8.2h4.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <div
        aria-live="polite"
        style={{
          gridColumn: 2,
          gridRow: 2,
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          overflow: "hidden",
          padding: "0 7px",
          boxSizing: "border-box",
          borderTop: "1px solid hsl(42 16% 45% / 45%)",
          background:
            "linear-gradient(to left, hsl(45, 40%, 90%), hsl(45, 25%, 66%))",

          color: theme.panel.text,
          fontSize: "19.2px",
          fontWeight: 700,
          fontVariantNumeric: "tabular-nums",
          textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}
      >
        {displayXAxis && (
          <>
          <span>{displayXAxis.label}:</span>
          <span>
            {formatAxisValue(
              singleAxis ? value[singleAxis.key] : value.x,
              displayXAxis,
            )}
          </span>
          </>
        )}
      </div>
    </div>
  );
}
