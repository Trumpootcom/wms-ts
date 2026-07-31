import ControlRowShell from "./ControlRowShell.tsx";
import ControlValueField from "./ControlValueField.tsx";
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
}: CommonRowProps & {
  first: ControlValueDefinition;
  second: ControlValueDefinition;
}) {
  const atDefault = first.value === first.neutral && second.value === second.neutral;
  return (
    <ControlRowShell
      label={label}
      selected={selected}
      disabled={disabled}
      atDefault={atDefault}
      onSelect={onSelect}
      onReset={() => {
        first.onChange(first.neutral);
        second.onChange(second.neutral);
      }}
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

export type { ControlValueDefinition } from "./controlValueTypes.ts";
