// Unit tests for how media shows in the thread: which files are pictures,
// videos or voice messages, their labels, and the voice waveform. Run with
// `just unit`, or `bun test ./test` from frontend/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDuration, formatSize, isAudio, isImage, isVideo, isVisual, mediaLabel, type Media } from "../src/lib/types.ts";
import { BARS, FLAT, SPEEDS, nextSpeed, peaks } from "../src/media/audio.ts";

const md = (mime: string, name = ""): Media => ({ id: "m", key: "", mime, name, size: 0 });

// Regression: an RCS video showed as its generated file name, with no preview.
test("videos are pictures in the thread, not files", () => {
  for (const mime of ["video/mp4", "VIDEO/MP4; codecs=avc1", "video/3gpp", "video/quicktime"]) {
    assert.ok(isVideo(md(mime)), mime);
    assert.ok(isVisual(md(mime)), mime);
    assert.ok(!isImage(md(mime)), mime);
  }
});

// Regression: an RCS voice message showed as its generated .m4a name.
test("voice messages are audio", () => {
  for (const mime of ["audio/mp4", "audio/aac", "audio/amr", "audio/mpeg"]) {
    assert.ok(isAudio(md(mime)), mime);
    assert.ok(!isVisual(md(mime)), mime);
  }
  assert.ok(!isAudio(md("application/pdf")));
  assert.ok(!isAudio(md("")));
});

test("reply quotes name the media", () => {
  assert.equal(mediaLabel([md("image/jpeg")]), "📷 Photo");
  assert.equal(mediaLabel([md("video/mp4")]), "🎥 Video");
  assert.equal(mediaLabel([md("audio/mp4")]), "🎤 Voice message");
  assert.equal(mediaLabel([md("application/pdf", "boarding pass.pdf")]), "📎 boarding pass.pdf");
  assert.equal(mediaLabel([]), "Message");
  assert.equal(mediaLabel(null), "Message");
});

test("sizes and lengths read like the phone's", () => {
  assert.equal(formatSize(0), "");
  assert.equal(formatSize(512), "512 B");
  assert.equal(formatSize(34_574), "35 KB");
  assert.equal(formatSize(1_500_000), "1.5 MB");
  assert.equal(formatSize(12_400_000), "12 MB");
  assert.equal(formatDuration(0), "0:00");
  assert.equal(formatDuration(8.4), "0:08");
  assert.equal(formatDuration(65), "1:05");
  assert.equal(formatDuration(3723), "1:02:03");
  assert.equal(formatDuration(Infinity), "");
  assert.equal(formatDuration(NaN), "");
});

test("the waveform has one bar per slice, loudest at full height", () => {
  // Quiet first half, loud second half.
  const s = new Float32Array(8000);
  for (let i = 0; i < s.length; i++) s[i] = Math.sin(i / 5) * (i < 4000 ? 0.1 : 0.8);
  const bars = peaks(s);
  assert.equal(bars.length, BARS);
  assert.equal(Math.max(...bars), 1);
  assert.ok(bars[0] < 0.2, `quiet start: ${bars[0]}`);
  assert.ok(bars[BARS - 1] > 0.9, `loud end: ${bars[BARS - 1]}`);
  assert.ok(bars.every((b) => b > 0 && b <= 1));
});

test("silence and empty audio draw a flat waveform, never holes", () => {
  assert.deepEqual(peaks(new Float32Array(1000)), FLAT);
  assert.deepEqual(peaks(new Float32Array(0)), FLAT);
  // Fewer samples than bars still gives every bar.
  assert.equal(peaks(new Float32Array([0.5, -0.5, 0.1]), BARS).length, BARS);
});

test("the speed button cycles 1×, 1.5×, 2×", () => {
  assert.deepEqual([...SPEEDS], [1, 1.5, 2]);
  assert.equal(nextSpeed(1), 1.5);
  assert.equal(nextSpeed(1.5), 2);
  assert.equal(nextSpeed(2), 1);
  assert.equal(nextSpeed(0.75), 1);
});
