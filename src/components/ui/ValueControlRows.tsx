import ControlRowShell from "./ControlRowShell.tsx";
import ControlValueField from "./ControlValueField.tsx";
import { CONTROL_VALUE_FIELD_STYLE } from "./controlValueFieldStyle.ts";
import type { ControlValueDefinition } from "./controlValueTypes.ts";

type CommonRowProps = {
  label: string;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
};

function ValueSlot({
  definition,
  disabled,
}: {
  definition: ControlValueDefinition;
  disabled: boolean;
}) {
  return (
    <div style={{ height: "100%", display: "grid", placeItems: "center", padding: "0 5px 0 0px", boxSizing: "border-box" }}>
      <ControlValueField
        key={`${definition.kind}-${definition.value}`}
        definition={definition}
        disabled={disabled}
      />
    </div>
  );
}

export function DualValueControlRow({
  label,
  selected,
  disabled,
  onSelect,
  first,
  second,
  onReset,
}: CommonRowProps & {
  first: ControlValueDefinition;
  second: ControlValueDefinition;
  onReset?: () => void;
}) {
  const atDefault = first.value === first.neutral && second.value === second.neutral;
  return (
    <ControlRowShell
      label={label}
      selected={selected}
      disabled={disabled}
      atDefault={atDefault}
      onSelect={onSelect}
      onReset={onReset ?? (() => {
          first.onChange(first.neutral);
          second.onChange(second.neutral);
        })}
    >
      <ValueSlot definition={first} disabled={disabled} />
      <ValueSlot definition={second} disabled={disabled} />
    </ControlRowShell>
  );
}

export function SingleValueControlRow({
  label,
  selected,
  disabled,
  onSelect,
  value,
}: CommonRowProps & { value: ControlValueDefinition }) {
  return (
    <ControlRowShell
      label={label}
      selected={selected}
      disabled={disabled}
      atDefault={value.value === value.neutral}
      onSelect={onSelect}
      onReset={() => value.onChange(value.neutral)}
    >
      <span aria-hidden="true" />
      <ValueSlot definition={value} disabled={disabled} />
    </ControlRowShell>
  );
}

export function CycleValueControlRow<T extends string>({
  label,
  disabled = false,
  value,
  defaultValue,
  options,
  onChange,
}: {
  label: string;
  disabled?: boolean;
  value: T;
  defaultValue: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const currentIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const currentLabel = options[currentIndex]?.label ?? value;
  const cycleValue = () => {
    if (disabled || options.length === 0) return;
    onChange(options[(currentIndex + 1) % options.length].value);
  };

  return (
    <ControlRowShell
      label={label}
      selected={false}
      disabled={disabled}
      atDefault={value === defaultValue}
      onSelect={cycleValue}
      onReset={() => onChange(defaultValue)}
      contentColumns="114px"
    >
      <div
        style={{
          height: "100%",
          display: "grid",
          placeItems: "center",
          padding: "0 5px 0 0",
          boxSizing: "border-box",
        }}
      >
        <button
          type="button"
          disabled={disabled}
          aria-label={`${label}: ${currentLabel}. Click for next value.`}
          onClick={cycleValue}
          style={{
            ...CONTROL_VALUE_FIELD_STYLE,
            display: "grid",
            placeItems: "center",
            cursor: disabled ? "not-allowed" : "pointer",
            textTransform: "uppercase",
          }}
        >
          {currentLabel}
        </button>
      </div>
    </ControlRowShell>
  );
}

export type { ControlValueDefinition } from "./controlValueTypes.ts";
