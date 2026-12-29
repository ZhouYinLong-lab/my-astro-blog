// Keep the painting's 3:1 composition and use the original for high-DPI displays.
export const widths = [768, 1020, 1200, 1536];
export const srcset = [...widths.map(width => `/img/willow/${width}.webp ${width}w`), "/willow.webp 2172w"].join(", ");
export const sizes = "(max-width: 680px) 163vw, (max-width: 1020px) 1020px, 100vw";
