import { theme } from "../theme.ts";

export type ProjectHistoryRow = {
  step: number;
  command: string;
  from: string;
  to: string;
  redoable: boolean;
  savedBoundary: boolean;
  undoable: boolean;
};

export default function ProjectHistoryPane({
  projectName,
  rows,
  onClose,
}: {
  projectName: string;
  rows: ProjectHistoryRow[];
  onClose: () => void;
}) {
  return (
    <section
      aria-label="Project history pane"
      style={{
        minHeight: 0,
        minWidth: 0,
        margin: "8px 8px 8px 0",
        overflow: "hidden",
        border: `1px solid ${theme.panel.border}`,
        borderRadius: "8px",
        background: theme.panel.background,
        boxShadow: theme.panel.horizontalInsetShadow,
        display: "grid",
        gridTemplateRows: "34px minmax(0, 1fr)",
      }}
    >
      <header style={{ display: "flex", alignItems: "center", paddingLeft: "12px", borderBottom: `1px solid ${theme.panel.headerBorder}`, background: theme.panel.headerBackground, color: theme.panel.text, fontSize: "14.3px", fontWeight: 900, letterSpacing: "0.08em" }}>
        HISTORY
        <button type="button" aria-label="Close history" title="Close history" onClick={onClose} style={{ alignSelf: "stretch", width: "38px", marginLeft: "auto", padding: 0, border: 0, borderLeft: `1px solid ${theme.panel.headerBorder}`, background: "transparent", color: "inherit", fontSize: "17px", fontWeight: 900, cursor: "pointer" }}>X</button>
      </header>
      <div className="hidden-scrollbar" style={{ minHeight: 0, overflow: "auto", padding: "24px", boxSizing: "border-box" }}>
        <h2 style={{ margin: "0 0 16px", color: "hsl(42 45% 32%)", fontSize: "24px" }}>{projectName}</h2>
        {rows.length === 0 ? (
          <p style={{ color: theme.panel.mutedText }}>No history has been recorded for this project in the current session.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead><tr>{["STEP", "COMMAND", "FROM", "TO"].map((heading) => <th key={heading} style={{ position: "sticky", top: 0, padding: "8px 10px", border: `1px solid ${theme.panel.headerBorder}`, background: theme.panel.headerBackground, color: theme.panel.text, textAlign: heading === "STEP" ? "center" : "left", letterSpacing: "0.05em" }}>{heading}</th>)}</tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.step} title={row.redoable ? "Redoable command" : row.savedBoundary ? "Most recent saved checkpoint" : row.undoable ? "Undoable command" : "Recorded command"} style={{ opacity: row.redoable ? 0.48 : 1, borderBottom: row.savedBoundary ? `3px solid ${theme.control.selectedBorder}` : undefined }}>
                <td style={{ width: "64px", padding: "8px 10px", border: `1px solid ${theme.panel.border}`, textAlign: "center", fontWeight: 800 }}>{row.step}</td>
                <td style={{ padding: "8px 10px", border: `1px solid ${theme.panel.border}`, fontWeight: 700 }}>{row.command}</td>
                <td style={{ padding: "8px 10px", border: `1px solid ${theme.panel.border}` }}>{row.from}</td>
                <td style={{ padding: "8px 10px", border: `1px solid ${theme.panel.border}` }}>{row.to}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </section>
  );
}
