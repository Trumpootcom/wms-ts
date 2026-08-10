# WMS Tool Suite — User Guide Example

This short sample demonstrates the proposed style for the full user guide. The finished guide would use the same structure for every control group: a clear purpose, a screenshot, concise instructions, and a short explanation of related mouse or keyboard interactions.

## Workspace overview

![WMS Tool Suite workspace](./interface-overview.png)

The workspace has three primary areas:

1. **Project and settings panels** appear on the left. Use these panels to create or open projects and adjust the image, grid, and printed output.
2. **The image preview** occupies the large pane on the right. It shows the image, grid, and red PDF page boundaries as they will be exported.
3. **The history bar** appears below the preview. It provides Undo, Redo, and Save controls for the current editing session.

## Preview interaction modes

The floating toolbar at the top of the preview contains three interaction-mode buttons:

- **IMAGE** — Mouse scrolling zooms the image, and click-dragging pans it.
- **GRID** — Mouse scrolling changes the grid size, and click-dragging moves the grid.
- **PAPER** — Mouse scrolling changes the printed dimensions.

The selected button has a highlighted background. The readouts beside the buttons display the current paper dimensions, world dimensions, and grid size.

Keyboard modifiers provide temporary access to another target without changing the selected button:

| Interaction | Result |
|---|---|
| Scroll | Zoom the image |
| Shift + Scroll | Zoom the image faster |
| Click + Drag | Pan the image |
| Alt + Scroll | Resize the grid |
| Alt + Click + Drag | Pan the grid |

Select the **?** button in the WMS Tool Suite title bar to see this reference inside the application.

## Adjusting Black and White levels

The **Black · White** control changes the darkest and brightest points in the image:

- Increase **Black** to deepen shadows and remove faint dark detail.
- Decrease **White** to brighten highlights and reduce the range of light tones.
- Select the reset arrow at the right of the row to restore both values.

Changes made during one continuous drag are recorded as a single history action.

![Black and White adjustment recorded in history](./history-example.png)

After changing the values from Black `0.00`, White `255` to Black `16.0`, White `181`, the history bar reports:

> **UNDO: Adjust Image — Black · White from (0.00, 255) to (16.0, 181)**

## Undo, Redo, and Save

The history bar applies only to the currently open project and the current browser session.

- Select the **left arrow** or press **Ctrl+Z** to undo the most recent edit.
- Select the **right arrow**, press **Ctrl+Y**, or press **Ctrl+Shift+Z** to redo an edit.
- Select the **save icon** to save the current project, make its current settings the new baseline, and clear its Undo and Redo history.

Opening, creating, importing, deleting, or switching projects is never recorded as an undoable action.

> **Tip:** The label in the history bar tells you exactly which values the next Undo or Redo command will change.
