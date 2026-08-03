import type { ReactNode } from "react";
import { theme } from "../../theme.ts";

type ControlRowShellProps = {
  label: string;
  selected: boolean;
  disabled: boolean;
  atDefault: boolean;
  onSelect: () => void;
  onReset: () => void;
  children: ReactNode;
  contentColumns?: string;
};

export default function ControlRowShell({
  label,
  selected,
  disabled,
  atDefault,
  onSelect,
  onReset,
  children,
  contentColumns = "repeat(2, 57px)",
}: ControlRowShellProps) {
  return (
    <div
      style={{
        width: "100%",
        minWidth: 0,
        display: "grid",
        gridTemplateColumns: "minmax(118px, 1fr) 114px 34px",
        alignItems: "center",
        height: "34px",
        overflow: "hidden",
        border: `1px solid ${selected ? theme.control.selectedBorder : theme.control.buttonBorder}`,
        borderRadius: "0 5px 5px 0",
        background: selected
          ? theme.control.selectedBackground
          : theme.control.resetBackground,
        boxShadow: "none",
        boxSizing: "border-box",
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <button
        type="button"
        disabled={disabled}
        aria-pressed={selected}
        title={`Assign ${label} to the X/Y touch pad`}
        onClick={onSelect}
        style={{
          width: "100%",
          height: "100%",
          minWidth: 0,
          padding: "4px 4px",
          overflow: "hidden",
          border: 0,
          borderRadius: 0,
          background: "transparent",
          transform: "scaleX(0.97) scaleY(1.3)",
          transformOrigin: "left center",
          color: theme.control.buttonText,
          boxShadow: "none",
          fontSize: "14px",
          fontWeight: 700,
          textAlign: "left",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          cursor: disabled ? "not-allowed" : "pointer",
        }}
      >
        {label}
      </button>

      <div
        style={{
          width: "100%",
          height: "100%",
          minWidth: 0,
          display: "grid",
          gridTemplateColumns: contentColumns,
          alignItems: "center",
        }}
      >
        {children}
      </div>

      <button
        type="button"
        disabled={disabled}
        aria-label={`Reset ${label}`}
        title={atDefault ? `${label} is already at default` : `Reset ${label}`}
        onClick={onReset}
        style={{
          width: "100%",
          height: "100%",
          display: "grid",
          placeItems: "center",
          padding: 0,
          border: 0,
          borderLeft: `1px solid ${theme.control.border}`,
          borderRadius: 0,
          background: atDefault
            ? theme.control.resetBackground
            : `linear-gradient(to bottom, ${theme.control.buttonPrimaryTop}, ${theme.control.buttonPrimaryBottom})`,
          color: atDefault
            ? theme.control.disabledText
            : theme.control.buttonText,
          boxShadow: atDefault ? "none" : theme.control.buttonInsetHighlight,
          cursor: disabled ? "not-allowed" : "pointer",
        }}
      >
        <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
          <path d="M5.2 8.2A8 8 0 1 1 4 14M5.2 8.2V3.8M5.2 8.2h4.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
