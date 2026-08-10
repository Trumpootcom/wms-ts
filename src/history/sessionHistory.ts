export type HistoryCommand<T> = {
  label: string;
  mergeKey?: string;
  undoable?: boolean;
  before: T;
  after: T;
  createdAt: number;
};

export function recordHistoryEvent<T>(
  history: SessionHistory<T>,
  label: string,
): SessionHistory<T> {
  const commands = [
    ...history.commands.slice(0, history.pointer),
    {
      label,
      undoable: false,
      before: history.current,
      after: history.current,
      createdAt: Date.now(),
    },
  ];
  return {
    ...history,
    commands,
    pointer: commands.length,
    savedPointer: Math.min(history.savedPointer, history.pointer),
  };
}

export type SessionHistory<T> = {
  commands: HistoryCommand<T>[];
  pointer: number;
  savedPointer: number;
  current: T;
};

export function createSessionHistory<T>(base: T): SessionHistory<T> {
  return { commands: [], pointer: 0, savedPointer: 0, current: base };
}

export function recordHistory<T>(
  history: SessionHistory<T>,
  next: T,
  label: string,
  mergeKey?: string,
): SessionHistory<T> {
  const appliedCommands = history.commands.slice(0, history.pointer);
  const previous = appliedCommands.at(-1);
  if (
    mergeKey &&
    history.pointer === history.commands.length &&
    previous?.mergeKey === mergeKey
  ) {
    const commands = [
      ...appliedCommands.slice(0, -1),
      { ...previous, label, after: next },
    ];
    return { ...history, commands, pointer: commands.length, current: next };
  }

  const command: HistoryCommand<T> = {
    label,
    mergeKey,
    before: history.current,
    after: next,
    createdAt: Date.now(),
  };
  const commands = [...appliedCommands, command];
  return {
    ...history,
    commands,
    pointer: commands.length,
    savedPointer: Math.min(history.savedPointer, history.pointer),
    current: next,
  };
}

export function undoHistory<T>(history: SessionHistory<T>): SessionHistory<T> {
  for (let index = history.pointer - 1; index >= 0; index -= 1) {
    const command = history.commands[index];
    if (command.undoable === false) continue;
    return { ...history, pointer: index, current: command.before };
  }
  return history;
}

export function redoHistory<T>(history: SessionHistory<T>): SessionHistory<T> {
  for (let index = history.pointer; index < history.commands.length; index += 1) {
    const command = history.commands[index];
    if (command.undoable === false) continue;
    let pointer = index + 1;
    while (
      pointer < history.commands.length &&
      history.commands[pointer].undoable === false
    ) {
      pointer += 1;
    }
    return { ...history, pointer, current: command.after };
  }
  return history;
}

export function canUndoHistory<T>(history: SessionHistory<T> | undefined) {
  return Boolean(history?.commands.slice(0, history.pointer).some((command) => command.undoable !== false));
}

export function canRedoHistory<T>(history: SessionHistory<T> | undefined) {
  return Boolean(history?.commands.slice(history.pointer).some((command) => command.undoable !== false));
}

export function getUndoLabel<T>(history: SessionHistory<T> | undefined) {
  if (!history) return null;
  for (let index = history.pointer - 1; index >= 0; index -= 1) {
    if (history.commands[index].undoable !== false) return history.commands[index].label;
  }
  return null;
}

export function getRedoLabel<T>(history: SessionHistory<T> | undefined) {
  if (!history) return null;
  for (let index = history.pointer; index < history.commands.length; index += 1) {
    if (history.commands[index].undoable !== false) return history.commands[index].label;
  }
  return null;
}
