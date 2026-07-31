export type NumericControlValue = {
  kind: "numeric";
  label: string;
  value: number;
  neutral: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

export type DiscreteControlValue = {
  kind: "discrete";
  label: string;
  value: number;
  neutral: number;
  valueLabels: readonly string[];
  onChange: (value: number) => void;
};

export type ControlValueDefinition =
  | NumericControlValue
  | DiscreteControlValue;

