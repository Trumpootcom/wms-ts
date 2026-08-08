// src/hooks/useSlicerState.ts
import { useEffect, useMemo, useState } from "react";
import {
  buildSliceEstimate,
  clamp,
  roundToTenth,
} from "../slicer/math.ts";
import { exportSlicedPdf } from "../slicer/pdf.ts";
import {
  buildSavedPageSetup,
  createProjectFile,
  getProjectDownloadFileName,
  openProjectFile,
} from "../slicer/projectFile.ts";
import {
  deleteLocalProject,
  getLocalProject,
  listLocalProjects,
  renameLocalProject,
  requestPersistentProjectStorage,
  saveLocalProject,
  type LocalProjectSummary,
} from "../slicer/projectStore.ts";
import { createProjectThumbnail } from "../slicer/projectThumbnail.ts";
import { prepareMobileImage } from "../slicer/mobileImageImport.ts";
import {
  DEFAULT_HEIGHT_IN,
  DEFAULT_WIDTH_IN,
  EXPORT_DPI,
  MAX_SIZE_IN,
  MIN_SIZE_IN,
} from "../slicer/defaults.ts";
import type {
  GridColor,
  GridMode,
  GridSize,
  ImageAdjustments,
  ImageRotation,
  SliceOrientation,
  SliceSize,
} from "../slicer/types.ts";
import { IMAGE_ADJUSTMENT_CONFIG } from "../slicer/imageAdjustmentConfig.ts";
import { buildImageViewRect } from "../slicer/imageView.ts";
import { getRotatedDimensions } from "../slicer/imageRotation.ts";

const DEFAULT_IMAGE_ADJUSTMENTS: ImageAdjustments = {
  brightness: IMAGE_ADJUSTMENT_CONFIG.brightness.neutral,
  contrast: IMAGE_ADJUSTMENT_CONFIG.contrast.neutral,
  saturation: IMAGE_ADJUSTMENT_CONFIG.saturation.neutral,
  vibrance: IMAGE_ADJUSTMENT_CONFIG.vibrance.neutral,
  gamma: IMAGE_ADJUSTMENT_CONFIG.gamma.neutral,
  exposure: IMAGE_ADJUSTMENT_CONFIG.exposure.neutral,
  shadows: IMAGE_ADJUSTMENT_CONFIG.shadows.neutral,
  highlights: IMAGE_ADJUSTMENT_CONFIG.highlights.neutral,
  curveInput: IMAGE_ADJUSTMENT_CONFIG.curve.neutralInput,
  curveOutput: IMAGE_ADJUSTMENT_CONFIG.curve.neutralOutput,
  tiltX: IMAGE_ADJUSTMENT_CONFIG.tilt.neutral,
  tiltY: IMAGE_ADJUSTMENT_CONFIG.tilt.neutral,
  perspective: IMAGE_ADJUSTMENT_CONFIG.tilt.neutral,
  levelsBlack: IMAGE_ADJUSTMENT_CONFIG.levels.neutralBlack,
  levelsWhite: IMAGE_ADJUSTMENT_CONFIG.levels.neutralWhite,
};

function normalizeImageAdjustments(
  adjustments: Partial<ImageAdjustments> | undefined,
): ImageAdjustments {
  const normalized = { ...DEFAULT_IMAGE_ADJUSTMENTS, ...adjustments };
  if (adjustments?.tiltY === undefined && adjustments?.perspective !== undefined) {
    normalized.tiltY = adjustments.perspective;
  }
  return normalized;
}

