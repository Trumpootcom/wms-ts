import { useState, type KeyboardEvent } from "react";
import { theme } from "../../theme.ts";
import { formatSigFigs, roundToSigFigs } from "../../utils/format.ts";
import type { ControlValueDefinition } from "./controlValueTypes.ts";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

const fieldStyle = {
  width: "100%",
  minWidth: 0,
  height: "26px",
  padding: "2px 5px",
  border: `1px solid ${theme.control.border}`,
  borderRadius: "3px",
  background: theme.control.inputBackground,
  color: theme.control.buttonText,
  boxShadow:
    "inset 0 1px 3px hsl(42 25% 10% / 30%), inset 0 -1px 0 hsl(42 0% 100% / 65%)",
  boxSizing: "border-box",
  fontSize: "12px",
  fontWeight: 700,
  fontVariantNumeric: "tabular-nums",
} as const;

export default function ControlValueField({
  definition,
  disabled,
}: {
  definition: ControlValueDefinition;
  disabled: boolean;
}) {
  const [text, setText] = useState(() => formatSigFigs(definition.value));

  if (definition.kind === "discrete") {
    const valueLabel = definition.valueLabels[Math.round(definition.value)] ??
      String(definition.value);
    return (
      <span
        title={`${definition.label}: ${valueLabel}`}
        style={{
          ...fieldStyle,
          display: "grid",
          placeItems: "center",
          overflow: "hidden",
          fontSize: "10px",
          textTransform: "uppercase",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          opacity: disabled ? 0.6 : 1,
        }}
      >
        {valueLabel}
      </span>
    );
  }

  function commit() {
    if (definition.kind !== "numeric") return;
    const parsed = Number(text);
    if (!Number.isFinite(parsed)) {
      setText(formatSigFigs(definition.value));
      return;
    }
    const snapped =
      definition.min +
      Math.round((parsed - definition.min) / definition.step) * definition.step;
    const next = clamp(
      roundToSigFigs(snapped),
      definition.min,
      definition.max,
    );
    definition.onChange(next);
    setText(formatSigFigs(next));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      setText(formatSigFigs(definition.value));
      event.currentTarget.blur();
    }
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={definition.label}
      value={text}
      disabled={disabled}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={handleKeyDown}
      style={{ ...fieldStyle, textAlign: "right" }}
    />
  );
}
