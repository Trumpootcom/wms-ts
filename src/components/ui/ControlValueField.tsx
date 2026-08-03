import { useState, type KeyboardEvent } from "react";
import { formatSigFigs, roundToSigFigs } from "../../utils/format.ts";
import type { ControlValueDefinition } from "./controlValueTypes.ts";
import { CONTROL_VALUE_FIELD_STYLE } from "./controlValueFieldStyle.ts";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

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
          ...CONTROL_VALUE_FIELD_STYLE,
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
        {definition.renderValue?.(definition.value) ?? valueLabel}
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
      style={{ ...CONTROL_VALUE_FIELD_STYLE, textAlign: "right" }}
    />
  );
}
