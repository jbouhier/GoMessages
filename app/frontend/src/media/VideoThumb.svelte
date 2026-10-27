<script lang="ts">
  // The picture for a video in the thread and the info panel: the phone's
  // thumbnail, or else the video's own first frame. Many RCS videos come
  // without a thumbnail (or with one that won't download or decode), and
  // a tile with only a play button looks broken.
  import { app } from "../lib/app.svelte";
  import { mediaURL, type Media } from "../lib/types";
  import { poster } from "./poster";

  let { md }: { md: Media } = $props();

  // Fetched for its first frame up to this size; a bigger one waits for a
  // click, like any video.
  const FRAME_MAX = 30_000_000;

  let thumbBroken = $state(false);
  let frame = $state<string | null>(null);

  const thumb = $derived(app.thumbState(md));
  const needFrame = $derived(!md.thumb_id || thumb?.state === "failed" || thumbBroken);
  const full = $derived(
    needFrame && (!md.size || md.size <= FRAME_MAX) ? app.mediaState(md.id, md.key, md.mime) : app.media[md.id],
  );

  $effect(() => {
    if (!needFrame || full?.state !== "ready") return;
    let live = true;
    void poster(mediaURL(full.path)).then((f) => {
      if (live) frame = f;
    });
    return () => {
      live = false;
    };
  });

  const loading = $derived(
    (!needFrame && thumb?.state === "loading") || (needFrame && full?.state === "loading" && !frame),
  );
</script>

{#if thumb?.state === "ready" && !thumbBroken}
  <img src={mediaURL(thumb.path)} alt="" draggable="false" onerror={() => (thumbBroken = true)} />
{:else if frame}
  <img src={frame} alt="" draggable="false" />
{:else if loading}
  <div class="spinner"></div>
{/if}
