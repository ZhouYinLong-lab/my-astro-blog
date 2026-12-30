import assert from "node:assert/strict";

// Windows WebKit may inherit the host's fractional display scale even when
// headless. Calibrate before navigation and report the actual CSS test size.
export async function cssViewport(page) {
  const scale = await page.evaluate(width => innerWidth === width ? 1 : devicePixelRatio, page.viewportSize().width);
  return async (width, height) => {
    const target = { width: Math.ceil(width * scale), height: Math.ceil(height * scale) };
    const current = page.viewportSize();
    if (target.width !== current.width || target.height !== current.height) await page.setViewportSize(target);
    assert.equal(await page.evaluate(() => innerWidth), width);
    assert.equal(await page.evaluate(() => innerHeight), height);
  };
}
