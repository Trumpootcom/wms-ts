import historyBarLeft from "../assets/backgrounds/trumpoot_histbar_l.png";
import historyBarMiddle from "../assets/backgrounds/trumpoot_histbar_m.png";
import historyBarRight from "../assets/backgrounds/trumpoot_histbar_r.png";

type HistoryBarProps = {
  canUndo: boolean;
  canRedo: boolean;
  canShowHistory: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  onUndo: () => void;
  onRedo: () => void;
  onShowHistory: () => void;
};

const BAR_HEIGHT_PX = 40;
const LEFT_CAP_WIDTH_PX = 56;
const RIGHT_CAP_WIDTH_PX = 84;

function HistoryIconButton({
  label,
  enabled,
  onClick,
  children,
  style,
}: {
  label: string;
  enabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
  style: React.CSSProperties;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={!enabled}
      onClick={onClick}
      style={{
        position: "absolute",
        zIndex: 3,
        width: "34px",
        height: "34px",
        display: "grid",
        placeItems: "center",
        padding: 0,
        border: 0,
        borderRadius: "50%",
        background: "transparent",
        color: enabled ? "hsl(42 28% 12%)" : "hsl(42 18% 25% / 28%)",
        fontSize: "34px",
        fontWeight: 900,
        lineHeight: 1,
        cursor: enabled ? "pointer" : "default",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export default function HistoryBar({
  canUndo,
  canRedo,
  canShowHistory,
  undoLabel,
  redoLabel,
  onUndo,
  onRedo,
  onShowHistory,
}: HistoryBarProps) {
  return (
    <section
      aria-label="Project edit history"
      style={{
        position: "relative",
        height: `${BAR_HEIGHT_PX}px`,
        minWidth: 0,
        overflow: "hidden",
        borderRadius: `${BAR_HEIGHT_PX / 2}px`,
        boxShadow: "0 1px 4px hsl(42 20% 5% / 48%)",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          gridTemplateColumns: `${LEFT_CAP_WIDTH_PX}px minmax(0, 1fr) ${RIGHT_CAP_WIDTH_PX}px`,
          filter: "saturate(0.8)",
        }}
      >
        <img src={historyBarLeft} alt="" style={{ width: "100%", height: "100%" }} />
        <div
          style={{
            backgroundImage: `url(${historyBarMiddle})`,
            backgroundSize: "8px 100%",
            backgroundRepeat: "repeat-x",
          }}
        />
        <img src={historyBarRight} alt="" style={{ width: "100%", height: "100%" }} />
      </div>

      <div
        aria-live="polite"
        style={{
          position: "absolute",
          left: `${LEFT_CAP_WIDTH_PX - 10}px`,
          right: `${RIGHT_CAP_WIDTH_PX - 10}px`,
          top: "2px",
          overflow: "hidden",
          color: canUndo ? "hsl(42 28% 15%)" : "transparent",
          fontSize: "15px",
          fontWeight: 700,
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {canUndo ? `UNDO: ${undoLabel ?? "Edit"}` : ""}
      </div>
      <div
        aria-live="polite"
        style={{
          position: "absolute",
          left: `${LEFT_CAP_WIDTH_PX - 10}px`,
          right: `${RIGHT_CAP_WIDTH_PX - 10}px`,
          bottom: "2px",
          overflow: "hidden",
          color: canRedo ? "hsl(42 15% 94%)" : "transparent",
          fontSize: "15px",
          fontWeight: 700,
          textAlign: "right",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {canRedo ? `REDO: ${redoLabel ?? "Edit"}` : ""}
      </div>

      <HistoryIconButton
        label={undoLabel ? `Undo ${undoLabel}` : "Undo"}
        enabled={canUndo}
        onClick={onUndo}
        style={{ left: "3px", top: "3px" }}
      >
        <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#1f1f1f">
          <path d="M0 0h24v24H0z" fill="none" />
          <path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 
          3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z" />
        </svg>
      </HistoryIconButton>
      <HistoryIconButton
        label={redoLabel ? `Redo ${redoLabel}` : "Redo"}
        enabled={canRedo}
        onClick={onRedo}
        style={{ right: "30px", top: "3px" }}
      >
        <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#1f1f1f">
          <path d="M0 0h24v24H0z" fill="none" />
          <path d="M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 
          4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z" />
        </svg>
      </HistoryIconButton>

      <HistoryIconButton
        label="Show project history"
        enabled={canShowHistory}
        onClick={onShowHistory}
        style={{ right: "3px", top: "3px", fontSize: "30px" }}
      >
        
        <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#1f1f1f"><path d="M4 5h2v2H4V5zm4 0h12v2H8V5zM4 11h2v2H4v-2zm4 0h12v2H8v-2zM4 17h2v2H4v-2zm4 0h12v2H8v-2z"/></svg>

      </HistoryIconButton>
    </section>
  );
}
