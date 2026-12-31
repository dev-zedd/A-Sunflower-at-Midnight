// Run against the built site on port 3000 or set BASE_URL to a deployed site.
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const { chromium } = require("playwright");

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const executablePath = process.env.BROWSER_PATH ||
  (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);

async function checkStory(browser, width, height, mode) {
  const reduced = mode === "reduced";
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: reduced ? "reduce" : "no-preference",
    hasTouch: width < 600,
    acceptDownloads: true,
  });
  const errors = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", entry => {
    if (entry.type() === "error") errors.push(entry.text());
  });
  page.on("response", response => {
    if (response.status() >= 400) errors.push(response.status() + " " + response.url());
  });
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.origin !== new URL(base).origin) {
      errors.push("External request to " + url.origin);
    }
  });
  await page.addInitScript(scenario => {
    window.videoStarts = [];
    // The playing event can fire again when the buffer refills. A new play event signals a start.
    document.addEventListener("play", event => {
      if (event.target.tagName === "VIDEO") window.videoStarts.push(event.target.parentElement.id);
    }, true);
    if (scenario === "blocked") {
      HTMLVideoElement.prototype.play = () =>
        Promise.reject(new DOMException("Playback blocked for test", "NotAllowedError"));
    }
    if (scenario === "save-data") {
      Object.defineProperty(navigator.connection, "saveData", { value: true });
    }
  }, mode);

  const at = selector => page.locator(selector);
  const activate = selector => reduced ? at(selector).press("Enter") :
    width < 600 ? at(selector).tap() : at(selector).click();
  const noOverflow = async () => assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Page has horizontal overflow"
  );
  const audioState = state => page.waitForFunction(expected => {
    const track = document.querySelector("audio");
    if (expected === "playing") return !track.paused && track.currentTime > 0;
    if (expected === "paused") return track.paused;
    return track.muted === (expected === "muted");
  }, state);
  async function drawing(id, aspect) {
    const scene = at(id);
    await scene.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    if (mode === "play" || mode === "skip") {
      await at(id + ".drawing-now").waitFor();
      await page.waitForFunction(name => window.videoStarts.includes(name), id.slice(1));
      assert.ok(await at(id + " video").evaluate(v => v.muted && v.playsInline && !v.loop));
      if (mode === "skip") await activate(id + " .finish");
      else if (id === "#kimchi") {
        await at(".punchline.visible").waitFor();
        assert.ok(await at("#kimchi video").evaluate(v => v.currentTime >= 3.5));
      }
    }
    await at(id + ".finished").waitFor();
    const image = at(id + " img");
    await image.evaluate(img => img.decode());
    assert.ok(await image.isVisible());
    const box = await image.boundingBox();
    assert.ok(Math.abs(box.width - box.height * aspect) < 1, "Distorted artwork " + id);
    assert.ok(box.x >= -1 && box.x + box.width <= width + 1, "Clipped artwork " + id);
    if (id === "#garden") assert.ok(box.height <= height * 0.9 + 1);
  }

  try {
    await page.goto(base);
    await page.evaluate(() => document.fonts.ready);
    await noOverflow();
    assert.equal(await at("#aki-midnight.is-waiting").count(), 1);
    assert.ok(await at("#letter").isHidden());
    assert.ok(await at("#ending").isHidden());
    assert.ok(await at("audio").evaluate(a => a.paused && !a.autoplay));
    await activate("#midnight");
    await at("#note").waitFor({ timeout: reduced ? 1500 : 10000 });
    assert.equal(await at("#aki-midnight.is-waiting").count(), 0);
    await activate("#note");
    await at("#letter").waitFor();
    assert.equal(await at("#letter-top p").count(), 7);
    assert.ok(await at("#surprise").isHidden());
    assert.deepEqual(await page.evaluate(() => window.videoStarts), []);
    await activate("#answer");
    await at("#surprise").waitFor();
    await page.waitForFunction(() => document.querySelector(".reply").textContent.includes("meow"));
    assert.equal(await at(".postscript p").count(), 4);
    assert.equal(await at(".postscript em").innerText(), "little things");
    await noOverflow();

    await drawing("#kimchi", 3 / 2);
    await at(".punchline.visible").waitFor();
    await at("#whisper").waitFor();
    const [art, hit] = await page.evaluate(() => ["#kimchi img", "#whisper"].map(selector =>
      document.querySelector(selector).getBoundingClientRect().toJSON()));
    assert.ok(hit.width >= 44 && hit.height >= 44);
    assert.ok(Math.abs(hit.x + hit.width / 2 - art.x - art.width * 0.575) < 1);
    assert.ok(Math.abs(hit.y + hit.height / 2 - art.y - art.height * 0.845) < 1);
    await activate("#whisper");
    await at(".whispers:not([hidden])").waitFor();
    assert.match(await at(".whispers").innerText(), /meow.*rawr/s);
    assert.ok(await at("audio").evaluate(a => a.paused && a.currentTime === 0));
    if (mode === "play") {
      await activate("#play");
      await audioState("playing");
      await activate("#sound");
      await audioState("muted");
      await activate("#sound");
      await audioState("unmuted");
      await activate("#play");
      await audioState("paused");
      await activate("#play");
      await audioState("playing");
    }
    await drawing("#garden", 9 / 16);
    assert.deepEqual(await page.evaluate(() => window.videoStarts),
      ["play", "skip"].includes(mode) ? ["kimchi", "garden"] : []);
    if (mode === "play") {
      const pending = page.waitForEvent("download");
      await activate("#save");
      const download = await pending;
      const png = readFileSync(await download.path());
      assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920]);
    }
    await activate("#again");
    await at("#aki-midnight.is-waiting").waitFor();
    await page.waitForFunction(() => document.activeElement.id === "midnight" && window.scrollY < 1);
    assert.equal(await at("#aki-midnight").count(), 1);
    assert.equal(await at(".reply").textContent(), "");
    assert.ok(await at(".whispers").isHidden());
    assert.ok(await at("#letter").isHidden());
    assert.ok(await at("#ending").isHidden());
    assert.ok(await at("video,audio").evaluateAll(items => items.every(media => media.paused)));
    assert.deepEqual(errors, []);
    console.log("Passed", width + "x" + height, mode);
  } catch (error) {
    console.error("Failed", width + "x" + height, mode, errors);
    throw error;
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    await checkStory(browser, 390, 844, "play");
    await checkStory(browser, 1440, 900, "skip");
    await checkStory(browser, 360, 740, "reduced");
    await checkStory(browser, 390, 844, "blocked");
    await checkStory(browser, 360, 740, "save-data");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
