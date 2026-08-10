import { theme } from "../../theme.ts";

export default function SectionHelpButton({
  section,
  active,
  onClick,
}: {
  section: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${active ? "Close" : "Open"} ${section} help`}
      onClick={onClick}
      style={{
        width: "22px",
        height: "22px",
        display: "grid",
        placeItems: "center",
        padding: 0,
        border: `1px solid ${active ? theme.control.selectedBorder : theme.control.buttonBorder}`,
        borderRadius: "50%",
        background: active
          ? theme.control.selectedBackground
          : `linear-gradient(${theme.control.buttonPrimaryTop}, ${theme.control.buttonPrimaryBottom})`,
        color: theme.control.buttonText,
        boxShadow: theme.control.buttonInsetHighlight,
        fontSize: "14px",
        fontWeight: 800,
        lineHeight: 1,
        cursor: "pointer",
      }}
    >
      ?
    </button>
  );
}
