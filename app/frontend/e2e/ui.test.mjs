// The UI against the real Go backend on demo data, in headless Chrome. The
// same cases as gogo-messages' ui_tests.rs. Run with `just test` (it builds
// bin/gomessages first) or `bun test --timeout 60000 ./e2e` from frontend/.
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { chromePath } from "./chrome.mjs";

const BIN = new URL("../../bin/gomessages", import.meta.url).pathname;
const ADDR = `127.0.0.1:${9300 + Math.floor(Math.random() * 500)}`;

let server, home, browser, page;

before(async () => {
  // A throwaway home: fresh demo data, nothing of the real app touched.
  home = mkdtempSync(join(tmpdir(), "gomessages-e2e-"));
  server = spawn(BIN, ["--demo", "--serve", ADDR], { env: { ...process.env, HOME: home }, stdio: "ignore" });
  for (let i = 0; ; i++) {
    try {
      await fetch(`http://${ADDR}/`);
      break;
    } catch (e) {
      if (i > 100) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  browser = await chromium.launch({ executablePath: chromePath() });
});

after(async () => {
  await browser?.close();
  server?.kill();
  rmSync(home, { recursive: true, force: true });
});

beforeEach(async () => {
  await page?.close();
  page = await browser.newPage({ viewport: { width: 1180, height: 760 } });
  page.on("pageerror", (e) => assert.fail(`page error: ${e.message}`));
  await page.goto(`http://${ADDR}/?http`);
  await page.getByRole("button", { name: "JB Bouhier" }).first().waitFor();
});

const state = (fn, arg) => page.evaluate(fn, arg);
const act = (name) => page.evaluate((n) => window.gm.act(n), name);
const until = (what, fn, arg) =>
  page.waitForFunction(fn, arg, { timeout: 5000 }).catch(() => assert.fail(`timed out waiting for ${what}`));
const distanceFromEnd = () =>
  state(() => {
    const l = document.querySelector(".thread .list");
    return l.scrollHeight - l.scrollTop - l.clientHeight;
  });

async function open(name, id) {
  await page.getByRole("button", { name }).first().click();
  await until(`${name}'s messages`, (id) => window.gm.threads[id]?.loaded, id);
  await page.waitForTimeout(300);
  assert.ok((await distanceFromEnd()) < 2, `${name} opens at the newest message`);
}

test("lists the conversations by name", async () => {
  for (const name of ["JB Bouhier", "Oliver Bennett", "Haruto Sato", "Lukas Weber"]) {
    assert.ok(await page.getByRole("button", { name }).first().isVisible(), `${name} in the list`);
  }
});

// Regression: switching chats showed an empty pane or stopped short of the
// newest message.
test("switching chats lands on the newest message every time", async () => {
  await open("Oliver Bennett", "4");
  await open("JB Bouhier", "1");
  await open("Oliver Bennett", "4");
});

// Regression: reaching the top loaded older pages but jumped the view.
test("scrolling up loads older messages and keeps the place", async () => {
  await open("Oliver Bennett", "4");
  const before = await state(() => window.gm.threads["4"].msgs.length);
  await page.locator(".thread .list").evaluate((l) => (l.scrollTop = 0));
  await until("an older page", (n) => window.gm.threads["4"].msgs.length > n && !window.gm.threads["4"].loading, before);
  await page.waitForTimeout(200);
  const top = await page.locator(".thread .list").evaluate((l) => l.scrollTop);
  assert.ok(top > 100, `the view was put back in place (scrollTop ${top})`);
  assert.equal(await state(() => window.gm.atBottom), false, "still reading older messages");
});

test("Page Up leaves the end and End returns to it", async () => {
  await open("Oliver Bennett", "4");
  await page.locator(".thread .list").click({ position: { x: 600, y: 10 } });
  await page.keyboard.press("PageUp");
  await until("Page Up to leave the end", () => !window.gm.atBottom);
  await page.keyboard.press("End");
  await until("End to reach the newest message", () => window.gm.atBottom);
  await page.waitForTimeout(600);
  assert.ok((await distanceFromEnd()) < 2);
});

test("⌘B hides and shows the list", async () => {
  await act("toggle-list");
  await until("the list to hide", () => !window.gm.settings.sidebar_visible);
  assert.ok(await page.getByRole("button", { name: "Show list" }).isVisible(), "the toggle offers to show it again");
  await act("toggle-list");
  await until("the list to show", () => window.gm.settings.sidebar_visible);
});

test("⌘K switches to the best match", async () => {
  await act("switch");
  await page.getByPlaceholder("Jump to a conversation…").fill("ob");
  await page.keyboard.press("Enter");
  await until("Oliver's chat", () => window.gm.selected === "4" && !window.gm.switcher);
});

const switcherRows = () => page.locator(".switcher .row");
const activeRow = () => switcherRows().evaluateAll((rs) => rs.findIndex((r) => r.classList.contains("active")));

// Regression: opening ⌘K under a resting pointer selected the row that
// rendered beneath it (the 4th) instead of the first.
test("⌘K opens on the first row even with the pointer resting over another", async () => {
  await act("switch");
  const box = await switcherRows().nth(3).boundingBox();
  await page.keyboard.press("Escape");
  await until("the switcher to close", () => !window.gm.switcher);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await act("switch");
  await switcherRows().nth(3).waitFor();
  await page.waitForTimeout(100);
  assert.equal(await activeRow(), 0, "first row selected");
  await page.keyboard.press("ArrowDown");
  assert.equal(await activeRow(), 1, "arrows move from the first row");
});

test("⌘K: moving the pointer over a row selects it", async () => {
  await act("switch");
  const box = await switcherRows().nth(2).boundingBox();
  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  assert.equal(await activeRow(), 2);
});

test("settings open and Escape goes back", async () => {
  await open("JB Bouhier", "1");
  await page.getByPlaceholder("RCS message").focus();
  await act("settings");
  await until("settings", () => window.gm.settingsOpen);
  await page.keyboard.press("Escape");
  await until("Esc to close settings", () => !window.gm.settingsOpen);
});

test("new chat starts a conversation with a number", async () => {
  await act("new-chat");
  await page.getByPlaceholder("Name or phone number").fill("+15550009999");
  await page.keyboard.press("Enter");
  await until("the new chat to open", () => !window.gm.newChat && window.gm.selected?.startsWith("new-"));
});

// Regression: the viewer showed the same photo whatever was picked.
test("the viewer walks the photos and Escape closes it", async () => {
  await open("Mei Tanaka", "5");
  await page.locator(".photo").first().click();
  await until("the viewer", () => window.gm.viewer);
  const first = await state(() => ({ ...window.gm.viewer }));
  await page.keyboard.press("ArrowRight");
  await until("the second photo", (f) => window.gm.viewer && window.gm.viewer.message !== f.message, first);
  await page.keyboard.press("ArrowLeft");
  await until("the first photo again", (f) => window.gm.viewer?.message === f.message && window.gm.viewer.index === f.index, first);
  await page.keyboard.press("Escape");
  await until("the viewer to close", () => !window.gm.viewer);
});

// Regression: an RCS video showed as its generated file name, no preview.
test("a video shows its thumbnail and downloads only when opened", async () => {
  await open("Haruto Sato", "2");
  const tile = page.locator(".photo.video");
  await tile.locator("img").waitFor();
  assert.ok(await tile.locator(".play").isVisible(), "a play button on the thumbnail");
  assert.equal(await tile.locator(".badge").textContent(), "242 KB");
  assert.equal(await page.locator(".bubble .file").count(), 0, "no file chip with the phone's name");
  assert.equal(await state(() => window.gm.media["demo-video-1"]), undefined, "the video waits for a click");
  await tile.click();
  await until("the video to download", () => window.gm.media["demo-video-1"]?.state === "ready");
  await page.locator(".viewer video.player").waitFor();
  assert.ok(!(await page.locator(".viewer .scale").count()), "no zoom for a video");
  await page.keyboard.press("Escape");
  await until("the viewer to close", () => !window.gm.viewer);
});

// Regression: a video sent without a usable thumbnail showed a blank tile.
test("a video without a thumbnail shows its first frame", async () => {
  await open("Haruto Sato", "2");
  await page.locator(".photo.video img").first().waitFor();
  await state(() => {
    const t = window.gm.threads["2"];
    const v = t.msgs.find((m) => m.media?.[0]?.mime === "video/mp4");
    t.msgs.push({ ...v, id: "nothumb", timestamp: Date.now(), media: [{ ...v.media[0], thumb_id: "" }] });
    t.msgs.push({ ...v, id: "badthumb", timestamp: Date.now() + 1, media: [{ ...v.media[0], thumb_id: "demo-no-such-thumb" }] });
  });
  await until("both frames", () => {
    const imgs = [...document.querySelectorAll(".photo.video img")].filter((i) => i.src.startsWith("data:image/jpeg") && i.naturalWidth > 0);
    return imgs.length === 2;
  });
});

// Regression: a 507 MB video with no thumbnail played with a blank poster
// in the viewer: only the phone's thumbnail was ever used there.
test("the viewer shows a video's first frame when it has no usable thumbnail", async () => {
  await open("Haruto Sato", "2");
  await page.locator(".photo.video img").first().waitFor();
  const add = (id, media) =>
    state(
      ([id, media]) => {
        const t = window.gm.threads["2"];
        const v = t.msgs.find((m) => m.media?.[0]?.mime === "video/mp4");
        t.msgs.push({ ...v, id, timestamp: Date.now(), media: [{ ...v.media[0], ...media }] });
      },
      [id, media],
    );
  const poster = () => page.locator(".viewer video.player").getAttribute("poster");
  const frameIn = () =>
    until("the first frame as the poster", () =>
      document.querySelector(".viewer video.player")?.getAttribute("poster")?.startsWith("data:image/jpeg"),
    );

  // Too big for the tile to fetch: its frame only comes once opened.
  await add("huge", { thumb_id: "", size: 507_000_000 });
  const huge = page.locator(".photo.video").last();
  await huge.locator(".play").waitFor();
  assert.equal(await huge.locator("img").count(), 0, "no picture before the video is opened");
  assert.equal(await state(() => window.gm.media["demo-video-1"]), undefined, "a big video waits for a click");
  await huge.click();
  await until("the video to download", () => window.gm.media["demo-video-1"]?.state === "ready");
  await frameIn();
  await page.keyboard.press("Escape");
  await until("the viewer to close", () => !window.gm.viewer);

  // A good thumbnail still wins over the frame.
  await page.locator(".photo.video").first().click();
  await page.locator(".viewer video.player").waitFor();
  assert.ok(!(await poster())?.startsWith("data:"), "the phone's thumbnail as the poster");
});

// Regression: a 507 MB video Google never served to linked devices (no
// media ID) spun forever in the viewer, with nothing to download.
test("a video with no media ID says it's only on the phone", async () => {
  await open("Haruto Sato", "2");
  await page.locator(".photo.video img").first().waitFor();
  await state(() => {
    const t = window.gm.threads["2"];
    const v = t.msgs.find((m) => m.media?.[0]?.mime === "video/mp4");
    t.msgs.push({ ...v, id: "noid", timestamp: Date.now(), media: [{ ...v.media[0], id: "", key: "", thumb_id: "", size: 507_000_000 }] });
  });
  await page.locator(".photo.video").last().click();
  await page.getByText("This video is only on your phone.").waitFor();
  assert.equal(await page.locator(".viewer .spinner").count(), 0, "no spinner");
});

// Regression: an RCS voice message showed as its generated .m4a name.
test("a voice message plays in its bubble, with its waveform and length", async () => {
  await open("Haruto Sato", "2");
  const voice = page.locator(".voice");
  await voice.waitFor();
  await until("the waveform", () => {
    const h = [...document.querySelectorAll(".voice .bar")].map((b) => b.style.height);
    return h.length === 40 && new Set(h).size > 5;
  });
  assert.equal(await voice.locator(".time").textContent(), "0:08");
  await voice.getByRole("button", { name: "Play" }).click();
  await until("it to play", () => window.gm.playing?.endsWith(":0"));
  await until("the position to move", () => document.querySelector(".voice .bar.played"));
  assert.ok(await voice.locator(".speed").isVisible(), "the speed button once started");
  await voice.locator(".speed").click();
  assert.equal(await state(() => window.gm.voiceRate), 1.5);
  await voice.getByRole("button", { name: "Pause" }).click();
  await until("it to stop", () => !window.gm.playing);
});

test("a reply to a voice message names it", async () => {
  await open("Haruto Sato", "2");
  await page.locator(".voice").waitFor();
  await page.locator(".voice").hover();
  await page.locator(".row:has(.voice) .act[aria-label='Reply']").click();
  assert.equal(await page.locator(".composer .replying .what").textContent(), "🎤 Voice message");
  await page.getByRole("button", { name: "Cancel reply" }).click();
});

// Regression: a link showed no card, just the address.
test("a link with a preview shows its card in the bubble", async () => {
  await open("Mei Tanaka", "5");
  const card = page.locator(".lp");
  await card.waitFor();
  assert.equal(await card.locator(".title").textContent(), "Cherry blossom");
  assert.ok(await card.locator("img.hero").isVisible(), "the page's picture");
  // The link itself stays in the text, plain.
  assert.equal(await page.locator(".row:has(.lp) .text a").textContent(), "https://en.wikipedia.org/wiki/Cherry_blossom");
});

// Regression: messages came in without a sound.
test("a new message shows a banner with sound, once per burst, as the settings say", async () => {
  const calls = [];
  await page.route("**/rpc/Notify", async (r) => {
    calls.push(r.request().postDataJSON());
    await r.fulfill({ json: { result: null } });
  });
  const set = (s) => state((s) => Object.assign(window.gm.settings, s), s);
  const recv = (id, text) =>
    state((m) => window.gm.onMessage(m), {
      id, conversation_id: "3", timestamp: Date.now(), from_me: false, sender: "Lukas Weber", text, status: "received",
    });
  await set({ notifications: true, notification_sound: true, notification_preview: true, muted: [] });
  await recv("n1", "Bist du da?");
  await recv("n2", "Hallo?"); // right after: a banner, no second sound
  await page.waitForTimeout(2100);
  await recv("n3", "Ok, später");
  await set({ notification_preview: false });
  await page.waitForTimeout(2100);
  await recv("n4", "Geheim");
  await set({ notification_sound: false });
  await recv("n5", "Leise"); // preview still off
  await set({ muted: ["3"] });
  await recv("n6", "Stumm");
  await set({ muted: [], notifications: false });
  await recv("n7", "Aus");
  await page.waitForTimeout(300);
  assert.deepEqual(calls, [
    ["Lukas Weber", "Bist du da?", true],
    ["Lukas Weber", "Hallo?", false],
    ["Lukas Weber", "Ok, später", true],
    ["Lukas Weber", "New message", true],
    ["Lukas Weber", "New message", false],
  ]);
});

test("the chosen sounds play for messages that arrive and go out", async () => {
  const sounds = [];
  await page.route("**/rpc/PlaySound", async (r) => {
    sounds.push(r.request().postDataJSON()[0]);
    await r.fulfill({ json: { result: true } });
  });
  const notes = [];
  await page.route("**/rpc/Notify", async (r) => {
    notes.push(r.request().postDataJSON());
    await r.fulfill({ json: { result: null } });
  });
  await state(() => Object.assign(window.gm.settings, { notifications: true, notification_sound: true, received_sound: "ariel", sent_sound: "pop", muted: [] }));
  await state((m) => window.gm.onMessage(m), {
    id: "s1", conversation_id: "3", timestamp: Date.now(), from_me: false, sender: "Lukas Weber", text: "Hallo", status: "received",
  });
  await page.waitForTimeout(300);
  // Played by the app: the banner itself stays quiet.
  assert.deepEqual(notes, [["Lukas Weber", "Hallo", false]]);
  await open("Oliver Bennett", "4");
  await page.locator(".composer textarea").fill("On my way");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  assert.deepEqual(sounds, ["ariel", "pop"]);
});

test("sound menus play what you rest on, one at a time, and pick without replaying", async () => {
  const calls = [];
  await page.route("**/rpc/PlaySound", async (r) => {
    calls.push(`play:${r.request().postDataJSON()[0]}`);
    await r.fulfill({ json: { result: true } });
  });
  await page.route("**/rpc/StopSound", async (r) => {
    calls.push("stop");
    await r.fulfill({ json: { result: null } });
  });
  await state(() => (window.gm.settingsOpen = true));
  const menu = page.getByRole("button", { name: "Incoming message sound" });
  await menu.scrollIntoViewIfNeeded();
  await menu.click();
  const item = (name) => page.getByRole("option", { name, exact: true });
  // Sweeping past sounds plays none of them; resting on one plays it.
  for (const n of ["Ariel", "Carme", "Ceres", "Elara"]) {
    await item(n).hover();
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(350);
  assert.deepEqual(calls, ["play:elara"]);
  // ↓ goes on from where the pointer is, and plays each sound.
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(250);
  assert.deepEqual(calls, ["play:elara", "play:europa"]);
  // Picking what you just heard doesn't play it again.
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  assert.deepEqual(calls, ["play:elara", "play:europa"]);
  assert.equal(await state(() => window.gm.settings.received_sound), "europa");
  assert.equal(await page.locator(".sound-menu").count(), 0);
  // Escape stops what's playing and closes.
  await menu.click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  assert.equal(calls.at(-1), "stop");
  assert.equal(await page.locator(".sound-menu").count(), 0);
  // Sent offers None and no System default; incoming the other way round.
  await page.getByRole("button", { name: "Sent message sound" }).click();
  assert.equal(await item("None").count(), 1);
  assert.equal(await item("System default").count(), 0);
  await page.keyboard.press("Escape");
});

test("System default lets the banner play the system's sound", async () => {
  const sounds = [];
  await page.route("**/rpc/PlaySound", async (r) => {
    sounds.push(r.request().postDataJSON()[0]);
    await r.fulfill({ json: { result: true } });
  });
  const notes = [];
  await page.route("**/rpc/Notify", async (r) => {
    notes.push(r.request().postDataJSON());
    await r.fulfill({ json: { result: null } });
  });
  await state(() => Object.assign(window.gm.settings, { notifications: true, notification_sound: true, received_sound: "system", muted: [] }));
  await state((m) => window.gm.onMessage(m), {
    id: "sys1", conversation_id: "3", timestamp: Date.now(), from_me: false, sender: "Lukas Weber", text: "Hi", status: "received",
  });
  await page.waitForTimeout(300);
  assert.deepEqual(sounds, []);
  assert.deepEqual(notes, [["Lukas Weber", "Hi", true]]);
});

// Regression: a reaction to my message never notified.
test("a reaction to my message notifies, once", async () => {
  const calls = [];
  await page.route("**/rpc/Notify", async (r) => {
    calls.push(r.request().postDataJSON());
    await r.fulfill({ json: { result: null } });
  });
  await state(() => {
    window.gm.settings.notifications = true;
    window.gm.settings.notification_sound = true;
  });
  const mine = { id: "r1", conversation_id: "3", timestamp: Date.now() - 1e5, from_me: true, sender: "", text: "Sending it tonight", status: "read" };
  const send = (m) => state((m) => window.gm.onMessage(m), m);
  await send(mine);
  await send({ ...mine, reactions: [{ emoji: "👍", count: 1, mine: false }] });
  await send({ ...mine, reactions: [{ emoji: "👍", count: 1, mine: false }] });
  await send({ ...mine, id: "r2", is_old: true, reactions: [{ emoji: "❤️", count: 1, mine: false }] });
  await page.waitForTimeout(300);
  assert.deepEqual(calls, [["Lukas Weber", "Reacted 👍 to “Sending it tonight”", true]]);
});

test("a sent message goes from sending to read", async () => {
  await open("JB Bouhier", "1");
  const box = page.getByPlaceholder("RCS message");
  await box.fill("hello from a test");
  await box.press("Enter");
  const status = () => window.gm.threads["1"].msgs.findLast((m) => m.text === "hello from a test")?.status;
  assert.ok(await state(status), "shown at once");
  await until("the read receipt", () => window.gm.threads["1"].msgs.findLast((m) => m.text === "hello from a test")?.status === "read");
  await page.waitForTimeout(300);
  assert.ok((await distanceFromEnd()) < 2, "our own message keeps the view at the end");
  assert.equal(await page.locator(".thread .row", { hasText: "hello from a test" }).count(), 1, "shown once");
});

test("receipts: one grey check when sent, two when delivered, two in the accent when read", async () => {
  await open("JB Bouhier", "1");
  const box = page.getByPlaceholder("RCS message");
  const text = "checking the checks";
  await box.fill(text);
  await box.press("Enter");
  const receipt = () => page.locator(".thread .row", { hasText: text }).last().locator(".receipt");
  const look = () =>
    receipt().evaluate((r) => ({
      status: r.dataset.status,
      paths: r.querySelectorAll("path").length,
      color: getComputedStyle(r).color,
      label: r.getAttribute("aria-label"),
    }));
  const accent = await state(() => {
    const p = document.createElement("div");
    p.style.color = "var(--accent)";
    document.body.append(p);
    const c = getComputedStyle(p).color;
    p.remove();
    return c;
  });
  const seen = {};
  for (let i = 0; i < 60 && !seen.read; i++) {
    const r = await look().catch(() => null);
    if (r && !seen[r.status]) seen[r.status] = r;
    await page.waitForTimeout(50);
  }
  assert.equal(seen.sent?.paths, 1, "sent: one check");
  assert.equal(seen.delivered?.paths, 2, "delivered: two checks");
  assert.notEqual(seen.delivered?.color, accent, "delivered: grey");
  assert.equal(seen.read?.paths, 2, "read: two checks");
  await page.waitForTimeout(300);
  assert.equal((await look()).color, accent, "read: accent colour");
  assert.equal((await look()).label, "Read", "named for screen readers");
});

// Regression: the phone echoed a send with a tmp id other than ours, the
// placeholder never got replaced, and the message showed twice.
test("a send the phone echoes with a different tmp id shows once", async () => {
  await open("JB Bouhier", "1");
  await state(() => {
    const call = window.gm.call.bind(window.gm);
    window.gm.call = (cmd, args) => call(cmd, cmd === "send" ? { ...args, tmp_id: "rewritten-by-phone" } : args);
  });
  const box = page.getByPlaceholder("RCS message");
  await box.fill("echo with a new tmp id");
  await box.press("Enter");
  const text = "echo with a new tmp id";
  await until("the read receipt", (t) => window.gm.threads["1"].msgs.some((m) => m.text === t && m.status === "read"), text);
  assert.deepEqual(
    await state((t) => window.gm.threads["1"].msgs.filter((m) => m.text === t).map((m) => [m.id.startsWith("tmp_"), m.status]), text),
    [[false, "read"]],
    "one bubble, the phone's copy",
  );
  assert.equal(await page.locator(".thread .row", { hasText: "echo with a new tmp id" }).count(), 1, "rendered once");
});

// Regression: zooming in (page zoom shrinks the viewport) brought up
// horizontal and vertical scroll bars.
test("zoomed in to 300%, nothing overflows the window", async () => {
  await page.setViewportSize({ width: Math.round(1120 / 3), height: Math.round(740 / 3) });
  for (const screen of [null, "settings", "new-chat"]) {
    if (screen) await act(screen);
    await page.waitForTimeout(300);
    const over = await state(() => {
      const vw = document.documentElement.clientWidth;
      return [...document.querySelectorAll("main *")]
        .filter((e) => e.getBoundingClientRect().right > vw + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "hidden" && e.clientWidth > 0 && getComputedStyle(e).overflowX !== "visible")
        .map((e) => `${e.tagName}.${e.className}`);
    });
    assert.deepEqual(over, [], `${screen ?? "thread"}: elements wider than the window`);
  }
});

// Regression: a reaction badge covered the time and read receipt.
test("a reaction doesn't cover the time under the bubble", async () => {
  await open("JB Bouhier", "1");
  const row = page.locator(".row", { hasText: "owns the couch" }).first();
  await row.scrollIntoViewIfNeeded();
  const badge = await row.locator(".reactions").boundingBox();
  const meta = await row.locator(".meta").boundingBox();
  assert.ok(badge.y + badge.height <= meta.y + 1, `badge bottom ${badge.y + badge.height} over the time at ${meta.y}`);
});

// Regression: photos in the viewer were stretched to the previous photo's
// shape, or shown at half size instead of filling the space.
test("the viewer fills the space with each photo, in its own shape", async () => {
  await open("Mei Tanaka", "5");
  await page.locator(".photo").first().click();
  for (const step of ["first", "ArrowRight", "ArrowLeft"]) {
    if (step !== "first") await page.keyboard.press(step);
    await page.waitForTimeout(400);
    const r = await page.locator(".viewer .stage img").evaluate((img) => {
      const s = img.parentElement;
      return { w: img.clientWidth, h: img.clientHeight, nw: img.naturalWidth, nh: img.naturalHeight, sw: s.clientWidth - 48, sh: s.clientHeight - 32 };
    });
    assert.ok(Math.abs(r.w / r.h - r.nw / r.nh) < 0.02, `${step}: shown ${r.w}×${r.h}, picture ${r.nw}×${r.nh}`);
    assert.ok(Math.abs(r.w - r.sw) < 2 || Math.abs(r.h - r.sh) < 2, `${step}: ${r.w}×${r.h} doesn't fill ${r.sw}×${r.sh}`);
  }
});

test("a one-line message has no scroll bar in the message box", async () => {
  await open("JB Bouhier", "1");
  const box = page.getByPlaceholder("RCS message");
  await box.fill("hi");
  assert.equal(await box.evaluate((t) => getComputedStyle(t).overflowY), "hidden");
  assert.equal(await box.evaluate((t) => getComputedStyle(t).overflowX), "hidden", "no sideways scroll bar");
  for (const text of ["", "hi"]) {
    await box.fill(text);
    const [inner, outer] = await box.evaluate((t) => [t.clientHeight, t.offsetHeight]);
    assert.equal(inner, outer, `${text ? "text" : "placeholder"}: no scroll bar takes room from the line`);
  }
  await box.fill("line\n".repeat(20));
  assert.equal(await box.evaluate((t) => getComputedStyle(t).overflowY), "auto", "a long draft scrolls");
});

// Every theme keeps text readable on both sides: WCAG AA (4.5:1) for each
// pair of text and background the app draws, read from the rendered page,
// and over the art under the see-through panes.
const THEME_IDS = ["default", "graphite", "sky", "mauve", "aurora", "peach", "amber", "sage"];
const use = (theme, mode, background = "gradient") =>
  page.evaluate(([t, m, b]) => Object.assign(window.gm.settings, { theme: t, mode: m, background: b }), [theme, mode, background]);

test("every theme's text meets WCAG AA contrast, light and dark, gradient and solid", async () => {
  const pairs = [
    ["--text", "--bg"],
    ["--text", "--sidebar"],
    ["--text", "--selected"],
    ["--text", "--hover"],
    ["--subtle", "--bg"],
    ["--subtle", "--sidebar"],
    ["--text", "--bubble-in"],
    ["--on-bubble-out", "--bubble-out"],
    ["--on-accent", "--accent"],
    ["--accent", "--bg"],
    ["--accent", "--sidebar"],
    ["--text", "--composer"],
  ];
  const failures = [];
  for (const id of THEME_IDS) {
    for (const [mode, background] of [["light", "gradient"], ["dark", "gradient"], ["light", "solid"], ["dark", "solid"]]) {
      await use(id, mode, background);
      await until(`${id} ${mode}`, ([t, m]) => document.documentElement.dataset.theme === t && document.documentElement.dataset.mode === m, [id, mode]);
      const found = await page.evaluate(([pairs, id, dark, gradient]) => {
        const css = getComputedStyle(document.documentElement);
        const probe = document.createElement("div");
        document.body.append(probe);
        // Resolve any CSS color to sRGB through the browser.
        const rgb = (v) => {
          probe.style.color = css.getPropertyValue(v);
          return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number);
        };
        const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
        const mix = (a, c, k) => a.map((x, i) => x * k + c[i] * (1 - k));
        const lum = (c) =>
          c
            .map((v) => v / 255)
            .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
            .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        const ratio = (a, b) => {
          const [x, y] = [lum(a), lum(b)];
          return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
        };
        const out = pairs.map(([fg, bg]) => [`${fg} on ${bg}`, ratio(rgb(fg), rgb(bg))]);
        // Over the art: the see-through list and pane over each of its colors.
        const under = window.gmUnder(id, dark, gradient);
        for (const c of under.colors.map(hex)) {
          const list = mix(rgb("--sidebar"), c, under.list);
          const pane = mix(rgb("--bg"), c, under.pane);
          for (const fg of ["--text", "--subtle", "--accent"]) out.push([`${fg} on the list over ${c}`, ratio(rgb(fg), list)]);
          for (const fg of ["--text", "--subtle"]) out.push([`${fg} on the pane over ${c}`, ratio(rgb(fg), pane)]);
        }
        probe.remove();
        return out;
      }, [pairs, id, mode === "dark", background === "gradient"]);
      for (const [what, r] of found) if (r < 4.5) failures.push(`${id} ${mode} ${background}: ${what} is ${r.toFixed(2)}:1`);
    }
  }
  await use("default", "system");
  assert.deepEqual(failures, []);
});

test("the theme picker and the mode", async () => {
  await act("settings");
  const root = () => page.evaluate(() => ({ ...document.documentElement.dataset }));
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim());
  await page.getByRole("radio", { name: "Light", exact: true }).click();
  await page.getByRole("radio", { name: "Sage" }).click();
  await until("Sage", () => document.documentElement.dataset.theme === "sage");
  assert.equal((await root()).mode, "light");
  assert.equal(await accent(), "#255a4c", "Sage's light side");
  await page.getByRole("radio", { name: "Dark", exact: true }).click();
  await until("dark", () => document.documentElement.dataset.mode === "dark");
  assert.equal((await root()).theme, "sage", "the theme stays with the mode");
  assert.equal(await accent(), "#8fc7b5", "Sage's dark side");
  // Following the system.
  await page.getByRole("radio", { name: "System", exact: true }).click();
  await page.evaluate(() => (window.gm.systemDark = false));
  await until("system light", () => document.documentElement.dataset.mode === "light");
  await page.evaluate(() => (window.gm.systemDark = true));
  await until("system dark", () => document.documentElement.dataset.mode === "dark");
  assert.equal(await page.getByRole("radio", { name: "Sage" }).getAttribute("aria-checked"), "true");
  // Back to System after a fixed mode: the system's own mode applies, and
  // its changes are followed.
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("radio", { name: "Dark", exact: true }).click();
  await until("forced dark", () => document.documentElement.dataset.mode === "dark");
  await page.getByRole("radio", { name: "System", exact: true }).click();
  await until("system's light", () => document.documentElement.dataset.mode === "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await until("system turns dark", () => document.documentElement.dataset.mode === "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await until("system turns light", () => document.documentElement.dataset.mode === "light");
  // Background: the theme's art, or none.
  await page.getByRole("radio", { name: "Sage" }).click();
  await page.getByRole("radio", { name: "Solid", exact: true }).click();
  await until("solid", () => !document.querySelector("div.backdrop"));
  await page.getByRole("radio", { name: "Gradient", exact: true }).click();
  await until("gradient", () => !!document.querySelector("div.backdrop"));
  // An unknown theme falls back to Default.
  await page.evaluate(() => (window.gm.settings.theme = "gone"));
  await until("default", () => document.documentElement.dataset.theme === "default");
  await use("default", "system");
});

// Transparency fades the panes and the theme's art to what's behind the
// window; bubbles stay solid. (The native blur itself needs the app.)
test("transparency fades every theme the same way", async () => {
  await open("JB Bouhier", "1");
  const alpha = (sel) =>
    page.locator(sel).first().evaluate((e) => {
      const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g).map(Number);
      return m.length > 3 ? m[3] : 1;
    });
  const set = (v) => page.evaluate((v) => Object.assign(window.gm.settings, v), v);
  await page.evaluate(() => (window.gm.blurSupported = true));
  await use("mauve", "dark", "solid");
  await until("mauve", () => document.documentElement.dataset.theme === "mauve");
  assert.equal(await alpha(".thread"), 1, "solid at 0");
  assert.equal(await page.locator("div.backdrop").count(), 0, "no art with the solid background");
  assert.ok(!(await page.evaluate(() => document.documentElement.classList.contains("blur"))), "no blur at 0");
  await set({ transparency: 40 });
  await until("blur", () => document.documentElement.classList.contains("blur"));
  assert.equal(await alpha("body"), 0, "the window is clear");
  assert.ok(Math.abs((await alpha(".thread")) - 0.6) < 0.01, "the conversation pane is 60% at 40");
  assert.ok(Math.abs((await alpha(".sidebar")) - 0.6) < 0.01, "so is the list");
  assert.equal(await alpha(".bubble"), 1, "bubbles stay solid");
  await set({ transparency: 100 });
  await page.waitForTimeout(50);
  assert.equal(await alpha(".thread"), 0, "everything behind shows at 100");
  // A theme without art of its own gets a made gradient.
  await set({ transparency: 0, background: "gradient" });
  await until("mauve's gradient", () => !!document.querySelector("div.backdrop"));
  assert.ok(Math.abs((await alpha(".thread")) - 0.72) < 0.01, "see-through over its gradient");
  // A theme with art: its panes and the art fade together.
  await use("sage", "light");
  await set({ transparency: 50 });
  await until("sage", () => document.documentElement.dataset.theme === "sage");
  assert.ok(Math.abs((await alpha(".thread")) - 0.36) < 0.01, "Sage's 72% pane, halved");
  const faded = await page.locator("div.backdrop").evaluate((e) => getComputedStyle(e).opacity);
  assert.equal(Number(faded), 0.5, "the art fades with it");
  await set({ transparency: 0 });
  await until("no blur", () => !document.documentElement.classList.contains("blur"));
  assert.ok(Math.abs((await alpha(".thread")) - 0.72) < 0.01);
  await use("default", "system");
});

// ---- message hover buttons and popups by keyboard ----

const focusedName = () => state(() => document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent.trim());

test("hovering a message shows React, Reply and More on the side toward the middle", async () => {
  await open("JB Bouhier", "1");
  const theirs = page.locator(".thread .row", { hasText: "owns the couch" }).first();
  const mine = page.locator(".thread .row", { hasText: "He's tiny" }).first();
  await theirs.hover();
  await until("the buttons to show", () => getComputedStyle(document.querySelector(".row:hover .actions")).opacity === "1");
  const names = await theirs.locator(".actions button").evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label")));
  assert.deepEqual(names, ["React", "Reply", "More"]);
  const t = await theirs.evaluate((r) => [r.querySelector(".bubble").getBoundingClientRect().right, r.querySelector(".actions").getBoundingClientRect().left]);
  assert.ok(t[1] >= t[0] - 1, "right of their bubble");
  await mine.hover();
  const m = await mine.evaluate((r) => [r.querySelector(".bubble").getBoundingClientRect().left, r.querySelector(".actions").getBoundingClientRect().right]);
  assert.ok(m[1] <= m[0] + 1, "left of my bubble");
});

test("the More menu: arrows and Tab move, Escape closes and gives focus back", async () => {
  await open("JB Bouhier", "1");
  const row = page.locator(".thread .row", { hasText: "owns the couch" }).first();
  await row.hover();
  await row.getByRole("button", { name: "More" }).click();
  const items = await page.locator(".msg-menu [role=menuitem]").evaluateAll((bs) => bs.map((b) => b.textContent.trim()));
  assert.deepEqual(items, ["Copy", "Delete"]);
  assert.equal(await focusedName(), "Copy", "the first item has focus");
  await page.keyboard.press("ArrowDown");
  assert.equal(await focusedName(), "Delete");
  await page.keyboard.press("ArrowDown");
  assert.equal(await focusedName(), "Copy", "wraps around");
  await page.keyboard.press("Tab");
  assert.equal(await focusedName(), "Delete", "Tab stays in the menu");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".msg-menu").count(), 0);
  assert.equal(await focusedName(), "More", "focus back on the button");
});

