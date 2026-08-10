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
  const paneHeightPx = PROJECT_LIST_HEIGHT_PX + (showActions ? 36 : 0);
  const rows = [showActions ? "auto" : null, "minmax(0, 1fr)"]
    .filter(Boolean)
    .join(" ");

  return (
    <div style={{ height: `${paneHeightPx}px`, minHeight: `${paneHeightPx}px` }}>
    <PanelSection title="Projects" titlePlacement="rail" bodyPadding={CONTROL_PANE_BODY_PADDING} fillHeight titleAction={onHelp ? <SectionHelpButton section="Projects" active={helpActive} onClick={onHelp} /> : null}>
      <div style={{ height: "100%", minHeight: 0, display: "grid", gridTemplateRows: rows, gap: showActions ? "4px" : 0, overflow: "hidden" }}>
      {showActions ? <ProjectActions slicer={slicer} /> : null}

      <div className="hidden-scrollbar" style={{ height: `${PROJECT_LIST_HEIGHT_PX}px`, minHeight: 0, minWidth: 0, overflowY: "auto", overflowX: "hidden", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gridAutoRows: `${PROJECT_ROW_HEIGHT_PX}px`, alignContent: "start", gap: 0, paddingRight: 0, overscrollBehavior: "contain" }}>
        {slicer.localProjects.length === 0 ? (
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
