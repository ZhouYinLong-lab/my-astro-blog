import assert from "node:assert/strict";

// The caller has already opened the garden. A second tab shares local storage
// and the same network interception rules, just like the first one.
export async function checkPreferences(page, open) {
  const panel = page.locator("#garden-trail");
  const pause = panel.locator("[data-pause]");
  const clear = panel.locator("[data-clear]");
  const recent = panel.locator("ol a");
  await page.locator(".trail-toggle").press("Enter");
  await panel.waitFor();
  const other = await page.context().newPage();
  other.setDefaultTimeout(12000);
  try {
    await other.goto("/blog/gomoku-search/");
    await recent.filter({ hasText: "五子棋" }).first().waitFor();
    await pause.press("Space");
    assert.equal(await pause.textContent(), "恢复记录");
    const frozen = await recent.allTextContents();
    await other.goto("/blog/bayesian-mcmc/");
    await other.locator(".reader-tools:not([inert])").waitFor();
    assert.deepEqual(await recent.allTextContents(), frozen);
    await clear.press("Enter");
    assert.equal(await recent.count(), 0);
    assert(await pause.evaluate(el => el === document.activeElement));
    assert.equal(await pause.textContent(), "恢复记录");
    await pause.press("Enter");
    await other.reload();
    await recent.first().waitFor();
    assert.equal(await recent.first().getAttribute("href"), "/blog/bayesian-mcmc/");
    assert.equal(await recent.count(), 1);
    await other.evaluate(() => localStorage.removeItem("garden.read.v1"));
    await recent.first().waitFor({ state: "detached" });
  } finally {
    await other.close();
  }

  // A denied Storage getter must not break any unrelated controls.
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() { throw new DOMException("Test: blocked storage", "SecurityError"); },
    });
  });
  await open("/world/");
  await page.locator(".trail-toggle").press("Enter");
  await panel.getByText(/未开放本地存储/).waitFor();
  assert(await pause.isDisabled() && await clear.isDisabled());
  await panel.locator("[data-fetch]").press("Enter");
  await panel.locator("[data-pick][href]").waitFor();
  await open("/blog/");
  await page.locator(".lib-toggle").press("Enter");
  assert.equal(await page.locator(".lib-toggle").getAttribute("aria-pressed"), "true");
  await open("/blog/bayesian-mcmc/");
  const larger = page.locator('[data-size="1"]');
  const smaller = page.locator('[data-size="-1"]');
  await larger.press("Enter");
  await larger.press("Enter");
  assert.equal(await larger.getAttribute("aria-disabled"), "true");
  assert(await larger.evaluate(el => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await page.locator(".reader-tools [role=status]").textContent(), "最大字号");
  await smaller.press("Space");
  assert.equal(await larger.getAttribute("aria-disabled"), "false");
  const theme = page.locator("#switch-scheme");
  const before = await theme.getAttribute("aria-pressed");
  await theme.press("Enter");
  assert.notEqual(await theme.getAttribute("aria-pressed"), before);
}