test("deleting a message asks first, with Cancel as the default", async () => {
  await open("Lukas Weber", "3");
  const row = () => page.locator(".thread .row", { hasText: "Sending it tonight" });
  await row().hover();
  await row().getByRole("button", { name: "More" }).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.getByRole("alertdialog").waitFor();
  assert.equal(await focusedName(), "Cancel");
  await page.keyboard.press("Enter");
  assert.equal(await page.getByRole("alertdialog").count(), 0, "Enter on the default cancels");
  assert.equal(await row().count(), 1, "still there");

  await row().hover();
  await row().getByRole("button", { name: "More" }).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  assert.equal(await focusedName(), "Delete");
  await page.keyboard.press("Tab");
  assert.equal(await focusedName(), "Cancel", "Tab stays in the dialog");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await until("the message to go", () => !window.gm.threads["3"].msgs.some((m) => m.text === "Sending it tonight"));
});

test("the reaction picker walks with the arrows and reacts on Enter", async () => {
  await open("JB Bouhier", "1");
  const row = page.locator(".thread .row", { hasText: "Dinner at 7" }).first();
  await row.hover();
  await row.getByRole("button", { name: "React" }).click();
  assert.equal(await focusedName(), "React ❤️");
  await page.keyboard.press("ArrowRight");
  assert.equal(await focusedName(), "React 👍");
  await page.keyboard.press("End");
  assert.equal(await focusedName(), "More reactions", "every emoji is last");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await focusedName(), "React 🙏");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  assert.equal(await focusedName(), "React ❤️", "wraps around");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator(".msg-menu").count(), 0);
});

