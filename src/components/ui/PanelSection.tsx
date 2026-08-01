import type { ReactNode } from "react";
import { theme } from "../../theme.ts";

type PanelSectionProps = {
  title: string;
  children: ReactNode;
  bodyPadding?: string;
  fillHeight?: boolean;
  marginBottom?: string;
  titlePlacement?: "top" | "rail";
};

function PanelSection({
  title,
  children,
  bodyPadding = "10px",
  fillHeight = false,
  marginBottom,
  titlePlacement = "top",
}: PanelSectionProps) {
  const usesTitleRail = titlePlacement === "rail";

  return (
    <div
      style={{
        position: "relative",
        borderRadius: usesTitleRail ? 0 : "8px",
        background: usesTitleRail ? "transparent" : theme.panel.background,
        overflow: usesTitleRail ? "visible" : "hidden",
        border: usesTitleRail ? 0 : `1px solid ${theme.panel.border}`,
        boxShadow: usesTitleRail ? "none" : theme.panel.horizontalInsetShadow,
        marginBottom,
        display: "grid",
        gridTemplateColumns: usesTitleRail ? "30px minmax(0, 1fr)" : undefined,
        gridTemplateRows: usesTitleRail
          ? "minmax(0, 1fr)"
          : "auto minmax(0, 1fr)",
        ...(fillHeight
          ? {
              height: "100%",
              minHeight: 0,
              minWidth: 0,
            }
          : {}),
      }}
    >
      <div
        style={{
          position: "relative",
          zIndex: 1,
          fontWeight: 700,
          padding: usesTitleRail ? "4px 4px 4px 0" : "6px 10px",
          background: usesTitleRail
            ? "transparent"
            : theme.panel.headerBackground,
          border: undefined,
          borderRadius: undefined,
          margin: 0,
          boxSizing: "border-box",
          borderBottom: usesTitleRail
            ? undefined
            : `1px solid ${theme.panel.headerBorder}`,
          boxShadow: usesTitleRail ? "none" : theme.panel.headerInsetShadow,
          fontSize: "13px",
          color: theme.panel.text,
          display: usesTitleRail ? "grid" : undefined,
          placeItems: usesTitleRail ? "center" : undefined,
        }}
      >
        {usesTitleRail ? (
          <div
            style={{
              width: "100%",
              height: "100%",
              minHeight: 0,
              display: "grid",
              alignItems: "start",
              justifyItems: "center",
              paddingTop: "7px",
              border: `1px solid ${theme.panel.headerBorder}`,
              borderRadius: "8px 0 0 8px",
              background: theme.panel.headerBackground,
              boxSizing: "border-box",
            }}
          >
            <span
              style={{
                writingMode: "vertical-rl",
                transform: "rotate(180deg) scaleX(1.2)",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                whiteSpace: "nowrap",
                fontSize: "14.3px",
                lineHeight: 1,
              }}
            >
              {title}
            </span>
          </div>
        ) : title}
      </div>

      <div
        style={{
          position: "relative",
          zIndex: 1,
          padding: bodyPadding,
          boxShadow: usesTitleRail ? "none" : theme.panel.bodyInsetShadow,
          minHeight: 0,
          minWidth: 0,
          boxSizing: "border-box",
          gridColumn: usesTitleRail ? 2 : undefined,
          gridRow: usesTitleRail ? 1 : undefined,
          ...(fillHeight
            ? {
                display: "grid",
                overflow: "hidden",
              }
            : {}),
        }}
      >
        {children}
      </div>

      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: usesTitleRail ? 0 : "8px",
          pointerEvents: "none",
          zIndex: 2,
        }}
      />
    </div>
  );
}

export default PanelSection;
