import {
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import PanelSection from "./ui/PanelSection.tsx";
import { theme } from "../theme.ts";
import {
  BOTTOM_MENU_CATEGORIES,
  getBottomControl,
  getBottomControlsForCategory,
  type BottomControlAxis,
  type BottomControlDefinition,
  type BottomMenuCategoryId,
} from "./bottomControls/controlRegistry.ts";
import VectorTouchPad, {
  type VectorTouchPadValue,
} from "./bottomControls/VectorTouchPad.tsx";
import type {
  GridColor,
  GridMode,
  GridSize,
  ImageAdjustments,
  SliceOrientation,
  SliceSize,
} from "../slicer/types.ts";
import { formatSigFigs, formatValueWithUnit } from "../utils/format.ts";
import { IMAGE_ADJUSTMENT_CONFIG } from "../slicer/imageAdjustmentConfig.ts";
import {
  GRID_COLOR_PICKER_CONFIG,
  gridColorFromHueLightness,
  gridColorToHueLightness,
} from "../slicer/gridConstants.ts";
import {
  GRID_LINE_STYLE_ORDER,
  gridModeFromStyleIndex,
  styleIndexFromGridMode,
} from "../slicer/gridLinePatternConfig.ts";
import {
  isoDisplayAngleFromInternal,
  isoInternalAngleFromDisplay,
} from "../slicer/gridControlConfig.ts";
import { DEFAULT_HEIGHT_IN, DEFAULT_WIDTH_IN } from "../slicer/defaults.ts";
import { getSliceNewContentBox } from "../slicer/slicePresets.ts";

type BottomControlDeckProps = {
  touchPadOnly?: boolean;
  selectedControlId?: string;
  onSelectedControlChange?: (controlId: string) => void;
  hasImage: boolean;
  imageZoom: number;
  imageOffsetX: number;
  imageOffsetY: number;
  setImageZoom: (value: number) => void;
  setImageOffsetX: (value: number) => void;
  setImageOffsetY: (value: number) => void;
  imageAdjustments: ImageAdjustments;
  updateImageAdjustment: <K extends keyof ImageAdjustments>(
    key: K,
    value: ImageAdjustments[K],
  ) => void;
  gridMode: GridMode;
  gridColor: GridColor;
  printedWidthIn: number;
  printedHeightIn: number;
  maintainAspectRatio: boolean;
  imageAspectRatio: number | null;
  gridSizeIn: GridSize;
  gridRotation: number;
  gridPerspectiveAngle: number;
  gridLineThickness: number;
  gridPhaseX: number;
  gridPhaseY: number;
  sliceSize: SliceSize;
  sliceOrientation: SliceOrientation;
  setGridMode: (value: GridMode) => void;
  setGridColor: (value: GridColor) => void;
  setGridSizeIn: (value: GridSize) => void;
  setGridColumns: (value: number) => void;
  setGridRows: (value: number) => void;
  setGridRotation: (value: number) => void;
  setGridPerspectiveAngle: (value: number) => void;
  setGridLineThickness: (value: number) => void;
  setGridPhaseX: (value: number) => void;
  setGridPhaseY: (value: number) => void;
  setPaperSize: (width: number, height: number) => void;
  beginHistoryTransaction?: () => void;
  endHistoryTransaction?: () => void;
};

type DeckPaneProps = {
  title: string;
  children: ReactNode;
  contentPadding?: string;
  scrollable?: boolean;
  flat?: boolean;
  attachedTitleRail?: boolean;
};

function DeckPane({
  title,
  children,
  contentPadding = "10px",
  scrollable = true,
  flat = false,
  attachedTitleRail = false,
}: DeckPaneProps) {
  return (
    <PanelSection
      title={title}
      marginBottom="0px"
      fillHeight
      bodyPadding="0"
      flat={flat}
      titlePlacement={attachedTitleRail ? "rail" : "top"}
      railAttached={attachedTitleRail}
    >
      <div
        style={{
          minHeight: 0,
          minWidth: 0,
          position: "relative",
          overflowY: scrollable ? "auto" : "hidden",
          overscrollBehavior: "contain",
          padding: contentPadding,
          boxSizing: "border-box",
        }}
      >
        {children}
      </div>
    </PanelSection>
  );
}

const placeholderStyle = {
  margin: 0,
  color: theme.panel.mutedText,
  fontSize: "13px",
  lineHeight: 1.45,
} as const;

const menuStackStyle: CSSProperties = {
  display: "grid",
  alignContent: "start",
  gap: "7px",
};

function menuButtonStyle(selected: boolean): CSSProperties {
  return {
    width: "100%",
    minHeight: "42px",
    padding: "8px 10px",
    border: "2px solid",
    borderColor: selected
      ? theme.control.selectedBorder
      : theme.control.buttonBorder,
    borderRadius: "7px",
    background: selected
      ? theme.control.selectedBackground
      : `linear-gradient(to bottom, ${theme.control.buttonPrimaryTop}, ${theme.control.buttonPrimaryBottom})`,
    color: theme.control.buttonText,
    boxShadow: theme.control.buttonInsetHighlight,
    fontWeight: 700,
    textAlign: "left",
    cursor: "pointer",
  };
}

export default function BottomControlDeck({
  touchPadOnly = false,
  selectedControlId,
  onSelectedControlChange,
  hasImage,
  imageZoom,
  imageOffsetX,
  imageOffsetY,
  setImageZoom,
  setImageOffsetX,
  setImageOffsetY,
  imageAdjustments,
  updateImageAdjustment,
  gridMode,
  gridColor,
  printedWidthIn,
  printedHeightIn,
  maintainAspectRatio,
  imageAspectRatio,
  gridSizeIn,
  gridRotation,
  gridPerspectiveAngle,
  gridLineThickness,
  gridPhaseX,
  gridPhaseY,
  sliceSize,
  sliceOrientation,
  setGridMode,
  setGridColor,
  setGridSizeIn,
  setGridColumns,
  setGridRows,
  setGridRotation,
  setGridPerspectiveAngle,
  setGridLineThickness,
  setGridPhaseX,
  setGridPhaseY,
  setPaperSize,
  beginHistoryTransaction,
  endHistoryTransaction,
}: BottomControlDeckProps) {
  const [activeCategory, setActiveCategory] =
    useState<BottomMenuCategoryId>("image");
  const [internalActiveControlId, setInternalActiveControlId] = useState(
    touchPadOnly ? "zoom-pan" : "choose-image",
  );
  const activeControlId = selectedControlId ?? internalActiveControlId;

  const activeControls = useMemo(
    () => getBottomControlsForCategory(activeCategory),
    [activeCategory],
  );
  const activeControl = getBottomControl(activeControlId);
  const touchPadPaneTitle = activeControl
    ? (() => {
        const groupTitle = activeControl.category === "pdf"
          ? "OUTPUT"
          : activeControl.category.toUpperCase();
        return groupTitle;
      })()
    : "X/Y Touch Pad";
  const [touchPadValue, setTouchPadValue] = useState<VectorTouchPadValue>({});
  const isZoomPanActive = activeControlId === "zoom-pan";
  const imageControlKeys: Record<
    string,
    readonly [keyof ImageAdjustments, (keyof ImageAdjustments)?]
  > = {
    "brightness-contrast": ["exposure", "contrast"],
    "gamma-exposure": ["gamma", "exposure"],
    "color-balance": ["saturation", "vibrance"],
    "light-balance": ["shadows", "highlights"],
    curves: ["curveInput", "curveOutput"],
    levels: ["levelsBlack", "levelsWhite"],
    perspective: ["tiltX", "tiltY"],
  };
  const imageControlValues: Record<string, VectorTouchPadValue> = {
    "image-zoom": { x: imageZoom },
    "brightness-contrast": {
      x: imageAdjustments.exposure,
      y: imageAdjustments.contrast,
    },
    "gamma-exposure": {
      x: imageAdjustments.gamma,
      y: imageAdjustments.exposure,
    },
    "color-balance": {
      x: imageAdjustments.saturation,
      y: imageAdjustments.vibrance,
    },
    "light-balance": {
      x: imageAdjustments.shadows,
      y: imageAdjustments.highlights,
    },
    curves: {
      x: imageAdjustments.curveInput,
      y: imageAdjustments.curveOutput,
    },
    levels: {
      x: imageAdjustments.levelsBlack,
      y: imageAdjustments.levelsWhite,
    },
    perspective: {
      x: imageAdjustments.tiltX,
      y: imageAdjustments.tiltY,
    },
  };
  const selectedGridColor = gridColorToHueLightness(gridColor);
  const gridControlValues: Record<string, VectorTouchPadValue> = {
    "grid-color": {
      x: selectedGridColor.hue,
      y: selectedGridColor.lightness,
    },
    "grid-style-width": {
      x: gridLineThickness,
      y: styleIndexFromGridMode(gridMode),
    },
    "grid-position": { x: gridPhaseX, y: gridPhaseY },
    "grid-zoom": { x: gridSizeIn },
    "grid-scale": {
      x: printedWidthIn / gridSizeIn,
      y: printedHeightIn / gridSizeIn,
    },
    "grid-rotation": { x: gridRotation },
    "grid-iso": { x: isoDisplayAngleFromInternal(gridPerspectiveAngle) },
    "grid-thickness": { x: gridLineThickness },
  };
  const displayedTouchPadValue = isZoomPanActive
    ? { x: imageOffsetX, y: imageOffsetY }
    : imageControlValues[activeControlId] ??
      gridControlValues[activeControlId] ??
      (activeControlId === "page-size"
        ? { x: printedWidthIn, y: printedHeightIn }
        : touchPadValue);

  function changeTouchPadValue(next: VectorTouchPadValue) {
    if (isZoomPanActive) {
      if (next.x !== undefined) setImageOffsetX(next.x);
      if (next.y !== undefined) setImageOffsetY(next.y);
      return;
    }
    if (activeControlId === "image-zoom" && next.x !== undefined) {
      setImageZoom(next.x);
      return;
    }
    const imageKeys = imageControlKeys[activeControlId];
    if (imageKeys) {
      if (next.x !== undefined) updateImageAdjustment(imageKeys[0], next.x);
      if (imageKeys[1] && next.y !== undefined) {
        updateImageAdjustment(imageKeys[1], next.y);
      }
      return;
    }
    if (activeControlId === "grid-position") {
      if (next.x !== undefined) setGridPhaseX(next.x);
      if (next.y !== undefined) setGridPhaseY(next.y);
      return;
    }
    if (activeControlId === "grid-zoom" && next.x !== undefined) {
      setGridSizeIn(next.x);
      return;
    }
    if (
      activeControlId === "grid-color" &&
      next.x !== undefined &&
      next.y !== undefined
    ) {
      setGridColor(gridColorFromHueLightness(next.x, next.y));
      return;
    }
    if (activeControlId === "grid-style-width") {
      if (next.x !== undefined) setGridLineThickness(next.x);
      if (next.y !== undefined) setGridMode(gridModeFromStyleIndex(next.y));
      return;
    }
    if (activeControlId === "grid-iso" && next.x !== undefined) {
      setGridPerspectiveAngle(isoInternalAngleFromDisplay(next.x));
      return;
    }
    if (activeControlId === "grid-scale") {
      if (next.x !== undefined) setGridColumns(next.x);
      if (next.y !== undefined) setGridRows(next.y);
      return;
    }
    if (activeControlId === "page-size") {
      setPaperSize(
        next.x ?? printedWidthIn,
        next.y ?? printedHeightIn,
      );
      return;
    }
    const gridScalarSetters: Record<string, (value: number) => void> = {
      "grid-rotation": setGridRotation,
      "grid-thickness": setGridLineThickness,
    };
    const gridSetter = gridScalarSetters[activeControlId];
    if (gridSetter && next.x !== undefined) {
      gridSetter(next.x);
      return;
    }
    setTouchPadValue(next);
  }

  function formatAxisValue(value: number, axis: BottomControlAxis) {
    return formatValueWithUnit(value, axis.unit, axis.displayScale);
  }

  function getControlValue(
    control: BottomControlDefinition,
  ): VectorTouchPadValue {
    if (control.id === "zoom-pan") {
      return { x: imageOffsetX, y: imageOffsetY };
    }
    return (
      imageControlValues[control.id] ??
      gridControlValues[control.id] ??
      (control.id === activeControlId
        ? touchPadValue
        : {
            x: control.xAxis?.neutral,
            y: control.yAxis?.neutral,
          })
    );
  }

  function getControlValueRows(control: BottomControlDefinition) {
    if (control.id === "grid-type") {
      return [`TYPE: ${gridMode.toUpperCase()}`];
    }
    if (control.id === "grid-color") {
      const color = gridColorToHueLightness(gridColor);
      return [
        `HUE: ${formatSigFigs(color.hue)}°`,
        `LIGHTNESS: ${formatSigFigs(color.lightness)}%`,
      ];
    }
    if (control.id === "grid-style-width") {
      return [
        `WIDTH: ${formatSigFigs(gridLineThickness)}`,
        `STYLE: ${GRID_LINE_STYLE_ORDER[styleIndexFromGridMode(gridMode)].toUpperCase()}`,
      ];
    }
    if (control.id === "zoom-pan") {
      return [
        `ZOOM: ${imageZoom.toFixed(1)}%`,
        `PAN: X ${imageOffsetX.toFixed(1)}% / Y ${imageOffsetY.toFixed(1)}%`,
      ];
    }
    const value = getControlValue(control);
    return [
      control.xAxis && value.x !== undefined
        ? `${control.xAxis.label.toUpperCase()}: ${formatAxisValue(value.x, control.xAxis)}`
        : null,
      control.yAxis && value.y !== undefined
        ? `${control.yAxis.label.toUpperCase()}: ${formatAxisValue(value.y, control.yAxis)}`
        : null,
    ]
      .filter((row): row is string => Boolean(row));
  }

  function resetControl(control: BottomControlDefinition) {
    if (control.id === "grid-type") {
      setGridMode("line");
      return;
    }
    if (control.id === "image-zoom") {
      setImageZoom(IMAGE_ADJUSTMENT_CONFIG.zoom.neutral);
      return;
    }
    if (control.id === "grid-color") {
      setGridColor(gridColorFromHueLightness(
        GRID_COLOR_PICKER_CONFIG.defaultHue,
        GRID_COLOR_PICKER_CONFIG.defaultLightness,
      ));
      return;
    }
    if (control.id === "grid-style-width") {
      setGridLineThickness(1);
      setGridMode("line");
      return;
    }
    if (control.id === "zoom-pan") {
      setImageZoom(IMAGE_ADJUSTMENT_CONFIG.zoom.neutral);
      setImageOffsetX(0);
      setImageOffsetY(0);
      return;
    }

    const imageKeys = imageControlKeys[control.id];
    if (imageKeys) {
      if (control.xAxis) {
        updateImageAdjustment(imageKeys[0], control.xAxis.neutral);
      }
      if (imageKeys[1] && control.yAxis) {
        updateImageAdjustment(imageKeys[1], control.yAxis.neutral);
      }
      return;
    }
    if (control.id === "grid-position") {
      setGridPhaseX(0);
      setGridPhaseY(0);
      return;
    }
    if (control.id === "page-size") {
      setPaperSize(DEFAULT_WIDTH_IN, DEFAULT_HEIGHT_IN);
      return;
    }
    const gridScalarResets: Record<string, () => void> = {
      "grid-scale": () => {
        setGridColumns(DEFAULT_WIDTH_IN);
        setGridRows(DEFAULT_HEIGHT_IN);
      },
      "grid-zoom": () => setGridSizeIn(1),
      "grid-rotation": () => setGridRotation(0),
      "grid-iso": () => setGridPerspectiveAngle(0),
      "grid-thickness": () => setGridLineThickness(1),
    };
    const resetGridScalar = gridScalarResets[control.id];
    if (resetGridScalar) {
      resetGridScalar();
      return;
    }

    if (control.id === activeControlId) {
      setTouchPadValue({
        x: control.xAxis?.neutral,
        y: control.yAxis?.neutral,
      });
    }
  }

  function selectControl(controlId: string) {
    const control = getBottomControl(controlId);
    setInternalActiveControlId(controlId);
    onSelectedControlChange?.(controlId);
    setTouchPadValue({
      x: control?.xAxis?.neutral,
      y: control?.yAxis?.neutral,
    });
  }

  function selectCategory(categoryId: BottomMenuCategoryId) {
    const category = BOTTOM_MENU_CATEGORIES.find(
      (candidate) => candidate.id === categoryId,
    );
    if (!category) return;

    setActiveCategory(category.id);
    selectControl(category.defaultControlId);
  }

  return (
    <section
      aria-label="Bottom control deck"
      style={{
        minHeight: 0,
        minWidth: 0,
        display: "grid",
        gridTemplateColumns: touchPadOnly
          ? "minmax(0, 1fr)"
          : "repeat(3, minmax(0, 1fr))",
        gap: "8px",
      }}
    >
      {!touchPadOnly && <DeckPane title="Main Menu">
        <nav aria-label="Control categories" style={menuStackStyle}>
          {BOTTOM_MENU_CATEGORIES.map((category) => {
            const selected = category.id === activeCategory;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={selected}
                onClick={() => selectCategory(category.id)}
                style={menuButtonStyle(selected)}
              >
                {category.label}
              </button>
            );
          })}
        </nav>
      </DeckPane>}

      {!touchPadOnly && <DeckPane title="Submenu">
        {activeControls.length > 0 ? (
          <div aria-label="Available controls" style={menuStackStyle}>
            {activeControls.map((control) => {
              const selected = control.id === activeControlId;
              const disabled = Boolean(control.requiresImage && !hasImage);
              const hasVariables = Boolean(
                control.xAxis ||
                  control.yAxis ||
                  control.id === "zoom-pan" ||
                  control.id === "grid-type" ||
                  control.id === "grid-color",
              );
              const valueRows = hasVariables
                ? getControlValueRows(control)
                : [];
              return (
                <div
                  key={control.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: hasVariables
                      ? "minmax(0, 1fr) 42px"
                      : "minmax(0, 1fr)",
                    gap: "5px",
                    opacity: disabled ? 0.45 : 1,
                  }}
                >
                  <button
                    type="button"
                    aria-pressed={selected}
                    disabled={disabled}
                    title={
                      disabled
                        ? `${control.label} requires an image`
                        : control.description
                    }
                    onClick={() => selectControl(control.id)}
                    style={{
                      ...menuButtonStyle(selected),
                      display: "grid",
                      alignContent: "center",
                      gap: "2px",
                      cursor: disabled ? "not-allowed" : "pointer",
                    }}
                  >
                    {hasVariables
                      ? valueRows.map((row) => (
                          <span
                            key={row.split(":")[0]}
                            style={{
                              minWidth: 0,
                              fontSize: "12px",
                              fontWeight: 700,
                              lineHeight: 1.2,
                              overflowWrap: "anywhere",
                            }}
                          >
                            {row}
                          </span>
                        ))
                      : <span>{control.label}</span>}
                  </button>
                  {hasVariables && (
                    <button
                      type="button"
                      aria-label={`Reset ${control.label}`}
                      title={`Reset ${control.label}`}
                      disabled={disabled}
                      onClick={() => resetControl(control)}
                      style={{
                        minHeight: "42px",
                        width: "42px",
                        padding: 0,
                        border: `2px solid ${theme.control.buttonBorder}`,
                        borderRadius: "7px",
                        background: `linear-gradient(to bottom, ${theme.control.buttonPrimaryTop}, ${theme.control.buttonPrimaryBottom})`,
                        color: theme.control.buttonText,
                        boxShadow: theme.control.buttonInsetHighlight,
                        fontSize: "22px",
                        fontWeight: 700,
                        cursor: disabled ? "not-allowed" : "pointer",
                      }}
                    >
                      ↺
                    </button>
                  )}
                </div>
              );
            })}
            {isZoomPanActive && (
              <label
                style={{
                  display: "grid",
                  gap: "6px",
                  padding: "8px 2px 0",
                  color: theme.panel.text,
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                <span>Zoom: {imageZoom.toFixed(1)}%</span>
                <input
                  type="range"
                  aria-label="Zoom"
                  min={IMAGE_ADJUSTMENT_CONFIG.zoom.min}
                  max={IMAGE_ADJUSTMENT_CONFIG.zoom.max}
                  step={IMAGE_ADJUSTMENT_CONFIG.zoom.step}
                  value={imageZoom}
                  disabled={!hasImage}
                  onChange={(event) => setImageZoom(Number(event.target.value))}
                  style={{
                    width: "100%",
                    minHeight: "32px",
                    margin: 0,
                    cursor: hasImage ? "pointer" : "not-allowed",
                  }}
                />
              </label>
            )}
          </div>
        ) : (
          <p style={placeholderStyle}>No controls are available in this menu.</p>
        )}
      </DeckPane>}

      <DeckPane
        title={touchPadPaneTitle}
        contentPadding="0"
        scrollable={false}
        flat
        attachedTitleRail
      >
        {activeControl?.requiresImage && !hasImage ? (
          <p style={placeholderStyle}>
            Load an image to use {activeControl.label}.
          </p>
        ) : activeControl?.id === "grid-type" ? (
          <div
            style={{
              ...menuStackStyle,
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              padding: "10px",
            }}
          >
            {(["none", "line", "dash", "corner"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={gridMode === mode}
                onClick={() => setGridMode(mode)}
                style={menuButtonStyle(gridMode === mode)}
              >
                {mode.toUpperCase()}
              </button>
            ))}
          </div>
        ) : activeControl?.xAxis || activeControl?.yAxis ? (
          <VectorTouchPad
            label={activeControl.label}
            xAxis={activeControl.xAxis}
            yAxis={activeControl.yAxis}
            value={displayedTouchPadValue}
            onChange={changeTouchPadValue}
            onInteractionStart={beginHistoryTransaction}
            onInteractionEnd={endHistoryTransaction}
            surface={activeControl.surface}
            constraintAspectRatio={
              activeControl.id === "grid-scale"
                ? printedWidthIn / printedHeightIn
                : activeControl.id === "page-size" &&
                    maintainAspectRatio &&
                    imageAspectRatio
                  ? imageAspectRatio
                : undefined
            }
            resetValue={
              activeControl.id === "grid-scale"
                ? { x: printedWidthIn, y: printedHeightIn }
                : undefined
            }
            pageGridSize={(() => {
              if (activeControl.id !== "grid-scale" && activeControl.id !== "page-size") {
                return undefined;
              }
              const contentBox = getSliceNewContentBox(sliceSize, sliceOrientation);
              const page = {
                width: contentBox.widthIn,
                height: contentBox.heightIn,
              };
              return activeControl.id === "grid-scale"
                ? { width: page.width / gridSizeIn, height: page.height / gridSizeIn }
                : page;
            })()}
          />
        ) : activeControl ? (
          <div style={{ display: "grid", gap: "8px" }}>
            <strong style={{ color: theme.panel.text, fontSize: "14px" }}>
              {activeControl.label}
            </strong>
            <p style={placeholderStyle}>
              {activeControl.description ??
                "This control does not use two-dimensional input."}
            </p>
          </div>
        ) : (
          <p style={placeholderStyle}>Select a control from the submenu.</p>
        )}
      </DeckPane>
    </section>
  );
}