test("More reactions opens every emoji: search, arrows, Enter reacts", async () => {
  await open("JB Bouhier", "1");
  const row = page.locator(".thread .row", { hasText: "owns the couch" }).first();
  await row.hover();
  await row.getByRole("button", { name: "React" }).click();
  await page.getByRole("menuitem", { name: "More reactions" }).click();
  const searchFocused = () => document.activeElement?.tagName === "EMOJI-PICKER" && document.activeElement.shadowRoot.activeElement?.id === "search";
  await until("the search box to have focus", searchFocused);
  await page.keyboard.type("taco");
  await until("results", () => document.querySelector("emoji-picker").shadowRoot.querySelector("#search-results [role=option]"));
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await until("the picker to close", () => !document.querySelector(".emoji-popup"));

  await row.hover();
  await row.getByRole("button", { name: "React" }).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await until("the search box to have focus", searchFocused);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".emoji-popup").count(), 0);
  assert.equal(await focusedName(), "React", "focus back on React");
});

test("Reply quotes the message above the box and sends it as a reply", async () => {
  await open("Lucía Fernández", "6");
  const row = page.locator(".thread .row", { hasText: "Madrid" }).first();
  await row.hover();
  await row.getByRole("button", { name: "Reply" }).click();
  await page.locator(".replying", { hasText: "Madrid" }).waitFor();
  assert.equal(await state(() => document.activeElement?.tagName), "TEXTAREA", "the box has focus");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".replying").count(), 0, "Escape drops the reply");
  await row.hover();
  await row.getByRole("button", { name: "Reply" }).click();
  await page.keyboard.type("Super");
  await page.keyboard.press("Enter");
  await until("the reply", () => window.gm.threads["6"].msgs.some((m) => m.text === "Super" && m.reply_to && !m.id.startsWith("tmp_")));
  await page.locator(".thread .row", { hasText: "Super" }).locator(".quote", { hasText: "Madrid" }).waitFor();
});

