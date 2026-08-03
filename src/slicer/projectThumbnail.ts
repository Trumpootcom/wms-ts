import type { ImageAdjustments } from "./types.ts";
import { drawAdjustedSliceToCanvas } from "./imageAdjustments.ts";

const THUMBNAIL_WIDTH = 160;
const THUMBNAIL_HEIGHT = 100;

export async function createProjectThumbnail(
  imageBlob: Blob,
  adjustments: ImageAdjustments,
): Promise<Blob | undefined> {
  const imageUrl = URL.createObjectURL(imageBlob);

  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Could not create project thumbnail."));
      image.src = imageUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = THUMBNAIL_WIDTH;
    canvas.height = THUMBNAIL_HEIGHT;
    const targetAspect = THUMBNAIL_WIDTH / THUMBNAIL_HEIGHT;
    const sourceAspect = image.naturalWidth / image.naturalHeight;
    const sourceWidth = sourceAspect > targetAspect
      ? image.naturalHeight * targetAspect
      : image.naturalWidth;
    const sourceHeight = sourceAspect > targetAspect
      ? image.naturalHeight
      : image.naturalWidth / targetAspect;

    drawAdjustedSliceToCanvas({
      canvas,
      image,
      sourceX: (image.naturalWidth - sourceWidth) / 2,
      sourceY: (image.naturalHeight - sourceHeight) / 2,
      sourceWidth,
      sourceHeight,
      destWidth: THUMBNAIL_WIDTH,
      destHeight: THUMBNAIL_HEIGHT,
      adjustments,
    });

    return await new Promise<Blob | undefined>((resolve) =>
      canvas.toBlob((blob) => resolve(blob ?? undefined), "image/webp", 0.78),
    );
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
