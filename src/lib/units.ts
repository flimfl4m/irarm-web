/** Keeps a figure and its unit on one line: "12 µm", "640 × 480". The same rule as Render::units. */
export const units = (s: string) => s.replace(/(\d) (?=(?:µm|mm|nm|mrad|mK|Hz|dpt|grams|g|m|hours|h)(?![\p{L}\d]))/gu, '$1\u00a0').replace(/(\d) × (?=\d)/g, '$1\u00a0×\u00a0');
