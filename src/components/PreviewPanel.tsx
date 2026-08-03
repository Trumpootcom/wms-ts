import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent, WheelEvent } from "react";
import type {
  GridColor,
  GridMode,
  GridSize,
  ImageAdjustments,
  SliceOrientation,
  SliceEstimate,
  SliceSize,
} from "../slicer/types.ts";
import { buildImageViewRect } from "../slicer/imageView.ts";
import { drawAdjustedSliceToCanvas } from "../slicer/imageAdjustments.ts";
import { PREVIEW_LAYOUT_CONFIG } from "../config/previewLayoutConfig.ts";
import { IMAGE_ADJUSTMENT_CONFIG } from "../slicer/imageAdjustmentConfig.ts";
import { MAX_SIZE_IN, MIN_SIZE_IN } from "../slicer/defaults.ts";
import { getTileConfig } from "../slicer/math.ts";
import { theme } from "../theme.ts";
import { formatSigFigs } from "../utils/format.ts";
import SvgGridLayer from "./ui/SvgGridLayer";

type SourceSizeReport = {
  sourceWidthIn: number;
  sourceHeightIn: number;
  stretchX: number;
  stretchY: number;
};

type PreviewPanelProps = {
  imageUrl: string | null;
  printedWidthIn: number;
  printedHeightIn: number;
  gridMode: GridMode;
  gridPerspectiveAngle: number;
  gridRotation: number;
  gridColor: GridColor;
  gridSizeIn: GridSize;
  gridPhaseX?: number;
  gridPhaseY?: number;
  gridLineThickness?: number;
  sliceSize: SliceSize;
  sliceOrientation: SliceOrientation;
  sliceEstimate: SliceEstimate;
  sourceSizeReport: SourceSizeReport | null;
  sourcePixelWidth: number | null;
  sourcePixelHeight: number | null;
  exportDpi: number;
  imageAdjustments: ImageAdjustments;
  imageZoom: number;
  imageOffsetX: number;
  imageOffsetY: number;
  setImageZoom: (value: number) => void;
  setImageOffsetX: (value: number) => void;
  setImageOffsetY: (value: number) => void;
  setGridSizeIn: (value: GridSize) => void;
  setGridPhaseX: (value: number) => void;
  setGridPhaseY: (value: number) => void;
  setPaperSize: (width: number, height: number) => void;
  hideGestureGuidance?: boolean;
  touchInteractionMode?: "image" | "grid" | "paper";
};

type PreviewInteractionMode = "image" | "grid" | "paper";

type DragStart = {
  mode: PreviewInteractionMode;
  pointerId: number;
  x: number;
  y: number;
  imageOffsetX: number;
  imageOffsetY: number;
  gridPhaseX: number;
  gridPhaseY: number;
};

