export const GRID_COLORS: Record<string, string> = {
    black: "rgba(0,0,0,0.95)",
    white: "rgba(255,255,255,0.95)",
    gray: "rgba(107,114,128,0.95)",
    red: "rgba(220,38,38,0.95)",
    blue: "rgba(37,99,235,0.95)",
};

export const GRID_COLOR_PICKER_CONFIG = {
    saturation: 95,
    defaultHue: 0,
    defaultLightness: 0,
} as const;

export function gridColorFromHueLightness(hue: number, lightness: number): string {
    return `hsl(${Math.round(hue)} ${GRID_COLOR_PICKER_CONFIG.saturation}% ${Math.round(lightness)}%)`;
}

export function gridColorToHueLightness(color: string): { hue: number; lightness: number } {
    const hsl = color.match(/hsl\(\s*([\d.]+)(?:deg)?[\s,]+[\d.]+%[\s,]+([\d.]+)%\s*\)/i);
    if (hsl) return { hue: Number(hsl[1]), lightness: Number(hsl[2]) };
    const presets: Record<string, { hue: number; lightness: number }> = {
        black: { hue: 0, lightness: 0 },
        gray: { hue: 0, lightness: 42 },
        white: { hue: 0, lightness: 100 },
        red: { hue: 0, lightness: 50 },
        blue: { hue: 220, lightness: 53 },
    };
    return presets[color] ?? {
        hue: GRID_COLOR_PICKER_CONFIG.defaultHue,
        lightness: GRID_COLOR_PICKER_CONFIG.defaultLightness,
    };
}

export function resolveGridColor(color: string): string {
    if (color === "difference") return "rgba(255,255,255,1)";
    return GRID_COLORS[color] ?? color;
}

export function isDifferenceGridColor(color: string): boolean {
    return color === "difference";
}

export const PAGE_GRID_COLOR = "rgba(220,38,38,0.95)";