test("a conversation's menu and its confirmation work from the keyboard", async () => {
  await page.locator(".row-wrap", { hasText: "Mei Tanaka" }).hover();
  await page.getByRole("button", { name: "More options for Mei Tanaka" }).click();
  assert.equal(await focusedName(), "Archive");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.getByRole("alertdialog").waitFor();
  assert.equal(await focusedName(), "Cancel");
  await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("alertdialog").count(), 0);
  assert.equal(await focusedName(), "More options for Mei Tanaka", "focus back on ⋮");
});

// ---- Windows and Linux: the UI's own title bar. ?titlebar shows it on any
// platform. ----

async function withTitleBar(size = { width: 1180, height: 760 }) {
  await page.setViewportSize(size);
  await page.goto(`http://${ADDR}/?http&titlebar`);
  await page.getByRole("button", { name: "JB Bouhier" }).first().waitFor();
}

/** Buttons and fields the window buttons sit on top of. Only the part of
 *  each that shows counts: a message scrolled up under the header is cut
 *  off by its list, though its box still reaches there. */
const underWindowButtons = () =>
  state(() => {
    const bar = document.querySelector(".controls").getBoundingClientRect();
    const shown = (e) => {
      let { left, top, right, bottom } = e.getBoundingClientRect();
      for (let a = e.parentElement; a; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.overflowX === "visible" && s.overflowY === "visible") continue;
        const c = a.getBoundingClientRect();
        [left, top, right, bottom] = [Math.max(left, c.left), Math.max(top, c.top), Math.min(right, c.right), Math.min(bottom, c.bottom)];
      }
      return { left, top, right, bottom };
    };
    return [...document.querySelectorAll("button, input, textarea, [role=button]")]
      .filter((e) => !e.closest(".controls"))
      .filter((e) => {
        const r = shown(e);
        return r.right > r.left && r.bottom > r.top && r.left < bar.right && r.right > bar.left && r.top < bar.bottom && r.bottom > bar.top;
      })
      .map((e) => e.getAttribute("aria-label") || e.getAttribute("title") || `${e.tagName}.${e.className}`);
  });

