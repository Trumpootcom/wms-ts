import type { ImageRotation } from "./types.ts";

export function getRotatedDimensions(
  width: number,
  height: number,
  rotation: ImageRotation,
) {
  return rotation === "90ccw" || rotation === "90cw"
    ? { width: height, height: width }
    : { width, height };
}

export function rotateCanvas(
  source: HTMLCanvasElement,
  rotation: ImageRotation,
  target = document.createElement("canvas"),
): HTMLCanvasElement {
  const dimensions = getRotatedDimensions(source.width, source.height, rotation);
  target.width = dimensions.width;
  target.height = dimensions.height;
  const ctx = target.getContext("2d");
  if (!ctx) throw new Error("Could not create rotated image canvas.");

  if (rotation === "90ccw") {
    ctx.translate(0, target.height);
    ctx.rotate(-Math.PI / 2);
  } else if (rotation === "180") {
    ctx.translate(target.width, target.height);
    ctx.rotate(Math.PI);
  } else if (rotation === "90cw") {
    ctx.translate(target.width, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.drawImage(source, 0, 0);
  return target;
}
