export const CONTROL_DISPLAY_CONFIG = {
  significantFigures: 3,
  controlRowGapPx: 0,
  controlRailRightPaddingPx: 0,
  controlPanePaddingTopPx: 0,
  controlPanePaddingRightPx: 0,
  controlPanePaddingBottomPx: 0,
  controlPanePaddingLeftPx: 0,
} as const;

export const CONTROL_PANE_BODY_PADDING =
  `${CONTROL_DISPLAY_CONFIG.controlPanePaddingTopPx}px ` +
  `${CONTROL_DISPLAY_CONFIG.controlPanePaddingRightPx}px ` +
  `${CONTROL_DISPLAY_CONFIG.controlPanePaddingBottomPx}px ` +
  `${CONTROL_DISPLAY_CONFIG.controlPanePaddingLeftPx}px`;
