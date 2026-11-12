import {
  WMS_PROJECT_MIME_TYPE,
  getProjectDownloadFileName,
} from "./projectFile.ts";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const DRIVE_API = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";
const FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";
const ROOT_NAME = "VTT Slicer Projects";
const ROOT_STORAGE_KEY = "vtt-slicer-google-drive-root-id";

type GoogleTokenResponse = {
  access_token?: string;
  error?: string;
  error_description?: string;
};

type GoogleTokenClient = {
  requestAccessToken: (options?: { prompt?: string }) => void;
};

type GooglePopupError = {
  type?: "popup_failed_to_open" | "popup_closed" | "unknown";
  message?: string;
};

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (options: {
            client_id: string;
            scope: string;
            callback: (response: GoogleTokenResponse) => void;
            error_callback?: (error: unknown) => void;
          }) => GoogleTokenClient;
        };
      };
    };
  }
}

export type DriveProjectEntry = {
  id: string;
  name: string;
  kind: "folder" | "project";
  modifiedTime: string;
  parentId?: string;
  projectId?: string;
};

type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  parents?: string[];
  appProperties?: Record<string, string>;
  trashed?: boolean;
};

let accessToken: string | null = null;
let googleScriptPromise: Promise<void> | null = null;

export function isGoogleDriveConfigured(): boolean {
  return Boolean(import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID?.trim());
}

function loadGoogleIdentityServices(): Promise<void> {
  if (window.google?.accounts.oauth2) return Promise.resolve();
  if (googleScriptPromise) return googleScriptPromise;

  googleScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    const script = existing ?? document.createElement("script");
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Google authorization."));
    if (!existing) {
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });

  return googleScriptPromise;
}

export async function connectGoogleDrive(): Promise<void> {
  const clientId = import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error("Google Drive is not configured. Set VITE_GOOGLE_DRIVE_CLIENT_ID.");
  }

  await loadGoogleIdentityServices();
  if (!window.google?.accounts.oauth2) {
    throw new Error("Google authorization did not initialize.");
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    let popupClosedTimer: ReturnType<typeof window.setTimeout> | null = null;
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      if (popupClosedTimer !== null) window.clearTimeout(popupClosedTimer);
      action();
    };
    const tokenClient = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          finish(() => reject(new Error(response.error_description || response.error || "Google authorization failed.")));
          return;
        }
        accessToken = response.access_token;
        finish(resolve);
      },
      error_callback: (value) => {
        const error = value as GooglePopupError;
        if (error.type === "popup_closed") {
          popupClosedTimer = window.setTimeout(() => {
            finish(() => reject(new Error("Google sign-in window closed before authorization completed.")));
          }, 750);
          return;
        }
        finish(() => reject(new Error(error.message || "Google sign-in popup failed.")));
      },
    });
    tokenClient.requestAccessToken({ prompt: "" });
  });
}

