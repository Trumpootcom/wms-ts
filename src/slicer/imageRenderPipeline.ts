import type { ImageAdjustments, ImageRotation } from "./types.ts";
import { drawAdjustedSliceToCanvas } from "./imageAdjustments.ts";
import { rotateCanvas } from "./imageRotation.ts";

export function drawRotatedAdjustedImageToCanvas(args: {
  canvas: HTMLCanvasElement;
  image: CanvasImageSource;
  sourceWidth: number;
  sourceHeight: number;
  destWidth: number;
  destHeight: number;
  rotation: ImageRotation;
  adjustments: ImageAdjustments;
}): void {
  const {
    canvas,
    image,
    sourceWidth,
    sourceHeight,
    destWidth,
    destHeight,
    rotation,
    adjustments,
  } = args;
  const quarterTurn = rotation === "90ccw" || rotation === "90cw";
  const unrotatedWidth = quarterTurn ? destHeight : destWidth;
  const unrotatedHeight = quarterTurn ? destWidth : destHeight;
  const sourceCanvas = canvas.ownerDocument.createElement("canvas");
  sourceCanvas.width = Math.max(1, Math.round(unrotatedWidth));
  sourceCanvas.height = Math.max(1, Math.round(unrotatedHeight));
  const sourceCtx = sourceCanvas.getContext("2d");
  if (!sourceCtx) throw new Error("Could not create image render canvas.");
  sourceCtx.drawImage(
    image,
    0,
    0,
    sourceWidth,
    sourceHeight,
    0,
    0,
    sourceCanvas.width,
    sourceCanvas.height,
  );

  const rotatedCanvas = rotateCanvas(sourceCanvas, rotation);
  drawAdjustedSliceToCanvas({
    canvas,
    image: rotatedCanvas,
    sourceX: 0,
    sourceY: 0,
    sourceWidth: rotatedCanvas.width,
    sourceHeight: rotatedCanvas.height,
    destWidth,
    destHeight,
    adjustments,
  });
}
