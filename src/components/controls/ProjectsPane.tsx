import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { theme } from "../../theme.ts";
import { CONTROL_PANE_BODY_PADDING } from "../../config/controlDisplay.ts";
import PanelSection from "../ui/PanelSection.tsx";
import type { SlicerControlsProps } from "./controlTypes.ts";
import ProjectThumbnail from "./ProjectThumbnail.tsx";
import SectionHelpButton from "../ui/SectionHelpButton.tsx";

const buttonStyle = {
  border: `1px solid ${theme.control.buttonBorder}`,
  borderRadius: "6px",
  padding: "4px 6px",
  color: theme.control.buttonText,
  fontWeight: 700,
  boxShadow: theme.control.buttonInsetHighlight,
} as const;

const PROJECT_ROW_HEIGHT_PX = 46;
const VISIBLE_PROJECT_ROWS = 5;
const PROJECT_LIST_HEIGHT_PX = PROJECT_ROW_HEIGHT_PX * VISIBLE_PROJECT_ROWS;

function formatSavedAt(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function ProjectMenu({ name, children }: { name: string; children: (close: () => void) => ReactNode }) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });

  function close() {
    setIsOpen(false);
  }

  function toggle() {
    if (isOpen) {
      close();
      return;
    }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuHeight = 174;
    const top = rect.bottom + menuHeight <= window.innerHeight - 8
      ? rect.bottom + 4
      : Math.max(8, rect.top - menuHeight - 4);
    setPosition({ left: Math.max(8, rect.right - 120), top });
    setIsOpen(true);
  }

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) close();
    };
    const handleScroll = () => close();
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Actions for ${name}`}
        aria-expanded={isOpen}
        title="Project actions"
        onClick={toggle}
        style={{ width: "30px", height: "100%", minHeight: "44px", display: "grid", placeItems: "center", padding: 0, border: 0, borderLeft: `1px solid ${theme.control.border}`, borderRadius: 0, background: theme.control.lightBackground, fontSize: "20px", fontWeight: 800, lineHeight: 1, cursor: "pointer" }}
      >
        ⋮
      </button>
      {isOpen ? createPortal(
        <div
          ref={menuRef}
          style={{ position: "fixed", left: position.left, top: position.top, zIndex: 100, width: "120px", display: "grid", padding: "4px", border: `1px solid ${theme.control.buttonBorder}`, borderRadius: "6px", background: theme.control.lightBackground, boxShadow: "0 5px 14px hsl(42 20% 10% / 28%)", boxSizing: "border-box" }}
        >
          {children(close)}
        </div>,
        document.body,
      ) : null}
    </>
  );
}

export function ProjectActions({ slicer }: SlicerControlsProps) {
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const saveDisabled = !slicer.imageUrl || !slicer.imageBlob;

  return (
    <div style={{ position: "relative", zIndex: 1, display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 0 }}>
        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          style={{
            ...buttonStyle,
            background: `linear-gradient(to bottom, ${theme.control.buttonPrimaryTop}, ${theme.control.buttonPrimaryBottom})`,
            cursor: "pointer",
          }}
        >
          New
        </button>
        <button
          type="button"
          disabled={saveDisabled}
          onClick={slicer.handleSaveProject}
          style={{
            ...buttonStyle,
            background: saveDisabled
              ? `linear-gradient(to bottom, ${theme.control.buttonDisabledTop}, ${theme.control.buttonDisabledBottom})`
              : `linear-gradient(to bottom, ${theme.control.buttonPrimaryTop}, ${theme.control.buttonPrimaryBottom})`,
            cursor: saveDisabled ? "not-allowed" : "pointer",
          }}
        >
          Save
        </button>
        <button
          type="button"
          onClick={() => importInputRef.current?.click()}
          style={{ ...buttonStyle, background: `linear-gradient(to bottom, ${theme.control.buttonPrimaryTop}, ${theme.control.buttonPrimaryBottom})`, cursor: "pointer" }}
        >
          Import
        </button>
        <button
          type="button"
          disabled={!slicer.imageUrl || slicer.isExporting}
          onClick={slicer.handleExportPdf}
          style={{
            ...buttonStyle,
            background: !slicer.imageUrl || slicer.isExporting
              ? `linear-gradient(to bottom, ${theme.control.buttonDisabledTop}, ${theme.control.buttonDisabledBottom})`
              : `linear-gradient(to bottom, ${theme.control.buttonPrimaryTop}, ${theme.control.buttonPrimaryBottom})`,
            cursor: !slicer.imageUrl || slicer.isExporting
              ? "not-allowed"
              : "pointer",
          }}
        >
          PDF
        </button>
        <input ref={imageInputRef} type="file" accept="image/*" onChange={slicer.handleFileUpload} style={{ display: "none" }} />
        <input ref={importInputRef} type="file" accept=".wmsts,application/zip,application/vnd.trumpoot.wmsts+zip" onChange={slicer.handleOpenProject} style={{ display: "none" }} />
    </div>
  );
}

type ProjectsPaneProps = SlicerControlsProps & {
  showActions?: boolean;
  onHelp?: () => void;
  helpActive?: boolean;
  onShowHistory?: (projectId: string) => void;
};

export default function ProjectsPane({ slicer, showActions = true, onHelp, helpActive = false, onShowHistory }: ProjectsPaneProps) {
  const [storageView, setStorageView] = useState<"local" | "drive">("local");
  const paneHeightPx = PROJECT_LIST_HEIGHT_PX + (showActions ? 36 : 0) + 32;
  const rows = [showActions ? "auto" : null, "auto", "minmax(0, 1fr)"]
    .filter(Boolean)
    .join(" ");

  return (
    <div style={{ height: `${paneHeightPx}px`, minHeight: `${paneHeightPx}px` }}>
    <PanelSection title="Projects" titlePlacement="rail" bodyPadding={CONTROL_PANE_BODY_PADDING} fillHeight titleAction={onHelp ? <SectionHelpButton section="Projects" active={helpActive} onClick={onHelp} /> : null}>
      <div style={{ height: "100%", minHeight: 0, display: "grid", gridTemplateRows: rows, gap: showActions ? "4px" : 0, overflow: "hidden" }}>
      {showActions ? <ProjectActions slicer={slicer} /> : null}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px" }}>
        <button type="button" aria-pressed={storageView === "local"} onClick={() => setStorageView("local")} style={{ ...buttonStyle, padding: "4px", background: storageView === "local" ? theme.control.selectedBackground : theme.control.background, cursor: "pointer" }}>Local</button>
        <button type="button" aria-pressed={storageView === "drive"} onClick={() => setStorageView("drive")} style={{ ...buttonStyle, padding: "4px", background: storageView === "drive" ? theme.control.selectedBackground : theme.control.background, cursor: "pointer" }}>Google Drive</button>
      </div>

      <div className="hidden-scrollbar" style={{ height: `${PROJECT_LIST_HEIGHT_PX}px`, minHeight: 0, minWidth: 0, overflowY: "auto", overflowX: "hidden", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gridAutoRows: `${PROJECT_ROW_HEIGHT_PX}px`, alignContent: "start", gap: 0, paddingRight: 0, overscrollBehavior: "contain" }}>
        {storageView === "drive" ? (
          !slicer.googleDriveConfigured ? (
            <div style={{ gridRow: "span 3", padding: "16px 8px", textAlign: "center", color: theme.panel.mutedText, fontSize: "12px" }}>
              Set <code>VITE_GOOGLE_DRIVE_CLIENT_ID</code> to enable Google Drive.
            </div>
          ) : !slicer.driveConnected ? (
            <div style={{ gridRow: "span 3", display: "grid", placeItems: "center", alignContent: "center", gap: "8px", padding: "12px" }}>
              <button type="button" disabled={slicer.driveLoading} onClick={() => void slicer.handleConnectGoogleDrive()} style={{ ...buttonStyle, padding: "8px 12px", background: `linear-gradient(to bottom, ${theme.control.buttonPrimaryTop}, ${theme.control.buttonPrimaryBottom})`, cursor: slicer.driveLoading ? "wait" : "pointer" }}>
                {slicer.driveLoading ? "Connecting…" : "Connect Google Drive"}
              </button>
              {slicer.exportMessage ? (
                <div role="status" style={{ maxWidth: "100%", color: theme.panel.mutedText, fontSize: "11px", lineHeight: 1.3, textAlign: "center", overflowWrap: "anywhere" }}>
                  {slicer.exportMessage}
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <div style={{ height: `${PROJECT_ROW_HEIGHT_PX}px`, display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto", alignItems: "center", gap: "4px", padding: "4px 6px", border: `1px solid ${theme.control.border}`, background: theme.control.background, boxSizing: "border-box" }}>
                <div style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "11px" }}>
                  {slicer.driveBreadcrumbs.map((crumb, index) => (
                    <span key={crumb.id}>
                      {index > 0 ? " / " : ""}
                      <button type="button" onClick={() => void slicer.handleDriveBreadcrumb(index)} style={{ padding: 0, border: 0, background: "transparent", color: "inherit", fontWeight: index === slicer.driveBreadcrumbs.length - 1 ? 800 : 500, cursor: "pointer" }}>{crumb.name}</button>
                    </span>
                  ))}
                </div>
                <button type="button" title="Create folder" onClick={() => { const name = window.prompt("Folder name"); if (name) void slicer.handleCreateDriveFolder(name); }} style={{ ...buttonStyle, padding: "4px 7px", background: theme.control.lightBackground, cursor: "pointer" }}>+ Folder</button>
                <button type="button" title="Disconnect Google Drive" onClick={slicer.handleDisconnectGoogleDrive} style={{ ...buttonStyle, padding: "4px 7px", background: theme.control.lightBackground, cursor: "pointer" }}>×</button>
              </div>
              {slicer.driveLoading && slicer.driveEntries.length === 0 ? (
                <div style={{ padding: "18px 8px", textAlign: "center", color: theme.panel.mutedText, fontSize: "13px" }}>Loading Drive…</div>
              ) : slicer.driveEntries.length === 0 ? (
                <div style={{ padding: "18px 8px", textAlign: "center", color: theme.panel.mutedText, fontSize: "13px" }}>This folder is empty.</div>
              ) : slicer.driveEntries.map((entry) => {
                const isActive = entry.kind === "project" && entry.id === slicer.activeDriveProjectId;
                return (
                  <article key={entry.id} style={{ position: "relative", height: `${PROJECT_ROW_HEIGHT_PX}px`, minHeight: `${PROJECT_ROW_HEIGHT_PX}px`, display: "grid", gridTemplateColumns: "minmax(0, 1fr) 30px", alignItems: "stretch", overflow: "hidden", border: `1px solid ${isActive ? theme.control.selectedBorder : theme.control.border}`, borderRadius: "0 6px 6px 0", background: isActive ? theme.control.selectedBackground : theme.control.background }}>
                    <button type="button" title={`${entry.kind === "folder" ? "Open folder" : "Open project"} ${entry.name}`} onClick={() => void (entry.kind === "folder" ? slicer.handleOpenDriveFolder(entry) : slicer.handleOpenDriveProject(entry))} style={{ minWidth: 0, display: "grid", gridTemplateColumns: "44px minmax(0, 1fr)", alignItems: "center", padding: 0, border: 0, background: "transparent", color: theme.panel.text, textAlign: "left", cursor: "pointer" }}>
                      <span aria-hidden="true" style={{ textAlign: "center", fontSize: "22px" }}>{entry.kind === "folder" ? "📁" : "🗺️"}</span>
                      <span style={{ minWidth: 0, padding: "0 8px 0 0" }}>
                        <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 700, fontSize: "13px" }}>{entry.name}</span>
                        <span style={{ display: "block", marginTop: "3px", color: theme.panel.mutedText, fontSize: "10px" }}>{entry.kind === "folder" ? "Folder" : formatSavedAt(entry.modifiedTime)}</span>
                      </span>
                    </button>
                    <ProjectMenu name={entry.name}>
                      {(close) => <>
                        <button type="button" onClick={() => { close(); void (entry.kind === "folder" ? slicer.handleOpenDriveFolder(entry) : slicer.handleOpenDriveProject(entry)); }} style={{ padding: "6px 8px", border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}>Open</button>
                        <button type="button" onClick={() => { close(); const name = window.prompt(`${entry.kind === "folder" ? "Folder" : "Project"} name`, entry.name); if (name) void slicer.handleRenameDriveEntry(entry, name); }} style={{ padding: "6px 8px", border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}>Rename</button>
                        <button type="button" onClick={() => { close(); if (window.confirm(`Move “${entry.name}” to Google Drive Trash?`)) void slicer.handleDeleteDriveEntry(entry); }} style={{ padding: "6px 8px", border: 0, borderTop: `1px solid ${theme.control.border}`, background: "transparent", color: "hsl(5 70% 35%)", textAlign: "left", cursor: "pointer" }}>Trash</button>
                      </>}
                    </ProjectMenu>
                  </article>
                );
              })}
            </>
          )
        ) : slicer.localProjects.length === 0 ? (
          <div style={{ padding: "18px 8px", textAlign: "center", color: theme.panel.mutedText, fontSize: "13px" }}>
            No locally saved projects yet.
          </div>
        ) : slicer.localProjects.map((project) => {
          const isActive = project.id === slicer.activeLocalProjectId;
          return (
            <article
              key={project.id}
              style={{ position: "relative", height: `${PROJECT_ROW_HEIGHT_PX}px`, minHeight: `${PROJECT_ROW_HEIGHT_PX}px`, display: "grid", gridTemplateColumns: "minmax(0, 1fr) 30px", gap: 0, alignItems: "stretch", padding: 0, overflow: "hidden", boxSizing: "border-box", border: `1px solid ${isActive ? theme.control.selectedBorder : theme.control.border}`, borderRadius: "0 6px 6px 0", background: isActive ? theme.control.selectedBackground : theme.control.background }}
            >
              <button
                type="button"
                title={`Open ${project.name}`}
                onClick={() => void slicer.handleOpenLocalProject(project.id)}
                style={{ minWidth: 0, display: "grid", gridTemplateColumns: "64px minmax(0, 1fr)", gap: 0, alignItems: "center", padding: 0, border: 0, background: "transparent", color: theme.panel.text, textAlign: "left", cursor: "pointer" }}
              >
                <ProjectThumbnail blob={project.thumbnailBlob} name={project.name} />
                <span style={{ minWidth: 0, padding: "0 8px" }}>
                  <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 700, fontSize: "13px" }}>{project.name}</span>
                  <span style={{ display: "block", marginTop: "3px", color: theme.panel.mutedText, fontSize: "10px" }}>{formatSavedAt(project.updatedAt)}</span>
                </span>
              </button>

              <ProjectMenu name={project.name}>
                {(close) => <>
                  <button type="button" onClick={() => { close(); void slicer.handleOpenLocalProject(project.id); }} style={{ padding: "6px 8px", border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}>Open</button>
                  <button type="button" onClick={() => { close(); const name = window.prompt("Project name", project.name); if (name) void slicer.handleRenameLocalProject(project.id, name); }} style={{ padding: "6px 8px", border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}>Rename</button>
                  <button type="button" onClick={() => { close(); void slicer.handleExportLocalProject(project.id); }} style={{ padding: "6px 8px", border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}>Export</button>
                  <button type="button" onClick={() => { close(); onShowHistory?.(project.id); }} style={{ padding: "6px 8px", border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}>Show History</button>
                  <button type="button" onClick={() => { close(); if (window.confirm(`Delete “${project.name}” from this browser?`)) void slicer.handleDeleteLocalProject(project.id); }} style={{ padding: "6px 8px", border: 0, borderTop: `1px solid ${theme.control.border}`, background: "transparent", color: "hsl(5 70% 35%)", textAlign: "left", cursor: "pointer" }}>Delete</button>
                </>}
              </ProjectMenu>
            </article>
          );
        })}
      </div>
      </div>
    </PanelSection>
    </div>
  );
}
