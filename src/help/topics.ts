export const HELP_TOPICS = [
  "overview",
  "projects",
  "image",
  "grid",
  "output",
  "xy-touchpad",
  "image-preview",
  "history",
] as const;

export type HelpTopic = (typeof HELP_TOPICS)[number];

export function getHelpUrl(topic: HelpTopic) {
  return `/help/${topic}.html`;
}
