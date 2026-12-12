const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");
const pw = require("playwright");

async function test(name) {
  const browser = await pw[name].launch({
    headless: true,
    executablePath: process.env.BROWSER_PATH || undefined,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 880 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(
      pathToFileURL(resolve(__dirname, process.argv[3] || "index.html")).href,
    );
    await page.waitForFunction(
      () => document.querySelectorAll("#patterns button").length === 8,
      null,
      { timeout: 10000 },
    );
    await page.waitForFunction(
      () => Array.from(document.images).every((im) => im.naturalWidth > 0),
      null,
      { timeout: 3000 },
    );
    const click = (id) => page.locator("#" + id).click();
    const set = (id, value) => page.locator("#" + id).fill(String(value));
    const pixels = () =>
      page.evaluate(() => document.querySelector("canvas").toDataURL());
    const assertChanged = async (before) =>
      assert.ok((await pixels()) !== before, "Rendered card should change");
    async function mask(button, value) {
      const base64 = await page.evaluate((value) => {
        const c = document.createElement("canvas");
        c.width = c.height = 8;
        const g = c.getContext("2d");
        g.fillStyle = value;
        g.fillRect(0, 0, 8, 8);
        return c.toDataURL().split(",")[1];
      }, value);
      const previous = await page.evaluateHandle(() => state().emboss || null);
      const event = page.waitForEvent("filechooser");
      await click(button);
      await (
        await event
      ).setFiles({
        name: "mask.png",
        mimeType: "image/png",
        buffer: Buffer.from(base64, "base64"),
      });
      await page.waitForFunction(
        (old) => state().region === 3 && state().emboss !== old,
        previous,
      );
    }
    await click("tune");
    await set("power", 67);
    await click("etchTab");
    await page.waitForTimeout(500);
    const original = await pixels();
    await set("relief", 92);
    await assertChanged(original);
    await page.selectOption("#region", { index: 1 });
    await assertChanged(original);
    await page.selectOption("#region", { index: 2 });
    const full = await pixels();
    await set("pitch", 180);
    await assertChanged(full);
    await set("pitch", 100);
    await mask("embossBtn", "black");
    assert.ok((await pixels()) === original, "Black mask should hide etch");
    await mask("embossBtn", "white");
    assert.ok((await pixels()) === full, "White mask should expose etch");
    await click("clearEtch");
    assert.ok(
      (await pixels()) === original,
      "Etch reset should restore the original foil",
    );
    await click("colorTab");
    const variations = new Set();
    for (const btn of await page.locator("#tiers button,#sweep").all()) {
      await btn.click();
      variations.add(await pixels());
    }
    assert.equal(variations.size, 10);
    await click("neutral");
    assert.ok((await pixels()) === original);
    await click("foilTab");
    assert.equal(await page.inputValue("#power"), "67");
    await click("closeBtn");
    await click("finish");
    const patterns = new Set();
    for (const btn of await page.locator("#patterns button").all()) {
      await btn.click();
      patterns.add(await pixels());
    }
    assert.equal(patterns.size, 8);
    await click("flip");
    await page.waitForFunction(
      () => document.querySelector("#card").ariaPressed === "true",
    );
    assert.deepEqual(errors, []);
    console.log(name, "passed");
  } finally {
    await browser.close();
  }
}
test(process.argv[2] || "chromium").catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
