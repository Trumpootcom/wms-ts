import { jsPDF } from "jspdf";
import { buildGridPrimitives } from "./gridPrimitives.ts";
import { buildImageViewRect } from "./imageView.ts";
import type {
  GridColor,
  GridMode,
  SliceEstimate,
  SliceOrientation,
  SliceSize,
  ImageRotation,
} from "./types.ts";
import { getRotatedDimensions } from "./imageRotation.ts";
import { drawRotatedAdjustedImageToCanvas } from "./imageRenderPipeline.ts";
import type { ImageAdjustments } from "./types.ts";
import { isDifferenceGridColor, resolveGridColor } from "./gridConstants.ts";
import {
  getSliceContentBox,
  getSlicePreset,
  PAGE_OVERLAP_IN,
} from "./slicePresets.ts";
import {
  gridLineControlToPoints,
  pointsToPixels,
} from "../utils/units.ts";

export async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image for export."));
    img.src = src;
  });
}

export function getPageMargins(sliceSize: SliceSize): {
  left: number;
  top: number;
} {
  const preset = getSlicePreset(sliceSize);

  return {
    left: preset.contentBox.marginLeftIn,
    top: preset.contentBox.marginTopIn,
  };
}

type ExportPdfArgs = {
  imageUrl: string;
  printedWidthIn: number;
  printedHeightIn: number;
  sliceSize: SliceSize;
  sliceOrientation: SliceOrientation;
  sliceEstimate: SliceEstimate;
  gridMode: GridMode;
  gridColor: GridColor;
  gridSizeIn: number;
  gridPhaseX?: number;
  gridPhaseY?: number;
  gridLineThickness?: number;
  gridPerspectiveAngle?: number;
  gridRotation?: number;
  imageZoom: number;
  imageOffsetX: number;
  imageOffsetY: number;
  imageAdjustments: ImageAdjustments;
  imageRotation: ImageRotation;
  exportDpi: number;
  onProgress?: (message: string) => void;
};

type PdfLineSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

type PdfCircle = {
  cx: number;
  cy: number;
  r: number;
};

function isPointInTile(
  xIn: number,
  yIn: number,
  tileXIn: number,
  tileYIn: number,
  tileWidthIn: number,
  tileHeightIn: number,
): boolean {
  return (
    xIn >= tileXIn &&
    xIn <= tileXIn + tileWidthIn &&
    yIn >= tileYIn &&
    yIn <= tileYIn + tileHeightIn
  );
}

function doesSegmentIntersectTile(
  segment: PdfLineSegment,
  tileXIn: number,
  tileYIn: number,
  tileWidthIn: number,
  tileHeightIn: number,
): boolean {
  const left = tileXIn;
  const right = tileXIn + tileWidthIn;
  const top = tileYIn;
  const bottom = tileYIn + tileHeightIn;

  if (
    isPointInTile(segment.x1, segment.y1, tileXIn, tileYIn, tileWidthIn, tileHeightIn) ||
    isPointInTile(segment.x2, segment.y2, tileXIn, tileYIn, tileWidthIn, tileHeightIn)
  ) {
    return true;
  }

  if (segment.x1 < left && segment.x2 < left) return false;
  if (segment.x1 > right && segment.x2 > right) return false;
  if (segment.y1 < top && segment.y2 < top) return false;
  if (segment.y1 > bottom && segment.y2 > bottom) return false;

  return true;
}

function doesCircleIntersectTile(
  circle: PdfCircle,
  tileXIn: number,
  tileYIn: number,
  tileWidthIn: number,
  tileHeightIn: number,
): boolean {
  const left = tileXIn;
  const right = tileXIn + tileWidthIn;
  const top = tileYIn;
  const bottom = tileYIn + tileHeightIn;

  return !(
    circle.cx + circle.r < left ||
    circle.cx - circle.r > right ||
    circle.cy + circle.r < top ||
    circle.cy - circle.r > bottom
  );
}