export function disconnectGoogleDrive(): void {
  accessToken = null;
}

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  if (!accessToken) throw new Error("Connect Google Drive first.");
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...init.headers,
    },
  });
  if (response.status === 401) accessToken = null;
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Drive request failed (${response.status}): ${detail}`);
  }
  return response;
}

async function getFile(id: string): Promise<DriveFile | null> {
  const fields = "id,name,mimeType,modifiedTime,parents,appProperties,trashed";
  const response = await driveFetch(`${DRIVE_API}/${encodeURIComponent(id)}?fields=${encodeURIComponent(fields)}`);
  const file = await response.json() as DriveFile;
  return file.trashed ? null : file;
}

async function createMetadata(metadata: object): Promise<DriveFile> {
  const response = await driveFetch(`${DRIVE_API}?fields=id,name,mimeType,modifiedTime,parents,appProperties`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(metadata),
  });
  return response.json() as Promise<DriveFile>;
}

export async function ensureDriveRoot(): Promise<DriveFile> {
  const savedId = localStorage.getItem(ROOT_STORAGE_KEY);
  if (savedId) {
    try {
      const saved = await getFile(savedId);
      if (saved?.mimeType === FOLDER_MIME_TYPE) return saved;
    } catch {
      localStorage.removeItem(ROOT_STORAGE_KEY);
    }
  }

  const query = "appProperties has { key='vttSlicerRoot' and value='true' } and trashed = false";
  const response = await driveFetch(
    `${DRIVE_API}?q=${encodeURIComponent(query)}&spaces=drive&fields=${encodeURIComponent("files(id,name,mimeType,modifiedTime,parents,appProperties)")}`,
  );
  const result = await response.json() as { files?: DriveFile[] };
  const existing = result.files?.find((file) => file.mimeType === FOLDER_MIME_TYPE);
  const root = existing ?? await createMetadata({
    name: ROOT_NAME,
    mimeType: FOLDER_MIME_TYPE,
    appProperties: { vttSlicerRoot: "true", vttSlicerKind: "folder" },
  });
  localStorage.setItem(ROOT_STORAGE_KEY, root.id);
  return root;
}

export async function listDriveFolder(parentId: string): Promise<DriveProjectEntry[]> {
  const query = `'${parentId.replaceAll("'", "\\'")}' in parents and trashed = false`;
  const fields = "files(id,name,mimeType,modifiedTime,parents,appProperties)";
  const response = await driveFetch(
    `${DRIVE_API}?q=${encodeURIComponent(query)}&spaces=drive&orderBy=${encodeURIComponent("folder,name_natural")}&fields=${encodeURIComponent(fields)}`,
  );
  const result = await response.json() as { files?: DriveFile[] };

  return (result.files ?? [])
    .filter((file) => file.mimeType === FOLDER_MIME_TYPE || file.name.toLowerCase().endsWith(".wmsts"))
    .map((file) => ({
      id: file.id,
      name: file.mimeType === FOLDER_MIME_TYPE ? file.name : file.name.replace(/\.wmsts$/i, ""),
      kind: file.mimeType === FOLDER_MIME_TYPE ? "folder" : "project",
      modifiedTime: file.modifiedTime ?? new Date(0).toISOString(),
      parentId: file.parents?.[0],
      projectId: file.appProperties?.vttSlicerProjectId,
    }));
}

export async function createDriveFolder(parentId: string, name: string): Promise<DriveProjectEntry> {
  const file = await createMetadata({
    name: name.trim(),
    mimeType: FOLDER_MIME_TYPE,
    parents: [parentId],
    appProperties: { vttSlicerKind: "folder" },
  });
  return {
    id: file.id,
    name: file.name,
    kind: "folder",
    modifiedTime: file.modifiedTime ?? new Date().toISOString(),
    parentId,
  };
}

function multipartBody(metadata: object, content: Blob): { body: Blob; contentType: string } {
  const boundary = `vtt-slicer-${crypto.randomUUID()}`;
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify(metadata),
    `\r\n--${boundary}\r\nContent-Type: ${WMS_PROJECT_MIME_TYPE}\r\n\r\n`,
    content,
    `\r\n--${boundary}--`,
  ]);
  return { body, contentType: `multipart/related; boundary=${boundary}` };
}

export async function saveDriveProject(args: {
  blob: Blob;
  name: string;
  parentId: string;
  existingFileId?: string | null;
  projectId?: string;
}): Promise<DriveProjectEntry> {
  const projectId = args.projectId ?? crypto.randomUUID();
  const fileName = getProjectDownloadFileName(args.name);

  if (args.existingFileId) {
    await driveFetch(`${DRIVE_UPLOAD_API}/${encodeURIComponent(args.existingFileId)}?uploadType=media`, {
      method: "PATCH",
      headers: { "Content-Type": WMS_PROJECT_MIME_TYPE },
      body: args.blob,
    });
    const response = await driveFetch(
      `${DRIVE_API}/${encodeURIComponent(args.existingFileId)}?fields=id,name,mimeType,modifiedTime,parents,appProperties`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fileName,
          appProperties: { vttSlicerKind: "project", vttSlicerProjectId: projectId },
        }),
      },
    );
    const file = await response.json() as DriveFile;
    return {
      id: file.id,
      name: args.name,
      kind: "project",
      modifiedTime: file.modifiedTime ?? new Date().toISOString(),
      parentId: file.parents?.[0] ?? args.parentId,
      projectId,
    };
  }

  const multipart = multipartBody({
    name: fileName,
    parents: [args.parentId],
    appProperties: { vttSlicerKind: "project", vttSlicerProjectId: projectId },
  }, args.blob);
  const response = await driveFetch(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,parents,appProperties`,
    {
      method: "POST",
      headers: { "Content-Type": multipart.contentType },
      body: multipart.body,
    },
  );
  const file = await response.json() as DriveFile;
  return {
    id: file.id,
    name: args.name,
    kind: "project",
    modifiedTime: file.modifiedTime ?? new Date().toISOString(),
    parentId: args.parentId,
    projectId,
  };
}

export async function downloadDriveProject(fileId: string): Promise<Blob> {
  const response = await driveFetch(`${DRIVE_API}/${encodeURIComponent(fileId)}?alt=media`);
  return response.blob();
}

export async function renameDriveEntry(fileId: string, name: string, kind: DriveProjectEntry["kind"]): Promise<void> {
  await driveFetch(`${DRIVE_API}/${encodeURIComponent(fileId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: kind === "project" ? getProjectDownloadFileName(name) : name.trim() }),
  });
}

export async function trashDriveEntry(fileId: string): Promise<void> {
  await driveFetch(`${DRIVE_API}/${encodeURIComponent(fileId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trashed: true }),
  });
}