// Regression guard: the window buttons covered a header's own buttons (the
// theme button, the info panel's close) on some screen.
test("title bar: the window buttons sit clear of every screen's buttons", async () => {
  for (const size of [{ width: 1180, height: 760 }, { width: 520, height: 400 }]) {
    await withTitleBar(size);
    const where = `${size.width}px wide`;
    assert.equal(await page.locator(".controls button").count(), 3, `${where}: minimize, maximize, close`);
    assert.equal(await state(() => getComputedStyle(document.documentElement).getPropertyValue("--top-inset").trim()), "32px");
    assert.deepEqual(await underWindowButtons(), [], `${where}: empty window`);
    await open("JB Bouhier", "1");
    assert.deepEqual(await underWindowButtons(), [], `${where}: conversation`);
    await act("info");
    await until("the info panel", () => window.gm.info);
    assert.deepEqual(await underWindowButtons(), [], `${where}: conversation info`);
    await act("info");
    await act("toggle-list");
    await until("the list to hide", () => !window.gm.settings.sidebar_visible);
    assert.deepEqual(await underWindowButtons(), [], `${where}: list hidden`);
    await act("toggle-list");
    for (const screen of ["settings", "new-chat"]) {
      await act(screen);
      await page.waitForTimeout(200);
      assert.deepEqual(await underWindowButtons(), [], `${where}: ${screen}`);
      await page.keyboard.press("Escape");
    }
    await open("Mei Tanaka", "5");
    await page.locator(".photo").first().click();
    await until("the viewer", () => window.gm.viewer);
    assert.deepEqual(await underWindowButtons(), [], `${where}: photo viewer`);
    assert.ok(await page.locator(".controls.over-viewer").isVisible(), `${where}: light buttons over the dark viewer`);
    await page.keyboard.press("Escape");
  }
});

