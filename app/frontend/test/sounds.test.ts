// The sounds Settings lists are the files Go plays, and the defaults are
// among them. Run with `just unit`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { DEFAULT_RECEIVED, DEFAULT_SENT, RECEIVED_SOUNDS, SENT_SOUNDS, SOUNDS, SYSTEM } from "../src/lib/sounds.ts";

test("every listed sound has its file, and every file is listed", () => {
  const files = readdirSync(new URL("../../assets/sounds", import.meta.url))
    .filter((f) => f.endsWith(".wav"))
    .map((f) => f.slice(0, -4))
    .sort();
  assert.deepEqual(SOUNDS.map((s) => s.id).sort(), files);
  assert.equal(DEFAULT_RECEIVED, "tethys");
  assert.equal(DEFAULT_SENT, "", "no sent sound by default");
  assert.ok(files.includes(DEFAULT_RECEIVED));
});

test("incoming offers the system's sound, sent offers none, never the other way", () => {
  assert.equal(RECEIVED_SOUNDS[0].id, SYSTEM);
  assert.equal(SENT_SOUNDS[0].id, "");
  assert.ok(!SENT_SOUNDS.some((s) => s.id === SYSTEM));
  assert.ok(!RECEIVED_SOUNDS.some((s) => s.id === ""));
});
