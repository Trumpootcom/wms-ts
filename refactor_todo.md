# Bottom Control Deck Refactor

## Goal

Replace the three informational panes below the preview with a reusable control
deck:

1. **Main Menu** — a vertically scrollable stack of Project, Image, Grid, and
   PDF category buttons.
2. **Submenu** — a vertically scrollable list of controls for the selected
   category.
3. **X/Y Touch Pad** — a laptop-style two-dimensional input surface configured
   by the selected control.

The existing left control bar stays available during the rollout. After the
bottom deck reaches feature parity, the left bar can be removed and the preview
and three bottom panes can expand to the full application width.

## Architecture

### Navigation state

Keep menu navigation state separate from saved slicer/project state:

- `activeCategory`: `project | image | grid | pdf`
- `activeControl`: the selected control ID, or `null`

### Declarative control registry

Describe categories and controls as data rather than spreading menu decisions
through multiple components. A control definition should be able to provide:

- ID, label, category, and availability.
- Submenu content or action.
- Optional X and Y axis definitions.
- Minimum, maximum, step, neutral value, and axis direction.
- Value getters and change/commit callbacks.
- Contextual content when a control does not use the touch pad.

### Vector control reuse

The earlier vector-control implementation is available at commit `a8d83cd`.
Reuse its value mappings selectively; do not cherry-pick the complete floating
menu refactor. Extract the mappings into pure functions and connect them to a
standalone touch-pad component.

Initial vector mappings include:

- Curves: input/output.
- Image tone: exposure/contrast.
- Light balance: shadows/highlights.
- Color balance: saturation/vibrance.
- Levels: black/white.
- Grid color: hue/lightness.
- Grid scale, rotation, and ISO angle.
- Gamma and perspective.

Zoom & Pan is a hybrid control: Zoom remains a submenu slider while Pan X and
Pan Y use the touch pad.

## Rollout

- [x] **Step 1 — Add the bottom control deck shell**
  - Replace `PreviewInfoRow` in the desktop layout.
  - Add three equal-width panes titled Main Menu, Submenu, and X/Y Touch Pad.
  - Make every pane independently scrollable.
  - Keep the existing left control bar and application behavior unchanged.

- [x] **Step 2 — Add the declarative menu registry**
  - Define the four categories and initial submenu entries.
  - Centralize labels, ordering, disabled states, and control metadata.

- [x] **Step 3 — Add category and submenu navigation**
  - Add `activeCategory` and `activeControl`.
  - Render category buttons in Main Menu.
  - Render matching control buttons in Submenu.
  - Provide selected, disabled, hover, focus, and empty states.

- [x] **Step 4 — Extract a reusable X/Y touch pad**
  - Support pointer capture, touch, mouse, and keyboard.
  - Map normalized coordinates through axis definitions.
  - Add stepping, clamping, inversion, crosshairs, and displayed values.
  - Support quick-tap reset and explicit commit callbacks.

- [x] **Step 5 — Connect Zoom & Pan**
  - Put Zoom in the submenu.
  - Map Pan X and Pan Y to the touch pad.
  - Verify mouse, touch, saved projects, and PDF output.

- [x] **Step 6 — Connect Color Balance**
  - Map Saturation and Vibrance to the touch pad.
  - Use this as the reference implementation for paired image controls.

- [x] **Step 7 — Connect remaining image controls**
  - Curves, tone, light balance, levels, gamma, and perspective.
  - Give one-axis controls a deliberate pad presentation.

- [x] **Step 8 — Connect grid controls**
  - Position, color, scale, rotation, thickness, ISO angle, and grid type.

- [ ] **Step 9 — Move Project and PDF controls**
  - Move project actions, page setup, and PDF export into the registry.
  - Show contextual status in the third pane for non-vector actions.

- [ ] **Step 10 — Retire the left control bar**
  - Confirm feature parity and project-file compatibility.
  - Remove `ControlPanel`.
  - Expand the preview and bottom deck to the full application width.

## Acceptance rules

- Each rollout step must leave the application usable.
- Desktop behavior remains primary during the transitional layout.
- Touch targets must be suitable for phones and tablets.
- Menu state must not be serialized into project files.
- Existing project files must continue to open.
- Image preview and PDF export must produce identical output unless a control
  value is intentionally changed.
- Build and lint must pass after every step.

## Mothballed control concepts

### Single-variable polar pad

Retain this concept for possible later experimentation:

- One-dimensional values mapped to radial distance.
- Polar origin in the lower-left corner.
- Six dotted concentric guides and six quadrant spokes.
- Both label rails display the same variable.
- Marker travels through two dimensions while radial distance determines the
  value.

The active single-variable design uses the standard Cartesian pad instead:
horizontal movement is visual only, while vertical movement maps minimum at the
bottom to maximum at the top.
