import { getHelpUrl, type HelpTopic } from "../help/topics.ts";
import { theme } from "../theme.ts";

export default function HelpPane({ topic, onClose }: { topic: HelpTopic; onClose: () => void }) {
  return (
    <section
      aria-label="Help pane"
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
      <header
        style={{
          display: "flex",
          alignItems: "center",
          minWidth: 0,
          paddingLeft: "12px",
          borderBottom: `1px solid ${theme.panel.headerBorder}`,
          background: theme.panel.headerBackground,
          color: theme.panel.text,
          fontSize: "14.3px",
          fontWeight: 900,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          HELP
        </span>
        <button
          type="button"
          aria-label="Close help"
          title="Close help"
          onClick={onClose}
          style={{
            alignSelf: "stretch",
            width: "38px",
            marginLeft: "auto",
            padding: 0,
            border: 0,
            borderLeft: `1px solid ${theme.panel.headerBorder}`,
            background: "transparent",
            color: "inherit",
            fontSize: "17px",
            fontWeight: 900,
            cursor: "pointer",
          }}
        >
          X
        </button>
      </header>
      <iframe
        key={topic}
        src={getHelpUrl(topic)}
        title={`${topic.replaceAll("-", " ")} help`}
        style={{ width: "100%", height: "100%", minHeight: 0, display: "block", border: 0 }}
      />
    </section>
  );
}