export function useSlicerState() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [imageFileName, setImageFileName] = useState<string>("map-image");
  const [imageAspectRatio, setImageAspectRatio] = useState<number | null>(null);
  const [sourcePixelWidth, setSourcePixelWidth] = useState<number | null>(null);
  const [sourcePixelHeight, setSourcePixelHeight] = useState<number | null>(null);

  const [printedWidthIn, setPrintedWidthIn] = useState<number>(DEFAULT_WIDTH_IN);
  const [printedHeightIn, setPrintedHeightIn] =
    useState<number>(DEFAULT_HEIGHT_IN);
  const [maintainAspectRatio, setMaintainAspectRatio] =
    useState<boolean>(false);

  const [gridMode, setGridMode] = useState<GridMode>("line");
  const [gridRotation, setGridRotation] = useState<number>(0);
  const [gridPerspectiveAngle, setGridPerspectiveAngle] = useState<number>(0);

  const [gridColor, setGridColor] = useState<GridColor>("black");
  const [sliceSize, setSliceSize] = useState<SliceSize>("8x10.5");
  const [sliceOrientation, setSliceOrientation] =
    useState<SliceOrientation>("portrait");
  const [gridSizeIn, setGridSizeIn] = useState<GridSize>(1);

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportMessage, setExportMessage] = useState<string>("");
  const [localProjects, setLocalProjects] = useState<LocalProjectSummary[]>([]);
  const [activeLocalProjectId, setActiveLocalProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string>("WMS Saved Map");

  async function refreshLocalProjects() {
    setLocalProjects(await listLocalProjects());
  }

  useEffect(() => {
    void refreshLocalProjects().catch(console.error);
    void requestPersistentProjectStorage();
  }, []);

  const [imageAdjustments, setImageAdjustments] =
    useState<ImageAdjustments>(DEFAULT_IMAGE_ADJUSTMENTS);
  const [imageRotation, setImageRotationState] = useState<ImageRotation>("0");
  const rotatedImageAspectRatio =
    imageAspectRatio !== null &&
    (imageRotation === "90ccw" || imageRotation === "90cw")
      ? 1 / imageAspectRatio
      : imageAspectRatio;

  const [imageZoom, setImageZoomState] = useState<number>(
    IMAGE_ADJUSTMENT_CONFIG.zoom.neutral,
  );
  const [imageOffsetX, setImageOffsetX] = useState(0);
  const [imageOffsetY, setImageOffsetY] = useState(0);
  const [gridLineThickness, setGridLineThickness] = useState<number>(1);

  const [gridPhaseX, setGridPhaseX] = useState<number>(0);
  const [gridPhaseY, setGridPhaseY] = useState<number>(0);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const prepared = await prepareMobileImage(file);
      const url = URL.createObjectURL(prepared.blob);

      setSourcePixelWidth(prepared.width);
      setSourcePixelHeight(prepared.height);

      const aspect = prepared.width / prepared.height;
      const nextProjectName =
        file.name.replace(/\.[^.]+$/, "") || "WMS Saved Map";
      let nextPrintedWidthIn = printedWidthIn;
      let nextPrintedHeightIn = printedHeightIn;

      if (maintainAspectRatio) {
        nextPrintedHeightIn = clamp(
          roundToTenth(printedWidthIn / aspect),
          MIN_SIZE_IN,
          MAX_SIZE_IN,
        );
        nextPrintedWidthIn = clamp(
          roundToTenth(nextPrintedHeightIn * aspect),
          MIN_SIZE_IN,
          MAX_SIZE_IN,
        );
      }

      setImageAspectRatio(aspect);
      setImageUrl(url);
      setImageBlob(prepared.blob);
      setImageFileName(file.name || "map-image");
      setProjectName(nextProjectName);
      setGridSizeIn(1);
      setImageAdjustments(DEFAULT_IMAGE_ADJUSTMENTS);
      setImageRotationState("0");
      setImageZoomState(IMAGE_ADJUSTMENT_CONFIG.zoom.neutral);
      setImageOffsetX(0);
      setImageOffsetY(0);

      if (maintainAspectRatio) {
        setPrintedHeightIn(nextPrintedHeightIn);
        setPrintedWidthIn(nextPrintedWidthIn);
      }

      const projectBlob = await createProjectFile({
        projectName: nextProjectName,
        mapName: nextProjectName,
        imageBlob: prepared.blob,
        imageFileName: file.name || "map-image",
        sourcePixelWidth: prepared.width,
        sourcePixelHeight: prepared.height,
        settings: {
          printedWidthIn: nextPrintedWidthIn,
          printedHeightIn: nextPrintedHeightIn,
          maintainAspectRatio,
          gridMode,
          gridPerspectiveAngle,
          gridRotation,
          gridColor,
          gridSizeIn: 1,
          gridPhaseX,
          gridPhaseY,
          gridLineThickness,
          sliceSize,
          sliceOrientation,
          pageSetup: buildSavedPageSetup(sliceSize, sliceOrientation),
          imageAdjustments: DEFAULT_IMAGE_ADJUSTMENTS,
          imageRotation: "0",
          imageZoom: IMAGE_ADJUSTMENT_CONFIG.zoom.neutral,
          imageOffsetX: 0,
          imageOffsetY: 0,
          exportDpi: EXPORT_DPI,
        },
      });
      const thumbnailBlob = await createProjectThumbnail(
        prepared.blob,
        DEFAULT_IMAGE_ADJUSTMENTS,
        "0",
      );
      const saved = await saveLocalProject(
        projectBlob,
        nextProjectName,
        null,
        thumbnailBlob,
      );
      setActiveLocalProjectId(saved.id);
      await refreshLocalProjects();
      setExportMessage(
        prepared.rotated
          ? "New project created; landscape image rotated to portrait."
          : "New project created.",
      );
    } catch (error) {
      console.error(error);
      setExportMessage("Image load failed.");
    }
  }

  async function loadSavedImage(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob);

    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not load the project image."));
      img.src = url;
    });

    if (!img.width || !img.height) {
      throw new Error("The project image is not valid.");
    }

    setImageUrl(url);
    setImageBlob(blob);
    setImageFileName(fileName);
    setSourcePixelWidth(img.width);
    setSourcePixelHeight(img.height);
    setImageAspectRatio(img.width / img.height);
  }

  function updateWidth(nextWidthRaw: number) {
    const nextWidth = clamp(roundToTenth(nextWidthRaw), MIN_SIZE_IN, MAX_SIZE_IN);

    if (maintainAspectRatio && rotatedImageAspectRatio) {
      let nextHeight = roundToTenth(nextWidth / rotatedImageAspectRatio);
      nextHeight = clamp(nextHeight, MIN_SIZE_IN, MAX_SIZE_IN);

      const adjustedWidth = clamp(
        roundToTenth(nextHeight * rotatedImageAspectRatio),
        MIN_SIZE_IN,
        MAX_SIZE_IN,
      );

      setPrintedWidthIn(adjustedWidth);
      setPrintedHeightIn(nextHeight);
      return;
    }

    setPrintedWidthIn(nextWidth);
  }

  function updateHeight(nextHeightRaw: number) {
    const nextHeight = clamp(
      roundToTenth(nextHeightRaw),
      MIN_SIZE_IN,
      MAX_SIZE_IN,
    );

    if (maintainAspectRatio && rotatedImageAspectRatio) {
      let nextWidth = roundToTenth(nextHeight * rotatedImageAspectRatio);
      nextWidth = clamp(nextWidth, MIN_SIZE_IN, MAX_SIZE_IN);

      const adjustedHeight = clamp(
        roundToTenth(nextWidth / rotatedImageAspectRatio),
        MIN_SIZE_IN,
        MAX_SIZE_IN,
      );

      setPrintedWidthIn(nextWidth);
      setPrintedHeightIn(adjustedHeight);
      return;
    }

    setPrintedHeightIn(nextHeight);
  }

  function setPaperSize(width: number, height: number) {
    setPrintedWidthIn(clamp(roundToTenth(width), MIN_SIZE_IN, MAX_SIZE_IN));
    setPrintedHeightIn(clamp(roundToTenth(height), MIN_SIZE_IN, MAX_SIZE_IN));
  }

  function updateMaintainAspectRatio(checked: boolean) {
    setMaintainAspectRatio(checked);

    if (checked && rotatedImageAspectRatio) {
      let nextHeight = roundToTenth(printedWidthIn / rotatedImageAspectRatio);
      nextHeight = clamp(nextHeight, MIN_SIZE_IN, MAX_SIZE_IN);

      const adjustedWidth = clamp(
        roundToTenth(nextHeight * rotatedImageAspectRatio),
        MIN_SIZE_IN,
        MAX_SIZE_IN,
      );

      setPrintedHeightIn(nextHeight);
      setPrintedWidthIn(adjustedWidth);
    }
  }

  function handleAspectRatioToggle(e: React.ChangeEvent<HTMLInputElement>) {
    updateMaintainAspectRatio(e.target.checked);
  }

  const sliceEstimate = useMemo(
    () =>
      buildSliceEstimate(
        printedWidthIn,
        printedHeightIn,
        sliceSize,
        sliceOrientation,
      ),
    [printedWidthIn, printedHeightIn, sliceSize, sliceOrientation],
  );

  const sourceSizeReport = useMemo(() => {
    if (!rotatedImageAspectRatio) return null;

    const printedAspect = printedWidthIn / printedHeightIn;

    let sourceWidthIn: number;
    let sourceHeightIn: number;

    if (rotatedImageAspectRatio >= printedAspect) {
      sourceHeightIn = printedHeightIn;
      sourceWidthIn = printedHeightIn * rotatedImageAspectRatio;
    } else {
      sourceWidthIn = printedWidthIn;
      sourceHeightIn = printedWidthIn / rotatedImageAspectRatio;
    }

    const stretchX = (printedWidthIn / sourceWidthIn) * 100;
    const stretchY = (printedHeightIn / sourceHeightIn) * 100;

    return {
      sourceWidthIn,
      sourceHeightIn,
      stretchX,
      stretchY,
    };
  }, [rotatedImageAspectRatio, printedWidthIn, printedHeightIn]);

  async function handleExportPdf() {
    if (!imageUrl) {
      setExportMessage("Please upload an image first.");
      return;
    }

    setIsExporting(true);
    setExportMessage("Preparing PDF...");

    try {
      await exportSlicedPdf({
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
        gridLineThickness,
        gridPerspectiveAngle,
        gridRotation,
        imageAdjustments,
        imageRotation,
        imageZoom,
        imageOffsetX,
        imageOffsetY,
        exportDpi: EXPORT_DPI,
        onProgress: setExportMessage,
      });

      setExportMessage("PDF downloaded.");
    } catch (error) {
      console.error(error);
      setExportMessage("Export failed.");
    } finally {
      setIsExporting(false);
    }
  }

  async function buildCurrentProjectBlob(name = projectName) {
    if (!imageBlob || !sourcePixelWidth || !sourcePixelHeight) {
      throw new Error("Please upload an image before saving a project.");
    }

    return createProjectFile({
        projectName: name,
        mapName: name,
        imageBlob,
        imageFileName,
        sourcePixelWidth,
        sourcePixelHeight,
        settings: {
          printedWidthIn,
          printedHeightIn,
          maintainAspectRatio,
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
          pageSetup: buildSavedPageSetup(sliceSize, sliceOrientation),
          imageAdjustments,
          imageRotation,
          imageZoom,
          imageOffsetX,
          imageOffsetY,
          exportDpi: EXPORT_DPI,
        },
      });
  }

  function downloadProject(blob: Blob, name: string) {
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = getProjectDownloadFileName(name);
    link.click();
    URL.revokeObjectURL(downloadUrl);
  }

  async function handleExportProject() {
    setExportMessage("Exporting project...");
    try {
      const projectBlob = await buildCurrentProjectBlob();
      downloadProject(projectBlob, projectName);
      setExportMessage("Project exported.");
    } catch (error) {
      console.error(error);
      setExportMessage(error instanceof Error ? error.message : "Project export failed.");
    }
  }

  async function handleSaveProject() {
    setExportMessage("Saving project locally...");
    try {
      const projectBlob = await buildCurrentProjectBlob();
      const thumbnailBlob = imageBlob
        ? await createProjectThumbnail(imageBlob, imageAdjustments, imageRotation)
        : undefined;
      const saved = await saveLocalProject(
        projectBlob,
        projectName,
        activeLocalProjectId,
        thumbnailBlob,
      );
      setActiveLocalProjectId(saved.id);
      await refreshLocalProjects();
      setExportMessage("Project saved locally.");
    } catch (error) {
      console.error(error);
      setExportMessage(error instanceof Error ? error.message : "Local save failed.");
    }
  }

  async function applyOpenedProject(blob: Blob, localId?: string, localName?: string) {
      const project = await openProjectFile(blob);
      const settings = project.settings;
      await loadSavedImage(project.imageBlob, project.imageFileName);
      setProjectName(localName ?? project.projectName);
      setActiveLocalProjectId(localId ?? null);

      setPrintedWidthIn(settings.printedWidthIn);
      setPrintedHeightIn(settings.printedHeightIn);
      setMaintainAspectRatio(settings.maintainAspectRatio);
      setGridMode(settings.gridMode);
      setGridPerspectiveAngle(settings.gridPerspectiveAngle);
      setGridRotation(settings.gridRotation);
      setGridColor(settings.gridColor);
      setGridSizeIn(settings.gridSizeIn);
      setGridPhaseX(settings.gridPhaseX);
      setGridPhaseY(settings.gridPhaseY);
      setGridLineThickness(settings.gridLineThickness);
      setSliceSize(
        settings.sliceSize === "8x10" ? "8x10.5" : settings.sliceSize,
      );
      setSliceOrientation(settings.sliceOrientation);
      setImageAdjustments(normalizeImageAdjustments(settings.imageAdjustments));
      setImageRotationState(settings.imageRotation ?? "0");
      setImageZoomState(settings.imageZoom);
      setImageOffsetX(settings.imageOffsetX);
      setImageOffsetY(settings.imageOffsetY);
      return project;
  }

  async function handleOpenProject(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setExportMessage("Opening project...");

    try {
      const opened = await applyOpenedProject(file);
      const thumbnailBlob = await createProjectThumbnail(
        opened.imageBlob,
        normalizeImageAdjustments(opened.settings.imageAdjustments),
        opened.settings.imageRotation ?? "0",
      );
      const imported = await saveLocalProject(
        file,
        file.name.replace(/\.wmsts$/i, ""),
        null,
        thumbnailBlob,
      );
      setActiveLocalProjectId(imported.id);
      setProjectName(imported.name);
      await refreshLocalProjects();
      setExportMessage("Project imported and added to Recent Projects.");
    } catch (error) {
      console.error(error);
      setExportMessage("Project open failed.");
    }
  }

  async function handleOpenLocalProject(id: string) {
    setExportMessage("Opening local project...");
    try {
      const stored = await getLocalProject(id);
      if (!stored) throw new Error("The local project no longer exists.");
      await applyOpenedProject(stored.blob, stored.id, stored.name);
      setExportMessage("Local project opened.");
    } catch (error) {
      console.error(error);
      setExportMessage("Local project open failed.");
    }
  }

  async function handleRenameLocalProject(id: string, name: string) {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    await renameLocalProject(id, trimmedName);
    if (id === activeLocalProjectId) setProjectName(trimmedName);
    await refreshLocalProjects();
  }

  async function handleDeleteLocalProject(id: string) {
    await deleteLocalProject(id);
    if (id === activeLocalProjectId) setActiveLocalProjectId(null);
    await refreshLocalProjects();
  }

  async function handleExportLocalProject(id: string) {
    const stored = await getLocalProject(id);
    if (!stored) return;
    downloadProject(stored.blob, stored.name);
  }

  function updateImageAdjustment<K extends keyof ImageAdjustments>(
    key: K,
    value: ImageAdjustments[K],
  ) {
    setImageAdjustments((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function resetImageAdjustments() {
    setImageAdjustments(DEFAULT_IMAGE_ADJUSTMENTS);
  }

  function setImageZoom(nextZoomRaw: number) {
    const nextZoom = clamp(
      nextZoomRaw,
      IMAGE_ADJUSTMENT_CONFIG.zoom.min,
      IMAGE_ADJUSTMENT_CONFIG.zoom.max,
    );
    if (nextZoom === imageZoom) return;

    if (sourcePixelWidth && sourcePixelHeight) {
      const source = getRotatedDimensions(
        sourcePixelWidth,
        sourcePixelHeight,
        imageRotation,
      );
      const currentView = buildImageViewRect({
        sourceImageWidth: source.width,
        sourceImageHeight: source.height,
        printedWidthIn,
        printedHeightIn,
        imageZoom,
        imageOffsetX,
        imageOffsetY,
      });
      const nextCenteredView = buildImageViewRect({
        sourceImageWidth: source.width,
        sourceImageHeight: source.height,
        printedWidthIn,
        printedHeightIn,
        imageZoom: nextZoom,
        imageOffsetX: 0,
        imageOffsetY: 0,
      });
      const currentCenterX = currentView.sourceX + currentView.sourceWidth / 2;
      const currentCenterY = currentView.sourceY + currentView.sourceHeight / 2;
      const sourceCenterX = source.width / 2;
      const sourceCenterY = source.height / 2;
      const maxOffsetX = Math.max(0, (source.width - nextCenteredView.sourceWidth) / 2);
      const maxOffsetY = Math.max(0, (source.height - nextCenteredView.sourceHeight) / 2);

      setImageOffsetX(
        maxOffsetX > 0
          ? clamp(((currentCenterX - sourceCenterX) / maxOffsetX) * 100, -100, 100)
          : 0,
      );
      setImageOffsetY(
        maxOffsetY > 0
          ? clamp(((currentCenterY - sourceCenterY) / maxOffsetY) * 100, -100, 100)
          : 0,
      );
    }

    setImageZoomState(nextZoom);
  }

  function setImageRotation(nextRotation: ImageRotation) {
    if (nextRotation === imageRotation) return;

    const currentIsQuarterTurn =
      imageRotation === "90ccw" || imageRotation === "90cw";
    const nextIsQuarterTurn =
      nextRotation === "90ccw" || nextRotation === "90cw";

    if (currentIsQuarterTurn !== nextIsQuarterTurn) {
      setPrintedWidthIn(printedHeightIn);
      setPrintedHeightIn(printedWidthIn);
      setSliceOrientation((current) =>
        current === "portrait" ? "landscape" : "portrait",
      );
    }

    setImageRotationState(nextRotation);
  }
  return {
    imageUrl,
    imageBlob,
    imageFileName,
    imageAspectRatio: rotatedImageAspectRatio,
    sourcePixelWidth,
    sourcePixelHeight,

    printedWidthIn,
    printedHeightIn,
    maintainAspectRatio,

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

    imageZoom,
    imageOffsetX,
    imageOffsetY,

    sliceEstimate,
    sourceSizeReport,

    isExporting,
    exportMessage,
    projectName,
    localProjects,
    activeLocalProjectId,

    imageAdjustments,
    imageRotation,

    setGridMode,
    setGridPerspectiveAngle,
    setGridRotation,
    setGridColor,
    setGridSizeIn,
    setGridPhaseX,
    setGridPhaseY,
    setGridLineThickness,
    setSliceSize,
    setSliceOrientation,

    setImageZoom,
    setImageOffsetX,
    setImageOffsetY,
    setImageRotation,

    handleFileUpload,
    handleSaveProject,
    handleExportProject,
    handleOpenProject,
    handleOpenLocalProject,
    handleRenameLocalProject,
    handleDeleteLocalProject,
    handleExportLocalProject,
    updateWidth,
    updateHeight,
    setPaperSize,
    updateMaintainAspectRatio,
    handleAspectRatioToggle,
    handleExportPdf,

    updateImageAdjustment,
    resetImageAdjustments,

    exportDpi: EXPORT_DPI,
  };
}