function drawGridPrimitivesOnTileCanvas(
  ctx: CanvasRenderingContext2D,
  lineSegments: PdfLineSegment[],
  circles: PdfCircle[],
  tileXIn: number,
  tileYIn: number,
  tileWidthPx: number,
  tileHeightPx: number,
  dpi: number,
  strokeStyle: string,
  strokeWidth: number = 1,
  differenceBlend = false,
) {
  const tileWidthIn = tileWidthPx / dpi;
  const tileHeightIn = tileHeightPx / dpi;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, tileWidthPx, tileHeightPx);
  ctx.clip();

  ctx.strokeStyle = strokeStyle;
  ctx.globalCompositeOperation = differenceBlend ? "difference" : "source-over";
  ctx.lineWidth = pointsToPixels(
    gridLineControlToPoints(strokeWidth),
    dpi,
  );

  for (const segment of lineSegments) {
    if (
      !doesSegmentIntersectTile(
        segment,
        tileXIn,
        tileYIn,
        tileWidthIn,
        tileHeightIn,
      )
    ) {
      continue;
    }

    ctx.beginPath();
    ctx.moveTo((segment.x1 - tileXIn) * dpi, (segment.y1 - tileYIn) * dpi);
    ctx.lineTo((segment.x2 - tileXIn) * dpi, (segment.y2 - tileYIn) * dpi);
    ctx.stroke();
  }

  for (const circle of circles) {
    if (
      !doesCircleIntersectTile(
        circle,
        tileXIn,
        tileYIn,
        tileWidthIn,
        tileHeightIn,
      )
    ) {
      continue;
    }

    ctx.beginPath();
    ctx.arc(
      (circle.cx - tileXIn) * dpi,
      (circle.cy - tileYIn) * dpi,
      circle.r * dpi,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  ctx.restore();
}

export async function exportSlicedPdf({
  imageUrl,
  printedWidthIn,
  printedHeightIn,
  sliceSize,
  sliceOrientation,
  sliceEstimate,
  gridMode,
  gridColor,
  gridSizeIn,
  gridPhaseX,
  gridPhaseY, 
  gridLineThickness = 1,
  gridPerspectiveAngle = 45,
  gridRotation = 0,
  imageZoom,
  imageOffsetX,
  imageOffsetY,
  imageAdjustments,
  imageRotation,
  exportDpi,
  onProgress,
}: ExportPdfArgs): Promise<void> {
  const sourceImage = await loadImage(imageUrl);
  const slicePreset = getSlicePreset(sliceSize);
  const pdfPageFormat: [number, number] = [
    slicePreset.paper.widthIn,
    slicePreset.paper.heightIn,
  ];

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "in",
    format: pdfPageFormat,
    compress: true,
  });

  const margins = getPageMargins(sliceSize);
  const exportGridLineColor = resolveGridColor(gridColor);
  const differenceGridBlend = isDifferenceGridColor(gridColor);

  const { lineSegments, circles } = buildGridPrimitives({
    printedWidthIn,
    printedHeightIn,
    gridMode,
    gridPerspectiveAngle,
    gridRotation,
    gridSizeIn,
    gridPhaseX,
    gridPhaseY,
    dashCount: 4,
  });

  // Apply every image adjustment to the complete source before calculating
  // page crops. Geometric adjustments such as Tilt X/Y must use the full
  // image coordinate system or each PDF tile receives a different warp.
  const adjustedSourceCanvas = document.createElement("canvas");
  const maxAdjustedSourceDimension = 4096;
  const adjustedSourceScale = Math.min(
    1,
    maxAdjustedSourceDimension /
      Math.max(sourceImage.naturalWidth, sourceImage.naturalHeight),
  );
  const rotatedSourceDimensions = getRotatedDimensions(
    sourceImage.naturalWidth,
    sourceImage.naturalHeight,
    imageRotation,
  );
  const adjustedSourceWidth = Math.max(
    1,
    Math.round(rotatedSourceDimensions.width * adjustedSourceScale),
  );
  const adjustedSourceHeight = Math.max(
    1,
    Math.round(rotatedSourceDimensions.height * adjustedSourceScale),
  );
  drawRotatedAdjustedImageToCanvas({
    canvas: adjustedSourceCanvas,
    image: sourceImage,
    sourceWidth: sourceImage.naturalWidth,
    sourceHeight: sourceImage.naturalHeight,
    destWidth: adjustedSourceWidth,
    destHeight: adjustedSourceHeight,
    rotation: imageRotation,
    adjustments: imageAdjustments,
  });

  const imageViewRect = buildImageViewRect({
    sourceImageWidth: adjustedSourceCanvas.width,
    sourceImageHeight: adjustedSourceCanvas.height,
    printedWidthIn,
    printedHeightIn,
    imageZoom,
    imageOffsetX,
    imageOffsetY,
  });
  const printableBox = getSliceContentBox(sliceSize, sliceOrientation);

  for (let i = 0; i < sliceEstimate.tiles.length; i++) {
    const tile = sliceEstimate.tiles[i];

    onProgress?.(
      `Rendering page ${i + 1} of ${sliceEstimate.tiles.length} (${tile.label})...`,
    );

    if (i > 0) {
      pdf.addPage(pdfPageFormat, "portrait");
    }

    const overlapLeft = tile.col > 0 ? PAGE_OVERLAP_IN : 0;
    const overlapTop = tile.row > 0 ? PAGE_OVERLAP_IN : 0;
    const overlapRight = tile.xIn + tile.widthIn < printedWidthIn - 0.0001
      ? PAGE_OVERLAP_IN
      : 0;
    const overlapBottom = tile.yIn + tile.heightIn < printedHeightIn - 0.0001
      ? PAGE_OVERLAP_IN
      : 0;
    const cropXIn = tile.xIn - overlapLeft;
    const cropYIn = tile.yIn - overlapTop;
    const cropWidthIn = tile.widthIn + overlapLeft + overlapRight;
    const cropHeightIn = tile.heightIn + overlapTop + overlapBottom;
    const cropWidthPx = Math.max(1, Math.round(cropWidthIn * exportDpi));
    const cropHeightPx = Math.max(1, Math.round(cropHeightIn * exportDpi));

    const cropCanvas = document.createElement("canvas");
    cropCanvas.width = cropWidthPx;
    cropCanvas.height = cropHeightPx;

    const ctx = cropCanvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not create export canvas.");
    }

    const sx =
      imageViewRect.sourceX +
      (cropXIn / printedWidthIn) * imageViewRect.sourceWidth;
    const sy =
      imageViewRect.sourceY +
      (cropYIn / printedHeightIn) * imageViewRect.sourceHeight;
    const sw =
      (cropWidthIn / printedWidthIn) * imageViewRect.sourceWidth;
    const sh =
      (cropHeightIn / printedHeightIn) * imageViewRect.sourceHeight;

    ctx.drawImage(
      adjustedSourceCanvas,
      sx,
      sy,
      sw,
      sh,
      0,
      0,
      cropWidthPx,
      cropHeightPx,
    );

    drawGridPrimitivesOnTileCanvas(
      ctx,
      lineSegments,
      circles,
      cropXIn,
      cropYIn,
      cropWidthPx,
      cropHeightPx,
      exportDpi,
      exportGridLineColor,
      gridLineThickness,
      differenceGridBlend,
    );

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(printableBox.widthIn * exportDpi));
    canvas.height = Math.max(1, Math.round(printableBox.heightIn * exportDpi));
    const pageContentCtx = canvas.getContext("2d");
    if (!pageContentCtx) throw new Error("Could not create page content canvas.");
    pageContentCtx.fillStyle = "white";
    pageContentCtx.fillRect(0, 0, canvas.width, canvas.height);
    pageContentCtx.drawImage(
      cropCanvas,
      Math.round((PAGE_OVERLAP_IN - overlapLeft) * exportDpi),
      Math.round((PAGE_OVERLAP_IN - overlapTop) * exportDpi),
    );

    let pageCanvas = canvas;
    let pageImageWidthIn = printableBox.widthIn;
    let pageImageHeightIn = printableBox.heightIn;

    if (sliceOrientation === "landscape") {
      pageCanvas = document.createElement("canvas");
      pageCanvas.width = canvas.height;
      pageCanvas.height = canvas.width;

      const pageCtx = pageCanvas.getContext("2d");
      if (!pageCtx) {
        throw new Error("Could not create rotated export canvas.");
      }

      pageCtx.translate(0, pageCanvas.height);
      pageCtx.rotate(-Math.PI / 2);
      pageCtx.drawImage(canvas, 0, 0);

      pageImageWidthIn = printableBox.heightIn;
      pageImageHeightIn = printableBox.widthIn;
    }

    const imageDataUrl = pageCanvas.toDataURL("image/jpeg", 0.92);

    pdf.addImage(
      imageDataUrl,
      "JPEG",
      margins.left,
      margins.top,
      pageImageWidthIn,
      pageImageHeightIn,
      undefined,
      "FAST",
    );

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.setTextColor(60, 60, 60);
    pdf.text(
      tile.label,
      slicePreset.paper.widthIn / 2,
      slicePreset.paper.heightIn - 0.12,
      { align: "center" },
    );
  }

  const safeWidth = String(printedWidthIn).replace(".", "_");
  const safeHeight = String(printedHeightIn).replace(".", "_");
  pdf.save(`wms_slices_${safeWidth}x${safeHeight}.pdf`);
}