test("title bar: the strip drags the window, its buttons don't", async () => {
  await withTitleBar();
  await open("JB Bouhier", "1");
  const drag = (x, y) =>
    state(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).getPropertyValue("--wails-draggable").trim(), [x, y]);
  assert.equal(await drag(150, 10), "drag", "over the list");
  assert.equal(await drag(700, 10), "drag", "over the conversation");
  const close = await page.getByRole("button", { name: "Close", exact: true }).boundingBox();
  assert.equal(await drag(close.x + close.width / 2, close.y + close.height / 2), "no-drag", "the close button clicks");
});

test("title bar: macOS keeps its own traffic lights", async (t) => {
  if (!(await state(() => /Mac/.test(navigator.platform)))) return t.skip("Windows and Linux always draw it");
  assert.equal(await page.locator(".controls").count(), 0);
  assert.equal(await state(() => getComputedStyle(document.documentElement).getPropertyValue("--top-inset").trim()), "28px");
});

// ---- Files dropped on the window ----

/** What the UI asked Go to send, in order. */
function recordSends() {
  const sends = [];
  page.on("request", (r) => {
    if (!r.url().endsWith("/rpc/Call")) return;
    const [cmd, args] = JSON.parse(r.postData() ?? "[]");
    if (cmd === "send") sends.push(args);
  });
  return sends;
}

