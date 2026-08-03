import {
  GRID_LINE_PATTERN_CONFIG,
  type GridLinePatternId,
} from "../../slicer/gridLinePatternConfig.ts";

type GridStyleGlyphProps = {
  styleId: GridLinePatternId;
  lineWidth?: number;
  width?: string | number;
  height?: string | number;
};

export default function GridStyleGlyph({
  styleId,
  lineWidth = 1,
  width = "100%",
  height = "100%",
}: GridStyleGlyphProps) {
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox="0 0 64 20"
      preserveAspectRatio="none"
    >
      {styleId === "corners" ? (
        <>
          <line x1="24" y1="10" x2="40" y2="10" stroke="currentColor" strokeWidth={lineWidth} />
          <line x1="32" y1="2" x2="32" y2="18" stroke="currentColor" strokeWidth={lineWidth} />
        </>
      ) : styleId !== "none" ? (
        <line
          x1="0"
          y1="10"
          x2="64"
          y2="10"
          stroke="currentColor"
          strokeWidth={lineWidth}
          strokeDasharray={GRID_LINE_PATTERN_CONFIG[styleId].join(" ")}
        />
      ) : null}
    </svg>
  );
}
