import type { ImageAdjustments } from "./types.ts";
import { getRotatedDimensions } from "./imageRotation.ts";
import { drawRotatedAdjustedImageToCanvas } from "./imageRenderPipeline.ts";
import type { ImageRotation } from "./types.ts";

const THUMBNAIL_WIDTH = 160;
const THUMBNAIL_HEIGHT = 100;

export async function createProjectThumbnail(
  imageBlob: Blob,
  adjustments: ImageAdjustments,
  rotation: ImageRotation = "0",
): Promise<Blob | undefined> {
  const imageUrl = URL.createObjectURL(imageBlob);

  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Could not create project thumbnail."));
      image.src = imageUrl;
    });

    const rotatedCanvas = document.createElement("canvas");
    const dimensions = getRotatedDimensions(image.naturalWidth, image.naturalHeight, rotation);
    const scale = Math.min(1, 1280 / Math.max(dimensions.width, dimensions.height));
    drawRotatedAdjustedImageToCanvas({
      canvas: rotatedCanvas,
      image,
      sourceWidth: image.naturalWidth,
      sourceHeight: image.naturalHeight,
      destWidth: Math.max(1, Math.round(dimensions.width * scale)),
      destHeight: Math.max(1, Math.round(dimensions.height * scale)),
      rotation,
      adjustments,
    });
    const canvas = document.createElement("canvas");
    canvas.width = THUMBNAIL_WIDTH;
    canvas.height = THUMBNAIL_HEIGHT;
    const targetAspect = THUMBNAIL_WIDTH / THUMBNAIL_HEIGHT;
    const sourceAspect = rotatedCanvas.width / rotatedCanvas.height;
    const sourceWidth = sourceAspect > targetAspect
      ? rotatedCanvas.height * targetAspect
      : rotatedCanvas.width;
    const sourceHeight = sourceAspect > targetAspect
      ? rotatedCanvas.height
      : rotatedCanvas.width / targetAspect;
    canvas.getContext("2d")?.drawImage(
      rotatedCanvas,
      (rotatedCanvas.width - sourceWidth) / 2,
      (rotatedCanvas.height - sourceHeight) / 2,
      sourceWidth,
      sourceHeight,
      0,
      0,
      THUMBNAIL_WIDTH,
      THUMBNAIL_HEIGHT,
    );

    return await new Promise<Blob | undefined>((resolve) =>
      canvas.toBlob((blob) => resolve(blob ?? undefined), "image/webp", 0.78),
    );
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