const drop = (paths) => state((p) => fetch("/rpc/DropFiles", { method: "POST", body: JSON.stringify([p]) }), paths);
/** The files in the message box, by name. */
const chips = () => page.locator(".composer .attachment").evaluateAll((es) => es.map((e) => e.title.split(/[\\/]/).pop()));

test("dropped files wait in the message box, then go out one message each", async () => {
  const sends = recordSends();
  const a = join(home, "kyoto.jpg");
  const b = join(home, "notes.txt");
  const folder = join(home, "a folder");
  writeFileSync(a, "x");
  writeFileSync(b, "x");
  mkdirSync(folder, { recursive: true });
  await open("JB Bouhier", "1");

  // Through Go, as a real drop: the folder and the repeat are left out.
  await drop([a, folder, b, a]);
  await until("two files in the box", () => window.gm.attachments.length === 2);
  assert.deepEqual(await chips(), ["kyoto.jpg", "notes.txt"]);
  await drop([b]);
  await page.waitForTimeout(300);
  assert.equal((await chips()).length, 2, "a file already there isn't added twice");

  const box = page.getByPlaceholder("RCS message");
  await box.fill("from the trip");
  await box.press("Enter");
  await until("two sends", () => window.gm.attachments.length === 0);
  for (let i = 0; i < 50 && sends.length < 2; i++) await page.waitForTimeout(100);
  assert.deepEqual(
    sends.map((s) => ({ path: s.path, text: s.text })),
    [
      { path: a, text: "from the trip" },
      { path: b, text: "" },
    ],
    "one message per file, the text with the first",
  );
  assert.equal(await page.locator(".composer .attachment").count(), 0, "the box is empty again");
});

