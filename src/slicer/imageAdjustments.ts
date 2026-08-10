// src/slicer/imageAdjustments.ts
import type { ImageAdjustments } from "./types.ts";
import { IMAGE_ADJUSTMENT_CONFIG as config } from "./imageAdjustmentConfig.ts";

function clampByte(value: number): number {
  if (value < 0) return 0;
  if (value > 255) return 255;
  return value;
}

function hermiteValue(
  value: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  m0: number,
  m1: number,
) {
  const span = x1 - x0;
  if (span <= 0) return y1;
  const t = (value - x0) / span;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 +
    (t3 - 2 * t2 + t) * span * m0 +
    (-2 * t3 + 3 * t2) * y1 +
    (t3 - t2) * span * m1;
}

export function curveValue(value: number, input: number, output: number): number {
  const safeInput = clampByte(input);
  const safeOutput = clampByte(output);
  if (safeInput <= 0) return value <= 0 ? safeOutput : safeOutput + value / 255 * (255 - safeOutput);
  if (safeInput >= 255) return value >= 255 ? safeOutput : value / 255 * safeOutput;

  const leftSpan = safeInput;
  const rightSpan = 255 - safeInput;
  const leftSecant = safeOutput / leftSpan;
  const rightSecant = (255 - safeOutput) / rightSpan;
  const angleBisectorSlope = Math.tan(
    (Math.atan(leftSecant) + Math.atan(rightSecant)) / 2,
  );
  const middleSlope = leftSecant <= 0 || rightSecant <= 0
    ? 0
    : Math.min(
        angleBisectorSlope,
        1.5 * Math.min(leftSecant, rightSecant),
      );
  // These endpoint slopes reduce each Hermite section to a monotonic quadratic.
  // Each side therefore bends in only one direction, avoiding an S near an anchor.
  const startSlope = 2 * leftSecant - middleSlope;
  const endSlope = 2 * rightSecant - middleSlope;

  return clampByte(value <= safeInput
    ? hermiteValue(value, 0, safeInput, 0, safeOutput, startSlope, middleSlope)
    : hermiteValue(value, safeInput, 255, safeOutput, 255, middleSlope, endSlope));
}

export function applyImageAdjustmentsToImageData(
  imageData: ImageData,
  adjustments: ImageAdjustments,
): void {
  const data = imageData.data;

  const brightnessFactor =
    (adjustments.brightness / config.brightness.neutral) *
    Math.pow(2, adjustments.exposure ?? config.exposure.neutral);
  const contrastFactor = adjustments.contrast / config.contrast.neutral;
  const vibranceFactor =
    1 + (adjustments.vibrance ?? config.vibrance.neutral) / 100;
  const saturationFactor =
    (adjustments.saturation / config.saturation.neutral) * vibranceFactor;
  const gammaFactor =
    adjustments.gamma > 0 ? adjustments.gamma : config.gamma.neutral;
  const shadows = (adjustments.shadows ?? config.shadows.neutral) / 100;
  const highlights =
    (adjustments.highlights ?? config.highlights.neutral) / 100;
  const levelsBlack =
    adjustments.levelsBlack ?? config.levels.neutralBlack;
  const levelsWhite =
    adjustments.levelsWhite ?? config.levels.neutralWhite;
  const levelsRange = Math.max(1, levelsWhite - levelsBlack);
  const curveInput = adjustments.curveInput ?? config.curve.neutralInput;
  const curveOutput = adjustments.curveOutput ?? config.curve.neutralOutput;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // Brightness
    r *= brightnessFactor;
    g *= brightnessFactor;
    b *= brightnessFactor;

    // Contrast
    r = ((r / 255 - 0.5) * contrastFactor + 0.5) * 255;
    g = ((g / 255 - 0.5) * contrastFactor + 0.5) * 255;
    b = ((b / 255 - 0.5) * contrastFactor + 0.5) * 255;

    // Levels
    r = ((r - levelsBlack) / levelsRange) * 255;
    g = ((g - levelsBlack) / levelsRange) * 255;
    b = ((b - levelsBlack) / levelsRange) * 255;

    // Shadows and highlights, weighted toward their respective tonal ranges.
    const luminance = clampByte(0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const toneAdjustment =
      shadows * Math.pow(1 - luminance, 2) +
      highlights * Math.pow(luminance, 2);
    const toneOffset = toneAdjustment * config.tone.maxOffset;
    r += toneOffset;
    g += toneOffset;
    b += toneOffset;

    // One-point tone curve.
    r = curveValue(clampByte(r), curveInput, curveOutput);
    g = curveValue(clampByte(g), curveInput, curveOutput);
    b = curveValue(clampByte(b), curveInput, curveOutput);

    // Saturation
    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = gray + (r - gray) * saturationFactor;
    g = gray + (g - gray) * saturationFactor;
    b = gray + (b - gray) * saturationFactor;

    // Gamma
    r = 255 * Math.pow(clampByte(r) / 255, 1 / gammaFactor);
    g = 255 * Math.pow(clampByte(g) / 255, 1 / gammaFactor);
    b = 255 * Math.pow(clampByte(b) / 255, 1 / gammaFactor);

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }
}

