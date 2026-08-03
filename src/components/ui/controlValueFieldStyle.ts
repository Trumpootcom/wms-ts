import { theme } from "../../theme.ts";

export const CONTROL_VALUE_FIELD_STYLE = {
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