test("a dropped file can be taken back out before sending", async () => {
  await open("JB Bouhier", "1");
  await state(() => window.gm.attachFiles(["/x/one.jpg", "C:\\x\\two.pdf"]));
  assert.deepEqual(await chips(), ["one.jpg", "two.pdf"]);
  await page.getByRole("button", { name: "Remove one.jpg" }).click();
  assert.deepEqual(await chips(), ["two.pdf"]);
  assert.deepEqual(await state(() => window.gm.attachments), ["C:\\x\\two.pdf"]);
});

test("files wait for the conversation they were dropped on", async () => {
  await open("JB Bouhier", "1");
  await state(() => window.gm.attachFiles(["/x/one.jpg"]));
  await open("Oliver Bennett", "4");
  assert.equal(await page.locator(".composer .attachment").count(), 0, "not carried to another conversation");
});

test("past the limit, the extra files are left out with a note", async () => {
  await open("JB Bouhier", "1");
  await state(() => window.gm.attachFiles(Array.from({ length: 12 }, (_, i) => `/x/f${i}.jpg`)));
  assert.equal(await page.locator(".composer .attachment").count(), 10);
  assert.match(await page.getByRole("status").textContent(), /2 left out/);
});

test("the pane shows where files will go while they hover it", async () => {
  await open("JB Bouhier", "1");
  const pane = page.locator(".thread");
  assert.equal(await pane.getAttribute("data-file-drop-target"), "", "the conversation takes drops");
  assert.equal(await page.locator(".thread .drop").isVisible(), false, "hidden until files hover");
  // Wails adds this class while files hover a drop target.
  await pane.evaluate((e) => e.classList.add("file-drop-target-active"));
  assert.ok(await page.getByText("Drop to attach for JB Bouhier").isVisible());
  await pane.evaluate((e) => e.classList.remove("file-drop-target-active"));
  assert.equal(await page.locator(".thread .drop").isVisible(), false);
});

test("a drop with nowhere to go says why", async () => {
  await act("settings");
  await until("settings", () => window.gm.settingsOpen);
  await state(() => window.gm.attachFiles(["/x/one.jpg"]));
  assert.match(await page.getByRole("status").textContent(), /Open a conversation/);
  await page.keyboard.press("Escape");

  await open("JB Bouhier", "1");
  await state(() => (window.gm.current.read_only = true));
  assert.equal(await page.locator(".thread").getAttribute("data-file-drop-target"), null, "a read-only chat takes no drops");
  await state(() => window.gm.attachFiles(["/x/one.jpg"]));
  assert.match(await page.getByRole("status").textContent(), /can't reply/);
  assert.equal(await state(() => window.gm.attachments.length), 0);
});

test("dropped pictures and videos show a preview, other files their name", async () => {
  const fixtures = new URL("./fixtures/", import.meta.url).pathname;
  const photo = join(home, "kevin.png");
  const video = join(home, "clip.webm");
  const doc = join(home, "boarding pass.pdf");
  const broken = join(home, "not really.jpg");
  copyFileSync(new URL("../../build/appicon.png", import.meta.url).pathname, photo);
  copyFileSync(join(fixtures, "clip.webm"), video);
  writeFileSync(doc, "%PDF");
  writeFileSync(broken, "not a picture");
  await open("JB Bouhier", "1");
  await drop([photo, video, doc, broken]);
  await until("four files in the box", () => window.gm.attachments.length === 4);

  const img = page.locator(".composer .attachment.image img");
  await until("the picture to load", () => document.querySelector(".composer .attachment.image img")?.naturalWidth > 0);
  assert.equal(await img.count(), 1, "the picture shows as a picture");
  await until("the video's first frame", () => document.querySelector(".composer .attachment.video video")?.videoWidth > 0);
  assert.ok(await page.locator(".composer .attachment.video .play").isVisible(), "a video is marked as one");
  // The PDF, and the .jpg that isn't a picture, show their names.
  await until("the broken picture to fall back to its name", () => document.querySelectorAll(".composer .attachment.file").length === 2);
  assert.deepEqual(await page.locator(".composer .attachment.file .name").allTextContents(), ["boarding pass.pdf", "not really.jpg"]);
  // Every preview has its own way out.
  assert.equal(await page.locator(".composer .attachment .remove").count(), 4);
});

test("only attached files can be previewed", async () => {
  const secret = join(home, "secret.txt");
  writeFileSync(secret, "secret");
  const status = await state((p) => fetch(`/attachment?path=${encodeURIComponent(p)}`).then((r) => r.status), secret);
  assert.equal(status, 404);
});