export function drawAdjustedSliceToCanvas(args: {
  canvas: HTMLCanvasElement;
  image: CanvasImageSource;
  sourceX: number;
  sourceY: number;
  sourceWidth: number;
  sourceHeight: number;
  destWidth: number;
  destHeight: number;
  adjustments: ImageAdjustments;
}): void {
  const {
    canvas,
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    destWidth,
    destHeight,
    adjustments,
  } = args;

  canvas.width = Math.round(destWidth);
  canvas.height = Math.round(destHeight);

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Could not get 2D context for slice canvas.");
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const tiltX = Math.min(
    Math.max(adjustments.tiltX ?? config.tilt.neutral, config.tilt.min),
    config.tilt.max,
  );
  const tiltY = Math.min(
    Math.max(
      adjustments.tiltY ?? adjustments.perspective ?? config.tilt.neutral,
      config.tilt.min,
    ),
    config.tilt.max,
  );
  const sourceCanvas = canvas.ownerDocument.createElement("canvas");
  sourceCanvas.width = canvas.width;
  sourceCanvas.height = canvas.height;
  const sourceCtx = sourceCanvas.getContext("2d");
  if (!sourceCtx) {
    throw new Error("Could not get 2D context for perspective source canvas.");
  }
  sourceCtx.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  let horizontalSource: CanvasImageSource = sourceCanvas;
  if (tiltY !== 0) {
    const horizontalCanvas = canvas.ownerDocument.createElement("canvas");
    horizontalCanvas.width = canvas.width;
    horizontalCanvas.height = canvas.height;
    const horizontalCtx = horizontalCanvas.getContext("2d");
    if (!horizontalCtx) {
      throw new Error("Could not get 2D context for horizontal tilt canvas.");
    }
    const strength = Math.abs(tiltY);
    for (let row = 0; row < canvas.height; row += 1) {
      const verticalPosition =
        canvas.height <= 1 ? 0 : row / (canvas.height - 1);
      const edgeWeight =
        tiltY > 0 ? 1 - verticalPosition : verticalPosition;
      const inset = config.tilt.maxInset * strength * edgeWeight;
      horizontalCtx.drawImage(
        sourceCanvas,
        sourceCanvas.width * inset,
        row,
        sourceCanvas.width * (1 - inset * 2),
        1,
        0,
        row,
        canvas.width,
        1,
      );
    }
    horizontalSource = horizontalCanvas;
  }

  if (tiltX === 0) {
    ctx.drawImage(horizontalSource, 0, 0);
  } else {
    const strength = Math.abs(tiltX);
    for (let column = 0; column < canvas.width; column += 1) {
      const horizontalPosition =
        canvas.width <= 1 ? 0 : column / (canvas.width - 1);
      const edgeWeight =
        tiltX < 0 ? 1 - horizontalPosition : horizontalPosition;
      const inset = config.tilt.maxInset * strength * edgeWeight;
      ctx.drawImage(
        horizontalSource,
        column,
        canvas.height * inset,
        1,
        canvas.height * (1 - inset * 2),
        column,
        0,
        1,
        canvas.height,
      );
    }
  }

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  applyImageAdjustmentsToImageData(imageData, adjustments);
  ctx.putImageData(imageData, 0, 0);
}
