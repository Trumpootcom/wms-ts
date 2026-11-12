// src/hooks/useSlicerState.ts
import { useEffect, useMemo, useRef, useState } from "react";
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
  type SavedMapSettings,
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
import {
  connectGoogleDrive,
  createDriveFolder,
  disconnectGoogleDrive,
  downloadDriveProject,
  ensureDriveRoot,
  isGoogleDriveConfigured,
  listDriveFolder,
  renameDriveEntry,
  saveDriveProject,
  trashDriveEntry,
  type DriveProjectEntry,
} from "../slicer/googleDriveProjectStore.ts";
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
import { formatSigFigs } from "../utils/format.ts";
import { isoDisplayAngleFromInternal } from "../slicer/gridControlConfig.ts";
import {
  GRID_LINE_STYLE_LABELS,
  styleIndexFromGridMode,
} from "../slicer/gridLinePatternConfig.ts";
import {
  createSessionHistory,
  canRedoHistory,
  canUndoHistory,
  getRedoLabel,
  getUndoLabel,
  recordHistory,
  recordHistoryEvent,
  redoHistory,
  undoHistory,
  type SessionHistory,
} from "../history/sessionHistory.ts";

type HistorySnapshot = Omit<
  SavedMapSettings,
  "pageSetup" | "exportDpi" | "imageRotation"
> & {
  imageRotation: ImageRotation;
};

const HISTORY_COMMIT_DELAY_MS = 300;

function historyLabel(before: HistorySnapshot, after: HistorySnapshot) {
  const changed = <K extends keyof HistorySnapshot>(key: K) =>
    JSON.stringify(before[key]) !== JSON.stringify(after[key]);

  const number = (value: number) => formatSigFigs(value);
  const pair = (
    section: string,
    label: string,
    fromFirst: number,
    fromSecond: number,
    toFirst: number,
    toSecond: number,
  ) => `${section} - ${label} from (${number(fromFirst)}, ${number(fromSecond)}) to (${number(toFirst)}, ${number(toSecond)})`;
  const value = (section: string, label: string, from: string, to: string) =>
    `${section} - ${label} from ${from} to ${to}`;

  if (changed("imageRotation")) {
    const labels: Record<ImageRotation, string> = {
      "0": "0°",
      "90ccw": "90° CCW",
      "180": "180°",
      "90cw": "90° CW",
    };
    return value(
      "Adjust Image",
      "Rotation",
      labels[before.imageRotation],
      labels[after.imageRotation],
    );
  }

  const adjustmentPairs: Array<{
    label: string;
    first: keyof ImageAdjustments;
    second: keyof ImageAdjustments;
  }> = [
    { label: "Black · White", first: "levelsBlack", second: "levelsWhite" },
    { label: "Input · Output", first: "curveInput", second: "curveOutput" },
    { label: "Exposure · Contrast", first: "exposure", second: "contrast" },
    { label: "Shadows · Highlights", first: "shadows", second: "highlights" },
    { label: "Saturation · Vibrance", first: "saturation", second: "vibrance" },
    { label: "Tilt X · Tilt Y", first: "tiltX", second: "tiltY" },
  ];
  const changedAdjustmentPair = adjustmentPairs.find(
    ({ first, second }) =>
      before.imageAdjustments[first] !== after.imageAdjustments[first] ||
      before.imageAdjustments[second] !== after.imageAdjustments[second],
  );
  if (changedAdjustmentPair) {
    const { label, first, second } = changedAdjustmentPair;
    return pair(
      "Adjust Image",
      label,
      before.imageAdjustments[first],
      before.imageAdjustments[second],
      after.imageAdjustments[first],
      after.imageAdjustments[second],
    );
  }

  const adjustmentSingles: Array<{ label: string; key: keyof ImageAdjustments }> = [
    { label: "Brightness", key: "brightness" },
    { label: "Gamma", key: "gamma" },
    { label: "Perspective", key: "perspective" },
  ];
  const changedAdjustment = adjustmentSingles.find(
    ({ key }) => before.imageAdjustments[key] !== after.imageAdjustments[key],
  );
  if (changedAdjustment) {
    const { label, key } = changedAdjustment;
    return value(
      "Adjust Image",
      label,
      number(before.imageAdjustments[key]),
      number(after.imageAdjustments[key]),
    );
  }

  if (changed("imageZoom")) {
    return value(
      "Adjust Image",
      "Zoom",
      number(before.imageZoom),
      number(after.imageZoom),
    );
  }
  if (changed("imageOffsetX") || changed("imageOffsetY")) {
    return pair(
      "Adjust Image",
      "Pan X · Pan Y",
      before.imageOffsetX,
      before.imageOffsetY,
      after.imageOffsetX,
      after.imageOffsetY,
    );
  }

  if (changed("gridLineThickness") || changed("gridMode")) {
    const styleLabel = (mode: GridMode) =>
      GRID_LINE_STYLE_LABELS[styleIndexFromGridMode(mode)] ?? mode;
    return `Adjust Grid - Width · Style from (${number(before.gridLineThickness)}, ${styleLabel(before.gridMode)}) to (${number(after.gridLineThickness)}, ${styleLabel(after.gridMode)})`;
  }
  if (changed("gridColor")) {
    const label = before.gridColor === "difference" || after.gridColor === "difference"
      ? "Grid Blend"
      : "Color";
    return value("Adjust Grid", label, before.gridColor, after.gridColor);
  }
  if (changed("gridSizeIn")) {
    return value(
      "Adjust Grid",
      "Grid Size",
      number(before.gridSizeIn),
      number(after.gridSizeIn),
    );
  }
  if (changed("gridPhaseX") || changed("gridPhaseY")) {
    return pair(
      "Adjust Grid",
      "Pan X · Pan Y",
      before.gridPhaseX,
      before.gridPhaseY,
      after.gridPhaseX,
      after.gridPhaseY,
    );
  }
  if (changed("gridRotation")) {
    return value(
      "Adjust Grid",
      "Rotation",
      number(before.gridRotation),
      number(after.gridRotation),
    );
  }
  if (changed("gridPerspectiveAngle")) {
    return value(
      "Adjust Grid",
      "ISO Angle",
      number(isoDisplayAngleFromInternal(before.gridPerspectiveAngle)),
      number(isoDisplayAngleFromInternal(after.gridPerspectiveAngle)),
    );
  }

  if (changed("printedWidthIn") || changed("printedHeightIn")) {
    return pair(
      "Adjust Output",
      "Width · Height",
      before.printedWidthIn,
      before.printedHeightIn,
      after.printedWidthIn,
      after.printedHeightIn,
    );
  }
  if (changed("maintainAspectRatio")) {
    return value(
      "Adjust Output",
      "Maintain Aspect Ratio",
      before.maintainAspectRatio ? "True" : "False",
      after.maintainAspectRatio ? "True" : "False",
    );
  }
  if (changed("sliceSize")) {
    const labels: Record<SliceSize, string> = {
      "8x10": "Letter",
      "8x10.5": "Letter",
      ledger: "Ledger",
    };
    return value(
      "Adjust Output",
      "Paper Size",
      labels[before.sliceSize],
      labels[after.sliceSize],
    );
  }
  if (changed("sliceOrientation")) {
    const display = (orientation: SliceOrientation) =>
      orientation === "portrait" ? "Portrait" : "Landscape";
    return value(
      "Adjust Output",
      "Orientation",
      display(before.sliceOrientation),
      display(after.sliceOrientation),
    );
  }
  return "Edit project";
}