type PinchStart = {
  mode: PreviewInteractionMode;
  distance: number;
  imageZoom: number;
  gridSizeIn: number;
  printedWidthIn: number;
  printedHeightIn: number;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

function PreviewPanel({
  imageUrl,
  printedWidthIn,
  printedHeightIn,
  gridMode,
  gridPerspectiveAngle,
  gridRotation,
  gridColor,
  gridSizeIn,
  gridPhaseX,
  gridPhaseY,
  gridLineThickness,
  sliceSize,
  sliceOrientation,
  sourcePixelWidth,
  sourcePixelHeight,
  imageAdjustments,
  imageZoom,
  imageOffsetX,
  imageOffsetY,
  setImageZoom,
  setImageOffsetX,
  setImageOffsetY,
  setGridSizeIn,
  setGridPhaseX,
  setGridPhaseY,
  setPaperSize,
  hideGestureGuidance = false,
  touchInteractionMode = "image",
}: PreviewPanelProps) {

  const previewMeasureRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<DragStart | null>(null);
  const activePointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchStartRef = useRef<PinchStart | null>(null);
  const adjustedPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loadedSource, setLoadedSource] = useState<{
    sourceUrl: string;
    image: HTMLImageElement;
  } | null>(null);
  const [touchMode, setTouchMode] = useState<PreviewInteractionMode>(
    touchInteractionMode,
  );
  const [previewStage, setPreviewStage] = useState({ width: 1, height: 1 });

  useEffect(() => {
    if (!imageUrl) return;

    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (!cancelled) setLoadedSource({ sourceUrl: imageUrl, image });
    };
    image.src = imageUrl;

    return () => {
      cancelled = true;
      image.onload = null;
    };
  }, [imageUrl]);

  useLayoutEffect(() => {
    const node = previewMeasureRef.current;
    if (!node) return;

    const updateSize = () => {
      const nextWidth = Math.max(node.clientWidth, 1);
      const nextHeight = Math.max(node.clientHeight, 1);

      setPreviewStage((prev) => {
        if (prev.width === nextWidth && prev.height === nextHeight) {
          return prev;
        }

        return {
          width: nextWidth,
          height: nextHeight,
        };
      });
    };

    updateSize();

    const animationFrame = window.requestAnimationFrame(updateSize);

    const observer = new ResizeObserver(() => {
      updateSize();
    });

    observer.observe(node);
    window.addEventListener("resize", updateSize);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", updateSize);
      observer.disconnect();
    };
  }, [imageUrl]);

  const sliceLineColor =
    gridColor === "black"
      ? "rgba(220, 38, 38, 0.95)"
      : "rgba(239, 68, 68, 0.95)";
  const tileConfig = getTileConfig(sliceSize, sliceOrientation);
  const worldWidthFt = (printedWidthIn / gridSizeIn) * 5;
  const worldHeightFt = (printedHeightIn / gridSizeIn) * 5;

  const stageAspect = printedWidthIn / printedHeightIn;

  const stageWidth = Math.max(previewStage.width, 1);
  const stageHeight = Math.max(previewStage.height, 1);

  let frameWidthPx = stageWidth;
  let frameHeightPx = frameWidthPx / stageAspect;

  if (frameHeightPx > stageHeight) {
    frameHeightPx = stageHeight;
    frameWidthPx = frameHeightPx * stageAspect;
  }

  frameWidthPx = Math.max(1, Math.floor(frameWidthPx));
  frameHeightPx = Math.max(1, Math.floor(frameHeightPx));

  let previewImageStyle: CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "fill",
    display: "block",
  };
  let imagePanScaleX = 0;
  let imagePanScaleY = 0;

  if (sourcePixelWidth && sourcePixelHeight) {
    const viewRect = buildImageViewRect({
      sourceImageWidth: sourcePixelWidth,
      sourceImageHeight: sourcePixelHeight,
      printedWidthIn,
      printedHeightIn,
      imageZoom,
      imageOffsetX,
      imageOffsetY,
    });

    const scaleX = frameWidthPx / viewRect.sourceWidth;
    const scaleY = frameHeightPx / viewRect.sourceHeight;
    const maxOffsetX = Math.max(0, (sourcePixelWidth - viewRect.sourceWidth) / 2);
    const maxOffsetY = Math.max(
      0,
      (sourcePixelHeight - viewRect.sourceHeight) / 2,
    );

    imagePanScaleX = maxOffsetX > 0 ? 100 / (scaleX * maxOffsetX) : 0;
    imagePanScaleY = maxOffsetY > 0 ? 100 / (scaleY * maxOffsetY) : 0;

    previewImageStyle = {
      position: "absolute",
      left: `${-viewRect.sourceX * scaleX}px`,
      top: `${-viewRect.sourceY * scaleY}px`,
      width: `${sourcePixelWidth * scaleX}px`,
      height: `${sourcePixelHeight * scaleY}px`,
      display: "block",
      maxWidth: "none",
      maxHeight: "none",
    };
  }

  useEffect(() => {
    const canvas = adjustedPreviewCanvasRef.current;
    if (!canvas || !imageUrl || loadedSource?.sourceUrl !== imageUrl) return;

    const timer = window.setTimeout(() => {
      const sourceImage = loadedSource.image;
      const desiredMaxDimension = Math.min(
        1280,
        Math.max(
          480,
          Math.max(frameWidthPx, frameHeightPx) *
            Math.min(window.devicePixelRatio, 2) *
            (imageZoom / 100),
        ),
      );
      const scale = Math.min(
        1,
        desiredMaxDimension /
          Math.max(sourceImage.naturalWidth, sourceImage.naturalHeight),
      );

      drawAdjustedSliceToCanvas({
        canvas,
        image: sourceImage,
        sourceX: 0,
        sourceY: 0,
        sourceWidth: sourceImage.naturalWidth,
        sourceHeight: sourceImage.naturalHeight,
        destWidth: Math.max(1, sourceImage.naturalWidth * scale),
        destHeight: Math.max(1, sourceImage.naturalHeight * scale),
        adjustments: imageAdjustments,
      });
    }, 16);

    return () => window.clearTimeout(timer);
  }, [
    frameHeightPx,
    frameWidthPx,
    imageAdjustments,
    imageUrl,
    imageZoom,
    loadedSource,
  ]);

  function handlePreviewWheel(e: WheelEvent<HTMLDivElement>) {
    e.preventDefault();

    const interactionMode: PreviewInteractionMode = e.altKey
      ? "grid"
      : touchMode;

    if (interactionMode === "grid") {
      const gridStep = e.deltaY < 0 ? 0.1 : -0.1;
      setGridSizeIn(roundToTenth(clamp(gridSizeIn + gridStep, 0.5, 1.5)));
      return;
    }

    if (interactionMode === "paper") {
      const factor = e.shiftKey ? 1.15 : 1.05;
      scalePaper(e.deltaY < 0 ? factor : 1 / factor);
      return;
    }

    if (!imageUrl) return;

    const zoomStepSize = e.shiftKey
      ? IMAGE_ADJUSTMENT_CONFIG.zoom.fastWheelStep
      : IMAGE_ADJUSTMENT_CONFIG.zoom.wheelStep;
    const zoomStep = e.deltaY < 0 ? zoomStepSize : -zoomStepSize;
    setImageZoom(clamp(
      imageZoom + zoomStep,
      IMAGE_ADJUSTMENT_CONFIG.zoom.min,
      IMAGE_ADJUSTMENT_CONFIG.zoom.max,
    ));
  }

  function scalePaper(requestedScale: number) {
    const minimumScale = Math.max(
      MIN_SIZE_IN / printedWidthIn,
      MIN_SIZE_IN / printedHeightIn,
    );
    const maximumScale = Math.min(
      MAX_SIZE_IN / printedWidthIn,
      MAX_SIZE_IN / printedHeightIn,
    );
    const scale = clamp(requestedScale, minimumScale, maximumScale);
    setPaperSize(
      printedWidthIn * scale,
      printedHeightIn * scale,
    );
  }

  function handleImagePointerDown(e: PointerEvent<HTMLDivElement>) {
    const interactionMode: PreviewInteractionMode = e.altKey
      ? "grid"
      : touchMode;
    if (!imageUrl && interactionMode !== "paper") return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 2) {
      const [first, second] = [...activePointersRef.current.values()];
      pinchStartRef.current = {
        mode: interactionMode,
        distance: Math.max(Math.hypot(second.x - first.x, second.y - first.y), 1),
        imageZoom,
        gridSizeIn,
        printedWidthIn,
        printedHeightIn,
      };
      dragStartRef.current = null;
      return;
    }

    dragStartRef.current = {
      mode: interactionMode,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      imageOffsetX,
      imageOffsetY,
      gridPhaseX: gridPhaseX ?? 0,
      gridPhaseY: gridPhaseY ?? 0,
    };
  }

  function handleImagePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    const pinchStart = pinchStartRef.current;
    if (pinchStart && activePointersRef.current.size >= 2) {
      const [first, second] = [...activePointersRef.current.values()];
      const distance = Math.max(Math.hypot(second.x - first.x, second.y - first.y), 1);
      const scale = distance / pinchStart.distance;
      if (pinchStart.mode === "grid") {
        setGridSizeIn(
          (Math.round(clamp(pinchStart.gridSizeIn * scale, 0.5, 1.5) * 100) /
            100) as GridSize,
        );
      } else if (pinchStart.mode === "paper") {
        const minimumScale = Math.max(
          MIN_SIZE_IN / pinchStart.printedWidthIn,
          MIN_SIZE_IN / pinchStart.printedHeightIn,
        );
        const maximumScale = Math.min(
          MAX_SIZE_IN / pinchStart.printedWidthIn,
          MAX_SIZE_IN / pinchStart.printedHeightIn,
        );
        const paperScale = clamp(scale, minimumScale, maximumScale);
        setPaperSize(
          pinchStart.printedWidthIn * paperScale,
          pinchStart.printedHeightIn * paperScale,
        );
      } else if (imageUrl) {
        setImageZoom(clamp(
          Math.round(pinchStart.imageZoom * scale * 10) / 10,
          IMAGE_ADJUSTMENT_CONFIG.zoom.min,
          IMAGE_ADJUSTMENT_CONFIG.zoom.max,
        ));
      }
      return;
    }

    const dragStart = dragStartRef.current;

    if (!dragStart || dragStart.pointerId !== e.pointerId) return;

    const deltaX = e.clientX - dragStart.x;
    const deltaY = e.clientY - dragStart.y;

    if (dragStart.mode === "grid") {
      const deltaPaperX = (deltaX / frameWidthPx) * printedWidthIn;
      const deltaPaperY = (deltaY / frameHeightPx) * printedHeightIn;
      setGridPhaseX(
        clamp(
          dragStart.gridPhaseX + deltaPaperX / gridSizeIn,
          -1,
          1,
        ),
      );
      setGridPhaseY(
        clamp(
          dragStart.gridPhaseY + deltaPaperY / gridSizeIn,
          -1,
          1,
        ),
      );
      return;
    }

    if (dragStart.mode === "paper") return;

    setImageOffsetX(
      clamp(dragStart.imageOffsetX - deltaX * imagePanScaleX, -100, 100),
    );
    setImageOffsetY(
      clamp(dragStart.imageOffsetY - deltaY * imagePanScaleY, -100, 100),
    );
  }

  function stopImageDrag(e: PointerEvent<HTMLDivElement>) {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) pinchStartRef.current = null;
    if (dragStartRef.current?.pointerId === e.pointerId) {
      dragStartRef.current = null;
    }
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        minHeight: 0,
        minWidth: 0,
        overflow: "hidden",
        display: "grid",
        padding: `${PREVIEW_LAYOUT_CONFIG.paddingTopPx}px ${PREVIEW_LAYOUT_CONFIG.paddingLeftRightPx}px ${PREVIEW_LAYOUT_CONFIG.paddingBottomPx}px`,
        border: 0,
        borderLeft: `1px solid ${theme.preview.border}`,
        background: theme.preview.surface,
        boxShadow: "inset 9px 0 10px -10px hsl(42 25% 8% / 70%)",
        boxSizing: "border-box",
      }}
      onWheel={handlePreviewWheel}
    >
        <div
          ref={previewMeasureRef}
          style={{
            alignSelf: "stretch",
            justifySelf: "stretch",
            minHeight: 0,
            minWidth: 0,
            display: "grid",
            placeItems: "center",
            overflow: "visible",
            boxSizing: "border-box",
            overscrollBehavior: "contain",
            position: "relative",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: `${-PREVIEW_LAYOUT_CONFIG.paddingTopPx}px`,
              right: `${-PREVIEW_LAYOUT_CONFIG.paddingLeftRightPx}px`,
              bottom: `${-PREVIEW_LAYOUT_CONFIG.paddingBottomPx}px`,
              left: `${-PREVIEW_LAYOUT_CONFIG.paddingLeftRightPx}px`,
              zIndex: 1,
              pointerEvents: "none",
            }}
          >
          <div
            aria-live="polite"
            style={{
              position: "absolute",
              top: `${PREVIEW_LAYOUT_CONFIG.paddingOverlayPx}px`,
              left: "50%",
              zIndex: 6,
              transform: "translateX(-50%)",
              display: "grid",
              gap: "1px",
              padding: "5px 10px",
              borderRadius: "4px",
              background: "hsl(0 0% 0% / 50%)",
              color: "white",
              fontSize: "12px",
              fontWeight: 700,
              lineHeight: 1.25,
              textAlign: "center",
              whiteSpace: "nowrap",
              pointerEvents: "none",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <span>
              PAPER: {formatSigFigs(printedWidthIn)} × {formatSigFigs(printedHeightIn)}&quot;
            </span>
            <span>
              WORLD: {formatSigFigs(worldWidthFt)} × {formatSigFigs(worldHeightFt)} ft
            </span>
            <span>GRID SIZE: {formatSigFigs(gridSizeIn)}&quot;</span>
          </div>

          <nav
            aria-label="Preview interaction target"
            style={{
              position: "absolute",
              bottom: `${PREVIEW_LAYOUT_CONFIG.paddingOverlayPx}px`,
              left: "50%",
              zIndex: 7,
              transform: "translateX(-50%)",
              display: "flex",
              pointerEvents: "auto",
              gap: "4px",
              padding: "4px",
              borderRadius: "8px",
              background: "hsl(42 20% 15% / 48%)",
            }}
          >
            {(["image", "grid", "paper"] as const).map((mode) => {
              const selected = touchMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${mode} zoom and pan mode`}
                  title={`${mode.charAt(0).toUpperCase() + mode.slice(1)} mode`}
                  onClick={() => setTouchMode(mode)}
                  style={{
                    width: "48px",
                    height: "42px",
                    display: "grid",
                    gridTemplateRows: "26px auto",
                    placeItems: "center",
                    padding: "3px 4px",
                    border: `1px solid ${selected ? theme.control.selectedBorder : "hsl(0 0% 100% / 55%)"}`,
                    borderRadius: "6px",
                    background: selected
                      ? theme.control.selectedBackground
                      : "hsl(42 25% 92% / 86%)",
                    color: "hsl(42 25% 8%)",
                    boxShadow: "none",
                    cursor: "pointer",
                  }}
                >
                  <svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true">
                    {mode === "image" ? (
                      <>
                        <rect x="2.5" y="3.5" width="19" height="17" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
                        <circle cx="7.5" cy="8.5" r="2.2" fill="currentColor" />
                        <path d="M4.5 18l5.2-5.5 3.2 3.1 4.2-5 4.4 4.6V18z" fill="currentColor" />
                      </>
                    ) : mode === "grid" ? (
                      <>
                        <rect x="3" y="3" width="18" height="18" rx="1" fill="none" stroke="currentColor" strokeWidth="2" />
                        <path d="M9 3v18M15 3v18M3 9h18M3 15h18" fill="none" stroke="currentColor" strokeWidth="1.5" />
                      </>
                    ) : (
                      <path d="M6 2.5h8l4 4V21.5H6zM14 2.5v4h4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    )}
                  </svg>
                  <span style={{ fontSize: "8px", fontWeight: 800, lineHeight: 1 }}>
                    {mode.toUpperCase()}
                  </span>
                </button>
              );
            })}
          </nav>

          {!hideGestureGuidance && <div className="preview-gesture-guidance"
            style={{
              position: "absolute",
              top: `${PREVIEW_LAYOUT_CONFIG.paddingOverlayPx}px`,
              left: `${PREVIEW_LAYOUT_CONFIG.paddingOverlayPx}px`,
              zIndex: 4,
              padding: "4px 8px",
              borderRadius: "4px",
              background: "hsl(42 38% 72% / 48%)",
              color: "hsl(42 35% 16%)",
              fontSize: "12px",
              fontWeight: 700,
              lineHeight: 1.3,
              textAlign: "center",
              pointerEvents: "none",
              whiteSpace: "nowrap",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "max-content max-content",
                columnGap: "12px",
                rowGap: "2px",
                textAlign: "left",
              }}
            >
              <span>SCROLL</span>
              <span>ZOOM IMAGE (SLOW)</span>
              <span>SHIFT-SCROLL</span>
              <span>ZOOM IMAGE (FAST)</span>
              <span>CLICK-DRAG</span>
              <span>PAN IMAGE</span>
            </div>
          </div>}

          {!hideGestureGuidance && <div className="preview-gesture-guidance"
            style={{
              position: "absolute",
              top: `${PREVIEW_LAYOUT_CONFIG.paddingOverlayPx}px`,
              right: `${PREVIEW_LAYOUT_CONFIG.paddingOverlayPx}px`,
              zIndex: 4,
              padding: "4px 8px",
              borderRadius: "4px",
              background: "hsl(42 38% 72% / 48%)",
              color: "hsl(42 35% 16%)",
              fontSize: "12px",
              fontWeight: 700,
              lineHeight: 1.3,
              textAlign: "center",
              pointerEvents: "none",
              whiteSpace: "nowrap",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "max-content max-content",
                columnGap: "12px",
                rowGap: "2px",
                textAlign: "left",
              }}
            >
              <span>ALT-SCROLL</span>
              <span>GRID RESIZE</span>
              <span>ALT-CLICK-DRAG</span>
              <span>GRID PAN</span>
            </div>
          </div>}

          </div>
          <div
            style={{
              position: "relative",
              width: `${frameWidthPx}px`,
              height: `${frameHeightPx}px`,
            }}
          >
          <div
            id="mapStage"
            onPointerDown={handleImagePointerDown}
            onPointerMove={handleImagePointerMove}
            onPointerUp={stopImageDrag}
            onPointerCancel={stopImageDrag}
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              border: `1px solid ${theme.preview.border}`,
              boxSizing: "border-box",
              background: theme.preview.surface,
              boxShadow: `0 1px 4px ${theme.preview.shadow}`,
              overflow: "hidden",
              cursor: imageUrl ? "move" : "default",
              touchAction: "none",
              userSelect: "none",
            }}
          >
          <div
            id="image"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              overflow: "hidden",
            }}
          >
            {imageUrl ? (
              <>
                <canvas
                  ref={adjustedPreviewCanvasRef}
                  role="img"
                  aria-label="Uploaded map preview"
                  style={previewImageStyle}
                />

                <SvgGridLayer
                  printedWidthIn={printedWidthIn}
                  printedHeightIn={printedHeightIn}
                  gridMode={gridMode}
                  gridPerspectiveAngle={gridPerspectiveAngle}
                  gridRotation={gridRotation}
                  gridColor={gridColor}
                  gridSizeIn={gridSizeIn}
                  gridPhaseX={gridPhaseX}
                  gridPhaseY={gridPhaseY}
                  gridLineThickness={gridLineThickness}
                />

                <div
                  id="page-slice-overlay"
                  style={{
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    boxSizing: "border-box",
                    border: `2px solid ${sliceLineColor}`,
                    backgroundImage: `
                      linear-gradient(to right, ${sliceLineColor} 2px, transparent 2px),
                      linear-gradient(to bottom, ${sliceLineColor} 2px, transparent 2px)
                    `,
                    backgroundSize: `${
                      (tileConfig.widthIn / printedWidthIn) * 100
                    }% ${(tileConfig.heightIn / printedHeightIn) * 100}%`,
                    backgroundPosition: "0 0, 0 0",
                    backgroundRepeat: "repeat",
                  }}
                />
              </>
            ) : (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: theme.panel.mutedText,
                  fontSize: "18px",
                  background:
                    `linear-gradient(135deg, ${theme.preview.placeholderStart}, ${theme.preview.placeholderEnd})`,
                }}
              >
                No image loaded
              </div>
            )}
          </div>
          </div>
          </div>
        </div>
    </div>
  );
}

export default PreviewPanel;
