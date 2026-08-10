import type { ReactNode } from "react";
import { theme } from "../../theme.ts";
import { CONTROL_DISPLAY_CONFIG } from "../../config/controlDisplay.ts";

type PanelSectionProps = {
  title: string;
  children: ReactNode;
  bodyPadding?: string;
  fillHeight?: boolean;
  marginBottom?: string;
  titlePlacement?: "top" | "rail";
  railAttached?: boolean;
  flat?: boolean;
  titleAction?: ReactNode;
};

function PanelSection({
  title,
  children,
  bodyPadding = "10px",
  fillHeight = false,
  marginBottom,
  titlePlacement = "top",
  railAttached = false,
  flat = false,
  titleAction,
}: PanelSectionProps) {
  const usesTitleRail = titlePlacement === "rail";
  const usesDetachedTitleRail = usesTitleRail && !railAttached;

  return (
    <div
      style={{
        position: "relative",
        boxSizing: "border-box",
        borderRadius: usesDetachedTitleRail ? 0 : "8px",
        background: usesDetachedTitleRail
          ? "transparent"
          : theme.panel.background,
        overflow: usesDetachedTitleRail ? "visible" : "hidden",
        border: usesDetachedTitleRail || flat
          ? 0
          : `1px solid ${theme.panel.border}`,
        boxShadow: usesTitleRail || flat
          ? "none"
          : theme.panel.horizontalInsetShadow,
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
          padding: usesTitleRail
            ? railAttached
              ? 0
              : `${CONTROL_DISPLAY_CONFIG.controlPanePaddingTopPx}px ` +
                `${CONTROL_DISPLAY_CONFIG.controlRailRightPaddingPx}px ` +
                `${CONTROL_DISPLAY_CONFIG.controlPanePaddingBottomPx}px 0`
            : "6px 10px",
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
          boxShadow: usesTitleRail || flat
            ? "none"
            : theme.panel.headerInsetShadow,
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
              gridTemplateRows: "auto minmax(0, 1fr) auto",
              alignItems: "start",
              justifyItems: "center",
              paddingTop: "7px",
              border: `1px solid ${theme.panel.headerBorder}`,
              borderWidth: railAttached ? "0 1px 0 0" : "1px",
              borderRadius: railAttached ? 0 : "8px 0 0 8px",
              background: theme.panel.headerBackground,
              boxSizing: "border-box",
            }}
          >
            <span
              style={{
                writingMode: "vertical-rl",
                transform: "rotate(180deg) scaleY(1)",
                padding: "0 0 3px 0",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                whiteSpace: "nowrap",
                fontSize: "14.3px",
                fontWeight: 900,
                lineHeight: 1,
              }}
            >
              {title}
            </span>
            {titleAction ? (
              <div style={{ alignSelf: "end", paddingBottom: "5px" }}>
                {titleAction}
              </div>
            ) : null}
          </div>
        ) : title}
      </div>

      <div
        style={{
          position: "relative",
          zIndex: 1,
          padding: bodyPadding,
          boxShadow: usesTitleRail || flat
            ? "none"
            : theme.panel.bodyInsetShadow,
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
          borderRadius: usesDetachedTitleRail ? 0 : "8px",
          border: flat ? `1px solid ${theme.panel.border}` : undefined,
          boxSizing: "border-box",
          pointerEvents: "none",
          zIndex: 2,
        }}
      />
    </div>
  );
}

export default PanelSection;