function historyMergeKey(before: HistorySnapshot, after: HistorySnapshot) {
  if (before.imageRotation !== after.imageRotation) return undefined;
  if (JSON.stringify(before.imageAdjustments) !== JSON.stringify(after.imageAdjustments)) {
    return undefined;
  }
  if (before.imageZoom !== after.imageZoom) return "image.zoom";
  if (
    before.imageOffsetX !== after.imageOffsetX ||
    before.imageOffsetY !== after.imageOffsetY
  ) return "image.pan";
  if (before.gridSizeIn !== after.gridSizeIn) return "grid.zoom";
  if (before.gridPhaseX !== after.gridPhaseX || before.gridPhaseY !== after.gridPhaseY) {
    return "grid.pan";
  }
  if (
    before.printedWidthIn !== after.printedWidthIn ||
    before.printedHeightIn !== after.printedHeightIn
  ) return "paper.zoom";
  return undefined;
}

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
  const [gridSizeIn, setGridSizeInState] = useState<GridSize>(1);

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportMessage, setExportMessage] = useState<string>("");
  const [localProjects, setLocalProjects] = useState<LocalProjectSummary[]>([]);
  const [activeLocalProjectId, setActiveLocalProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string>("WMS Saved Map");
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveRootId, setDriveRootId] = useState<string | null>(null);
  const [driveCurrentFolderId, setDriveCurrentFolderId] = useState<string | null>(null);
  const [driveBreadcrumbs, setDriveBreadcrumbs] = useState<Array<{ id: string; name: string }>>([]);
  const [driveEntries, setDriveEntries] = useState<DriveProjectEntry[]>([]);
  const [activeDriveProjectId, setActiveDriveProjectId] = useState<string | null>(null);
  const [activeDriveProjectUuid, setActiveDriveProjectUuid] = useState<string | null>(null);

  async function refreshLocalProjects() {
    setLocalProjects(await listLocalProjects());
  }

  async function refreshDriveFolder(folderId = driveCurrentFolderId) {
    if (!folderId) return;
    setDriveLoading(true);
    try {
      setDriveEntries(await listDriveFolder(folderId));
    } finally {
      setDriveLoading(false);
    }
  }

  async function handleConnectGoogleDrive() {
    setDriveLoading(true);
    setExportMessage("Connecting Google Drive...");
    try {
      await connectGoogleDrive();
      const root = await ensureDriveRoot();
      setDriveConnected(true);
      setDriveRootId(root.id);
      setDriveCurrentFolderId(root.id);
      setDriveBreadcrumbs([{ id: root.id, name: root.name }]);
      setDriveEntries(await listDriveFolder(root.id));
      setExportMessage("Google Drive connected.");
    } catch (error) {
      console.error(error);
      setExportMessage(error instanceof Error ? error.message : "Google Drive connection failed.");
    } finally {
      setDriveLoading(false);
    }
  }

  function handleDisconnectGoogleDrive() {
    disconnectGoogleDrive();
    setDriveConnected(false);
    setDriveRootId(null);
    setDriveCurrentFolderId(null);
    setDriveBreadcrumbs([]);
    setDriveEntries([]);
    setActiveDriveProjectId(null);
    setActiveDriveProjectUuid(null);
    setExportMessage("Google Drive disconnected.");
  }

  async function handleOpenDriveFolder(entry: DriveProjectEntry) {
    if (entry.kind !== "folder") return;
    setDriveCurrentFolderId(entry.id);
    setDriveBreadcrumbs((items) => [...items, { id: entry.id, name: entry.name }]);
    await refreshDriveFolder(entry.id);
  }

  async function handleDriveBreadcrumb(index: number) {
    const crumb = driveBreadcrumbs[index];
    if (!crumb) return;
    setDriveCurrentFolderId(crumb.id);
    setDriveBreadcrumbs((items) => items.slice(0, index + 1));
    await refreshDriveFolder(crumb.id);
  }

  async function handleCreateDriveFolder(name: string) {
    const trimmed = name.trim();
    if (!trimmed || !driveCurrentFolderId) return;
    setDriveLoading(true);
    try {
      await createDriveFolder(driveCurrentFolderId, trimmed);
      await refreshDriveFolder(driveCurrentFolderId);
      setExportMessage(`Folder “${trimmed}” created.`);
    } catch (error) {
      console.error(error);
      setExportMessage(error instanceof Error ? error.message : "Could not create Drive folder.");
    } finally {
      setDriveLoading(false);
    }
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

  const historySnapshot = useMemo<HistorySnapshot>(() => ({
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
    imageAdjustments,
    imageRotation,
    imageZoom,
    imageOffsetX,
    imageOffsetY,
  }), [
    gridColor,
    gridLineThickness,
    gridMode,
    gridPerspectiveAngle,
    gridPhaseX,
    gridPhaseY,
    gridRotation,
    gridSizeIn,
    imageAdjustments,
    imageOffsetX,
    imageOffsetY,
    imageRotation,
    imageZoom,
    maintainAspectRatio,
    printedHeightIn,
    printedWidthIn,
    sliceOrientation,
    sliceSize,
  ]);
  const historiesRef = useRef(new Map<string, SessionHistory<HistorySnapshot>>());
  const historyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const historyTransactionRef = useRef<{
    key: string;
    before: HistorySnapshot;
  } | null>(null);
  const latestSnapshotRef = useRef(historySnapshot);
  latestSnapshotRef.current = historySnapshot;
  const projectTransitionRef = useRef(false);
  const applyingHistoryRef = useRef(false);
  const lastObservedRef = useRef<{ key: string; snapshot: HistorySnapshot } | null>(null);
  const [historyRevision, setHistoryRevision] = useState(0);
  const activeHistoryKey = activeDriveProjectId ?? activeLocalProjectId ?? "__unassigned_project__";

  function snapshotsMatch(a: HistorySnapshot, b: HistorySnapshot) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  function restoreProjectHistory(
    value: unknown,
    fallback: HistorySnapshot,
  ): SessionHistory<HistorySnapshot> {
    if (!value || typeof value !== "object") return createSessionHistory(fallback);
    const candidate = value as Partial<SessionHistory<HistorySnapshot>>;
    if (!Array.isArray(candidate.commands)) return createSessionHistory(fallback);
    const commands = candidate.commands.filter((command) =>
      command && typeof command.label === "string" && command.before && command.after
    ).map((command) => ({
      ...command,
      before: { ...fallback, ...command.before, imageAdjustments: normalizeImageAdjustments(command.before.imageAdjustments) },
      after: { ...fallback, ...command.after, imageAdjustments: normalizeImageAdjustments(command.after.imageAdjustments) },
    }));
    const pointer = Math.min(commands.length, Math.max(0, Number(candidate.pointer) || 0));
    const savedPointer = Math.min(commands.length, Math.max(0, Number(candidate.savedPointer) || 0));
    const persistedCurrent = candidate.current;
    const current = persistedCurrent
      ? { ...fallback, ...persistedCurrent, imageAdjustments: normalizeImageAdjustments(persistedCurrent.imageAdjustments) }
      : pointer > 0
        ? commands[pointer - 1].after
        : fallback;
    return { commands, pointer, savedPointer, current };
  }

  function recordSnapshot(
    history: SessionHistory<HistorySnapshot>,
    next: HistorySnapshot,
  ) {
    const mergeKey = historyMergeKey(history.current, next);
    const previous = history.pointer === history.commands.length
      ? history.commands.at(-1)
      : undefined;
    const labelFrom = mergeKey && previous?.mergeKey === mergeKey
      ? previous.before
      : history.current;
    return recordHistory(
      history,
      next,
      historyLabel(labelFrom, next),
      mergeKey,
    );
  }

  function cancelPendingHistoryCommit() {
    if (historyTimerRef.current !== null) {
      clearTimeout(historyTimerRef.current);
      historyTimerRef.current = null;
    }
  }

  function applyHistorySnapshot(snapshot: HistorySnapshot) {
    setPrintedWidthIn(snapshot.printedWidthIn);
    setPrintedHeightIn(snapshot.printedHeightIn);
    setMaintainAspectRatio(snapshot.maintainAspectRatio);
    setGridMode(snapshot.gridMode);
    setGridPerspectiveAngle(snapshot.gridPerspectiveAngle);
    setGridRotation(snapshot.gridRotation);
    setGridColor(snapshot.gridColor);
    setGridSizeInState(snapshot.gridSizeIn);
    setGridPhaseX(snapshot.gridPhaseX);
    setGridPhaseY(snapshot.gridPhaseY);
    setGridLineThickness(snapshot.gridLineThickness);
    setSliceSize(snapshot.sliceSize);
    setSliceOrientation(snapshot.sliceOrientation);
    setImageAdjustments(snapshot.imageAdjustments);
    setImageRotationState(snapshot.imageRotation);
    setImageZoomState(snapshot.imageZoom);
    setImageOffsetX(snapshot.imageOffsetX);
    setImageOffsetY(snapshot.imageOffsetY);
  }

  function beginHistoryTransaction() {
    if (!imageBlob || projectTransitionRef.current || historyTransactionRef.current) {
      return;
    }

    cancelPendingHistoryCommit();
    const key = activeHistoryKey;
    let history = historiesRef.current.get(key);
    if (!history) {
      history = createSessionHistory(historySnapshot);
      historiesRef.current.set(key, history);
    } else if (!snapshotsMatch(history.current, historySnapshot)) {
      history = recordSnapshot(history, historySnapshot);
      historiesRef.current.set(key, history);
      setHistoryRevision((revision) => revision + 1);
    }

    historyTransactionRef.current = { key, before: historySnapshot };
  }

  function endHistoryTransaction() {
    const transaction = historyTransactionRef.current;
    if (!transaction) return;

    window.setTimeout(() => {
      if (historyTransactionRef.current !== transaction) return;
      historyTransactionRef.current = null;
      if (projectTransitionRef.current || activeHistoryKey !== transaction.key) return;

      const after = latestSnapshotRef.current;
      const history = historiesRef.current.get(transaction.key);
      if (!history || snapshotsMatch(transaction.before, after)) return;

      historiesRef.current.set(
        transaction.key,
        recordSnapshot(history, after),
      );
      lastObservedRef.current = { key: transaction.key, snapshot: after };
      setHistoryRevision((revision) => revision + 1);
    }, 0);
  }

  function snapshotFromSavedSettings(settings: SavedMapSettings): HistorySnapshot {
    return {
      printedWidthIn: settings.printedWidthIn,
      printedHeightIn: settings.printedHeightIn,
      maintainAspectRatio: settings.maintainAspectRatio,
      gridMode: settings.gridMode,
      gridPerspectiveAngle: settings.gridPerspectiveAngle,
      gridRotation: settings.gridRotation,
      gridColor: settings.gridColor,
      gridSizeIn: settings.gridSizeIn,
      gridPhaseX: settings.gridPhaseX,
      gridPhaseY: settings.gridPhaseY,
      gridLineThickness: settings.gridLineThickness,
      sliceSize: settings.sliceSize === "8x10" ? "8x10.5" : settings.sliceSize,
      sliceOrientation: settings.sliceOrientation,
      imageAdjustments: normalizeImageAdjustments(settings.imageAdjustments),
      imageRotation: settings.imageRotation ?? "0",
      imageZoom: settings.imageZoom,
      imageOffsetX: settings.imageOffsetX,
      imageOffsetY: settings.imageOffsetY,
    };
  }

  useEffect(() => {
    if (!imageBlob || projectTransitionRef.current) return;

    const key = activeHistoryKey;
    if (applyingHistoryRef.current) {
      applyingHistoryRef.current = false;
      lastObservedRef.current = { key, snapshot: historySnapshot };
      return;
    }

    if (historyTransactionRef.current?.key === key) {
      lastObservedRef.current = { key, snapshot: historySnapshot };
      return;
    }

    const previousObservation = lastObservedRef.current;
    if (previousObservation?.key !== key) {
      if (!historiesRef.current.has(key)) {
        historiesRef.current.set(key, createSessionHistory(historySnapshot));
      }
      lastObservedRef.current = { key, snapshot: historySnapshot };
      setHistoryRevision((revision) => revision + 1);
      return;
    }

    lastObservedRef.current = { key, snapshot: historySnapshot };
    const history = historiesRef.current.get(key);
    if (!history || snapshotsMatch(history.current, historySnapshot)) return;

    cancelPendingHistoryCommit();
    historyTimerRef.current = setTimeout(() => {
      if (projectTransitionRef.current || activeHistoryKey !== key) return;
      const currentHistory = historiesRef.current.get(key);
      if (!currentHistory || snapshotsMatch(currentHistory.current, historySnapshot)) return;
      historiesRef.current.set(
        key,
        recordSnapshot(currentHistory, historySnapshot),
      );
      historyTimerRef.current = null;
      setHistoryRevision((revision) => revision + 1);
    }, HISTORY_COMMIT_DELAY_MS);

    return cancelPendingHistoryCommit;
  }, [activeHistoryKey, historySnapshot, imageBlob]);

  function undo() {
    cancelPendingHistoryCommit();
    const history = historiesRef.current.get(activeHistoryKey);
    if (!history || !canUndoHistory(history)) return;
    const updated = undoHistory(history);
    historiesRef.current.set(activeHistoryKey, updated);
    applyingHistoryRef.current = true;
    lastObservedRef.current = { key: activeHistoryKey, snapshot: updated.current };
    applyHistorySnapshot(updated.current);
    setHistoryRevision((revision) => revision + 1);
  }

  function redo() {
    cancelPendingHistoryCommit();
    const history = historiesRef.current.get(activeHistoryKey);
    if (!history || !canRedoHistory(history)) return;
    const updated = redoHistory(history);
    historiesRef.current.set(activeHistoryKey, updated);
    applyingHistoryRef.current = true;
    lastObservedRef.current = { key: activeHistoryKey, snapshot: updated.current };
    applyHistorySnapshot(updated.current);
    setHistoryRevision((revision) => revision + 1);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    cancelPendingHistoryCommit();
    setActiveDriveProjectId(null);
    setActiveDriveProjectUuid(null);
    projectTransitionRef.current = true;
    try {
      const prepared = await prepareMobileImage(file);
      const url = URL.createObjectURL(prepared.blob);

      setSourcePixelWidth(prepared.width);
      setSourcePixelHeight(prepared.height);

      const aspect = prepared.width / prepared.height;
      const nextProjectName =
        file.name.replace(/\.[^.]+$/, "") || "WMS Saved Map";
      const nextPrintedWidthIn = DEFAULT_WIDTH_IN;
      const nextPrintedHeightIn = DEFAULT_HEIGHT_IN;

      setImageAspectRatio(aspect);
      setImageUrl(url);
      setImageBlob(prepared.blob);
      setImageFileName(file.name || "map-image");
      setProjectName(nextProjectName);
      setPrintedWidthIn(nextPrintedWidthIn);
      setPrintedHeightIn(nextPrintedHeightIn);
      setMaintainAspectRatio(false);
      setGridMode("line");
      setGridRotation(0);
      setGridPerspectiveAngle(0);
      setGridColor("black");
      setGridSizeInState(1);
      setGridPhaseX(0);
      setGridPhaseY(0);
      setGridLineThickness(1);
      setSliceSize("8x10.5");
      setSliceOrientation("portrait");
      setImageAdjustments(DEFAULT_IMAGE_ADJUSTMENTS);
      setImageRotationState("0");
      setImageZoomState(IMAGE_ADJUSTMENT_CONFIG.zoom.neutral);
      setImageOffsetX(0);
      setImageOffsetY(0);

      const newSettings: SavedMapSettings = {
        printedWidthIn: nextPrintedWidthIn,
        printedHeightIn: nextPrintedHeightIn,
        maintainAspectRatio: false,
        gridMode: "line",
        gridPerspectiveAngle: 0,
        gridRotation: 0,
        gridColor: "black",
        gridSizeIn: 1,
        gridPhaseX: 0,
        gridPhaseY: 0,
        gridLineThickness: 1,
        sliceSize: "8x10.5",
        sliceOrientation: "portrait",
        pageSetup: buildSavedPageSetup("8x10.5", "portrait"),
        imageAdjustments: DEFAULT_IMAGE_ADJUSTMENTS,
        imageRotation: "0",
        imageZoom: IMAGE_ADJUSTMENT_CONFIG.zoom.neutral,
        imageOffsetX: 0,
        imageOffsetY: 0,
        exportDpi: EXPORT_DPI,
      };
      const newSnapshot = snapshotFromSavedSettings(newSettings);
      let newHistory = recordHistoryEvent(
        createSessionHistory(newSnapshot),
        `NEW PROJECT FROM ${file.name || "map-image"}`,
      );
      newHistory = { ...newHistory, savedPointer: newHistory.pointer };

      const projectBlob = await createProjectFile({
        projectName: nextProjectName,
        mapName: nextProjectName,
        imageBlob: prepared.blob,
        imageFileName: file.name || "map-image",
        sourcePixelWidth: prepared.width,
        sourcePixelHeight: prepared.height,
        settings: newSettings,
        steps: newHistory,
      });
      if (driveConnected && driveCurrentFolderId) {
        const saved = await saveDriveProject({
          blob: projectBlob,
          name: nextProjectName,
          parentId: driveCurrentFolderId,
        });
        historiesRef.current.set(saved.id, newHistory);
        lastObservedRef.current = { key: saved.id, snapshot: newSnapshot };
        setActiveDriveProjectId(saved.id);
        setActiveDriveProjectUuid(saved.projectId ?? null);
        setActiveLocalProjectId(null);
        await refreshDriveFolder(driveCurrentFolderId);
      } else {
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
        historiesRef.current.set(saved.id, newHistory);
        lastObservedRef.current = { key: saved.id, snapshot: newSnapshot };
        setActiveLocalProjectId(saved.id);
        await refreshLocalProjects();
      }
      setHistoryRevision((revision) => revision + 1);
      projectTransitionRef.current = false;
      setExportMessage(
        prepared.rotated
          ? "New project created; landscape image rotated to portrait."
          : "New project created.",
      );
    } catch (error) {
      projectTransitionRef.current = false;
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
        projectName,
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

  async function buildCurrentProjectBlob(
    name = projectName,
    steps = historiesRef.current.get(activeHistoryKey),
  ) {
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
        steps,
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
      cancelPendingHistoryCommit();
      let exportHistory = historiesRef.current.get(activeHistoryKey) ??
        createSessionHistory(historySnapshot);
      if (!snapshotsMatch(exportHistory.current, historySnapshot)) {
        exportHistory = recordSnapshot(exportHistory, historySnapshot);
        historiesRef.current.set(activeHistoryKey, exportHistory);
        setHistoryRevision((revision) => revision + 1);
      }
      const projectBlob = await buildCurrentProjectBlob(projectName, exportHistory);
      downloadProject(projectBlob, projectName);
      setExportMessage("Project exported.");
    } catch (error) {
      console.error(error);
      setExportMessage(error instanceof Error ? error.message : "Project export failed.");
    }
  }

  async function handleSaveProject() {
    setExportMessage(driveConnected ? "Saving project to Google Drive..." : "Saving project locally...");
    try {
      const previousHistoryKey = activeHistoryKey;
      cancelPendingHistoryCommit();
      let savedHistory = historiesRef.current.get(previousHistoryKey) ??
        createSessionHistory(historySnapshot);
      if (!snapshotsMatch(savedHistory.current, historySnapshot)) {
        savedHistory = recordSnapshot(savedHistory, historySnapshot);
      }
      savedHistory = recordHistoryEvent(savedHistory, "SAVE");
      savedHistory = {
        ...savedHistory,
        savedPointer: savedHistory.pointer,
        current: historySnapshot,
      };
      const projectBlob = await buildCurrentProjectBlob(projectName, savedHistory);
      setHistoryRevision((revision) => revision + 1);
      if (driveConnected && driveCurrentFolderId) {
        const driveProject = await saveDriveProject({
          blob: projectBlob,
          name: projectName,
          parentId: driveCurrentFolderId,
          existingFileId: activeDriveProjectId,
          projectId: activeDriveProjectUuid ?? undefined,
        });
        setActiveDriveProjectId(driveProject.id);
        setActiveDriveProjectUuid(driveProject.projectId ?? null);
        setActiveLocalProjectId(null);
        historiesRef.current.set(driveProject.id, savedHistory);
        lastObservedRef.current = { key: driveProject.id, snapshot: historySnapshot };
        await refreshDriveFolder(driveCurrentFolderId);
        setExportMessage("Project saved to Google Drive.");
      } else {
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
        historiesRef.current.set(saved.id, savedHistory);
        lastObservedRef.current = { key: saved.id, snapshot: historySnapshot };
        await refreshLocalProjects();
        setActiveDriveProjectId(null);
        setActiveDriveProjectUuid(null);
        setExportMessage("Project saved locally.");
      }
    } catch (error) {
      console.error(error);
      setExportMessage(error instanceof Error ? error.message : "Project save failed.");
    }
  }

  async function applyOpenedProject(
    blob: Blob,
    storageId?: string,
    storageName?: string,
    source: "local" | "drive" = "local",
  ) {
      const project = await openProjectFile(blob);
      const savedSnapshot = snapshotFromSavedSettings(project.settings);
      const restoredHistory = restoreProjectHistory(project.steps, savedSnapshot);
      if (storageId && !historiesRef.current.has(storageId)) {
        historiesRef.current.set(storageId, restoredHistory);
      }
      const settings = storageId
        ? historiesRef.current.get(storageId)?.current ?? restoredHistory.current
        : restoredHistory.current;
      await loadSavedImage(project.imageBlob, project.imageFileName);
      setProjectName(storageName ?? project.projectName);
      setActiveLocalProjectId(source === "local" ? storageId ?? null : null);
      setActiveDriveProjectId(source === "drive" ? storageId ?? null : null);
      if (source !== "drive") setActiveDriveProjectUuid(null);
      applyHistorySnapshot(settings);
      return project;
  }

  function setGridColumns(columns: number) {
    setPrintedWidthIn(clamp(columns * gridSizeIn, MIN_SIZE_IN, MAX_SIZE_IN));
  }

  function setGridRows(rows: number) {
    setPrintedHeightIn(clamp(rows * gridSizeIn, MIN_SIZE_IN, MAX_SIZE_IN));
  }

  function setGridSizeIn(nextSizeRaw: GridSize) {
    const columns = printedWidthIn / gridSizeIn;
    const rows = printedHeightIn / gridSizeIn;
    const minimumSize = Math.max(0.5, MIN_SIZE_IN / columns, MIN_SIZE_IN / rows);
    const maximumSize = Math.min(1.5, MAX_SIZE_IN / columns, MAX_SIZE_IN / rows);
    const nextSize = clamp(nextSizeRaw, minimumSize, maximumSize) as GridSize;
    setGridSizeInState(nextSize);
    setPrintedWidthIn(columns * nextSize);
    setPrintedHeightIn(rows * nextSize);
  }

  async function handleOpenProject(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setExportMessage("Opening project...");
    cancelPendingHistoryCommit();
    projectTransitionRef.current = true;

    try {
      const opened = await applyOpenedProject(file);
      const thumbnailBlob = await createProjectThumbnail(
        opened.imageBlob,
        normalizeImageAdjustments(opened.settings.imageAdjustments),
        opened.settings.imageRotation ?? "0",
      );
      const importedName = file.name.replace(/\.wmsts$/i, "");
      const importedSnapshot = snapshotFromSavedSettings(opened.settings);
      const importedHistory = restoreProjectHistory(opened.steps, importedSnapshot);
      if (driveConnected && driveCurrentFolderId) {
        const imported = await saveDriveProject({
          blob: file,
          name: importedName,
          parentId: driveCurrentFolderId,
        });
        historiesRef.current.set(imported.id, importedHistory);
        lastObservedRef.current = { key: imported.id, snapshot: importedHistory.current };
        setActiveDriveProjectId(imported.id);
        setActiveDriveProjectUuid(imported.projectId ?? null);
        setActiveLocalProjectId(null);
        setProjectName(imported.name);
        await refreshDriveFolder(driveCurrentFolderId);
      } else {
        const imported = await saveLocalProject(
          file,
          importedName,
          null,
          thumbnailBlob,
        );
        historiesRef.current.set(imported.id, importedHistory);
        lastObservedRef.current = { key: imported.id, snapshot: importedHistory.current };
        setActiveLocalProjectId(imported.id);
        setProjectName(imported.name);
        await refreshLocalProjects();
      }
      projectTransitionRef.current = false;
      setHistoryRevision((revision) => revision + 1);
      setExportMessage(driveConnected ? "Project imported to Google Drive." : "Project imported and added to Recent Projects.");
    } catch (error) {
      projectTransitionRef.current = false;
      console.error(error);
      setExportMessage("Project open failed.");
    }
  }

  async function handleOpenLocalProject(id: string) {
    setExportMessage("Opening local project...");
    cancelPendingHistoryCommit();
    projectTransitionRef.current = true;
    try {
      const stored = await getLocalProject(id);
      if (!stored) throw new Error("The local project no longer exists.");
      await applyOpenedProject(stored.blob, stored.id, stored.name);
      projectTransitionRef.current = false;
      setExportMessage("Local project opened.");
    } catch (error) {
      projectTransitionRef.current = false;
      console.error(error);
      setExportMessage("Local project open failed.");
    }
  }

  async function handleOpenDriveProject(entry: DriveProjectEntry) {
    if (entry.kind !== "project") return;
    setExportMessage("Opening Google Drive project...");
    setDriveLoading(true);
    cancelPendingHistoryCommit();
    projectTransitionRef.current = true;
    try {
      const blob = await downloadDriveProject(entry.id);
      await applyOpenedProject(blob, entry.id, entry.name, "drive");
      setActiveDriveProjectUuid(entry.projectId ?? null);
      projectTransitionRef.current = false;
      setExportMessage("Google Drive project opened.");
    } catch (error) {
      projectTransitionRef.current = false;
      console.error(error);
      setExportMessage(error instanceof Error ? error.message : "Drive project open failed.");
    } finally {
      setDriveLoading(false);
    }
  }

  async function handleRenameDriveEntry(entry: DriveProjectEntry, name: string) {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    await renameDriveEntry(entry.id, trimmedName, entry.kind);
    if (entry.id === activeDriveProjectId) setProjectName(trimmedName);
    await refreshDriveFolder();
  }

  async function handleDeleteDriveEntry(entry: DriveProjectEntry) {
    await trashDriveEntry(entry.id);
    historiesRef.current.delete(entry.id);
    if (entry.id === activeDriveProjectId) setActiveDriveProjectId(null);
    if (entry.id === activeDriveProjectId) setActiveDriveProjectUuid(null);
    await refreshDriveFolder();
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
    historiesRef.current.delete(id);
    if (id === activeLocalProjectId) setActiveLocalProjectId(null);
    await refreshLocalProjects();
  }

  async function handleExportLocalProject(id: string) {
    const stored = await getLocalProject(id);
    if (!stored) return;
    downloadProject(stored.blob, stored.name);
  }

  async function loadProjectHistory(id: string) {
    if (historiesRef.current.has(id)) return;
    const stored = await getLocalProject(id);
    if (!stored) return;
    const project = await openProjectFile(stored.blob);
    const savedSnapshot = snapshotFromSavedSettings(project.settings);
    historiesRef.current.set(
      id,
      restoreProjectHistory(project.steps, savedSnapshot),
    );
    setHistoryRevision((revision) => revision + 1);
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

  const activeHistory = historiesRef.current.get(activeHistoryKey);
  const canUndo = Boolean(imageBlob && canUndoHistory(activeHistory));
  const canRedo = Boolean(imageBlob && canRedoHistory(activeHistory));
  const undoLabel = getUndoLabel(activeHistory);
  const redoLabel = getRedoLabel(activeHistory);
  const getProjectHistory = (projectId: string) => {
    const history = historiesRef.current.get(projectId);
    if (!history) return [];
    return history.commands.map((command, index) => {
      const match = command.label.match(/^(.*?) from (.*?) to (.*)$/i);
      return {
        step: index + 1,
        command: match?.[1] ?? command.label,
        from: match?.[2] ?? "",
        to: match?.[3] ?? "",
        redoable: index >= history.pointer,
        savedBoundary: index + 1 === history.savedPointer,
        undoable: command.undoable !== false,
      };
    });
  };
  void historyRevision;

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
    googleDriveConfigured: isGoogleDriveConfigured(),
    driveConnected,
    driveLoading,
    driveRootId,
    driveCurrentFolderId,
    driveBreadcrumbs,
    driveEntries,
    activeDriveProjectId,

    imageAdjustments,
    imageRotation,

    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    getProjectHistory,
    loadProjectHistory,
    undo,
    redo,
    beginHistoryTransaction,
    endHistoryTransaction,

    setGridMode,
    setGridPerspectiveAngle,
    setGridRotation,
    setGridColor,
    setGridSizeIn,
    setGridColumns,
    setGridRows,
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
    handleConnectGoogleDrive,
    handleDisconnectGoogleDrive,
    handleOpenDriveFolder,
    handleDriveBreadcrumb,
    handleCreateDriveFolder,
    handleOpenDriveProject,
    handleRenameDriveEntry,
    handleDeleteDriveEntry,
    refreshDriveFolder,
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
