<script lang="ts">
  import { app } from "../lib/app.svelte";
  import { FLAT, nextSpeed, waveform, type Waveform } from "../lib/audio";
  import { Go } from "../lib/go";
  import { formatDuration, formatSize, mediaURL, type Media } from "../lib/types";
  import Icon from "./Icon.svelte";

  /** id is the message id and the audio's index in it: one player plays at
   *  a time across the app. */
  let { md, id }: { md: Media; id: string } = $props();

  // Voice messages are small: fetched on sight, so the waveform and the
  // length are there before the first play. A large audio file waits for one.
  const AUTO_MAX = 5_000_000;

  let audio = $state<HTMLAudioElement>();
  let wave = $state<Waveform | null | undefined>(undefined);
  let playing = $state(false);
  let started = $state(false);
  let time = $state(0);
  let metaDuration = $state(0);
  let broken = $state(false);
  let wantPlay = $state(false);

  const s = $derived(!md.size || md.size <= AUTO_MAX ? app.mediaState(md.id, md.key, md.mime) : app.media[md.id]);
  const url = $derived(s?.state === "ready" ? mediaURL(s.path) : null);
  const failed = $derived(s?.state === "failed");
  const loading = $derived(wantPlay && !url && !failed);
  const duration = $derived(wave?.duration || metaDuration);
  const bars = $derived(wave?.bars ?? FLAT);
  const progress = $derived(duration ? Math.min(time / duration, 1) : 0);
  const shownTime = $derived(formatDuration(started ? time : duration) || formatSize(md.size));

  // The waveform, once the file is in.
  $effect(() => {
    if (!url) return;
    let live = true;
    void waveform(url).then((w) => {
      if (live) wave = w;
    });
    return () => {
      live = false;
    };
  });

  // A play pressed before the file was in starts once it is.
  $effect(() => {
    if (wantPlay && url && audio) {
      wantPlay = false;
      void play();
    }
  });

  // Another voice message started: this one stops.
  $effect(() => {
    if (app.playing !== id && playing) audio?.pause();
  });

  $effect(() => {
    if (audio) audio.playbackRate = app.voiceRate;
  });

  // The position moves smoothly while playing (timeupdate only fires a few
  // times a second).
  $effect(() => {
    if (!playing || !audio) return;
    const el = audio;
    let frame = requestAnimationFrame(function tick() {
      time = el.currentTime;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  });

  async function play() {
    if (!audio) return;
    app.playing = id;
    try {
      await audio.play();
    } catch {
      // Interrupted by a pause, or the format can't play: onerror says which.
    }
  }

  function toggle() {
    if (!url) {
      // Not fetched yet (large file), or still coming: play when it's in.
      app.mediaState(md.id, md.key, md.mime);
      wantPlay = !wantPlay;
      return;
    }
    if (playing) audio?.pause();
    else void play();
  }

  function seekTo(ratio: number) {
    if (!audio || !duration) return;
    const t = Math.min(Math.max(ratio, 0), 1) * duration;
    audio.currentTime = t;
    time = t;
    started = true;
  }

  let scrubbing = false;
  function pointerAt(e: PointerEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    seekTo((e.clientX - r.left) / r.width);
  }

  function onKey(e: KeyboardEvent) {
    if (!duration) return;
    const step = e.shiftKey ? 15 : 5;
    if (e.key === "ArrowLeft") seekTo((time - step) / duration);
    else if (e.key === "ArrowRight") seekTo((time + step) / duration);
    else if (e.key === "Home") seekTo(0);
    else if (e.key === "End") seekTo(1);
    else if (e.key === " " || e.key === "Enter") toggle();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  async function openOutside() {
    if (s?.state === "ready") await Go.OpenPath(s.path);
    else {
      app.mediaState(md.id, md.key, md.mime);
      app.showToast("Downloading…");
    }
  }
</script>

{#if broken || failed}
  <!-- The web view can't play it (AMR from old MMS, say) or it didn't
       download: open it in another app. -->
  <button class="file" onclick={openOutside}>
    <Icon name="file" />
    <span>Voice message{md.size ? ` · ${formatSize(md.size)}` : ""}</span>
    <span class="open subtle small">{failed ? "Unavailable" : "Open"}</span>
  </button>
{:else}
  <div class="voice" class:playing role="group" aria-label="Voice message{duration ? `, ${formatDuration(duration)}` : ''}">
    <button class="toggle" onclick={toggle} aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause" : "Play"}>
      {#if loading}
        <span class="spinner small-spinner"></span>
      {:else}
        <Icon name={playing ? "pause" : "play"} size={16} />
      {/if}
    </button>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      class="wave"
      role="slider"
      tabindex="0"
      aria-label="Position"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={formatDuration(time)}
      onkeydown={onKey}
      onpointerdown={(e) => {
        if (e.button !== 0) return;
        scrubbing = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        pointerAt(e);
      }}
      onpointermove={(e) => scrubbing && pointerAt(e)}
      onpointerup={() => (scrubbing = false)}
      onpointercancel={() => (scrubbing = false)}>
      {#each bars as h, i (i)}
        <span class="bar" class:played={(i + 0.5) / bars.length <= progress} style:height="{Math.round(h * 100)}%"></span>
      {/each}
    </div>
    <div class="side">
      <span class="time small">{shownTime}</span>
      {#if started}
        <button class="speed small" title="Playback speed" onclick={() => (app.voiceRate = nextSpeed(app.voiceRate))}
          >{app.voiceRate}×</button>
      {/if}
    </div>
    <audio
      bind:this={audio}
      src={url}
      preload="metadata"
      onloadedmetadata={() => {
        if (audio && Number.isFinite(audio.duration)) metaDuration = audio.duration;
      }}
      onplay={() => {
        playing = true;
        started = true;
        app.playing = id;
      }}
      onpause={() => {
        playing = false;
        if (audio) time = audio.currentTime;
        if (app.playing === id) app.playing = null;
      }}
      onended={() => {
        playing = false;
        started = false;
        time = 0;
        if (app.playing === id) app.playing = null;
      }}
      onerror={() => {
        if (url) broken = true;
      }}></audio>
  </div>
{/if}

<style>
  .voice {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 14px 8px 8px;
    width: 280px;
    max-width: 100%;
    box-sizing: border-box;
    cursor: default;
    user-select: none;
    -webkit-user-select: none;
  }
  .toggle {
    flex: none;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, currentColor 14%, transparent);
    color: inherit;
  }
  .toggle:hover {
    background: color-mix(in srgb, currentColor 22%, transparent);
  }
  .toggle :global(svg) {
    fill: currentColor;
    stroke-width: 1.5;
  }
  .toggle:not(:has(.spinner)) :global(svg polygon) {
    transform: translateX(1px);
  }
  .small-spinner {
    width: 16px;
    height: 16px;
    border-width: 2px;
  }
  .wave {
    flex: 1;
    min-width: 0;
    height: 30px;
    display: flex;
    align-items: center;
    gap: 2px;
    cursor: pointer;
    touch-action: none;
    border-radius: 4px;
  }
  .wave:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .bar {
    flex: 1;
    min-height: 3px;
    border-radius: 2px;
    background: currentColor;
    opacity: 0.32;
    transition: opacity 0.1s linear;
  }
  .bar.played {
    opacity: 1;
  }
  .side {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
    min-width: 34px;
  }
  .time {
    font-variant-numeric: tabular-nums;
    opacity: 0.8;
  }
  .speed {
    padding: 0 6px;
    border-radius: 8px;
    line-height: 16px;
    font-weight: 600;
    background: color-mix(in srgb, currentColor 14%, transparent);
    color: inherit;
    font-variant-numeric: tabular-nums;
  }
  audio {
    display: none;
  }
  .file {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    min-width: 200px;
    text-align: left;
  }
  .open {
    margin-left: auto;
    padding-left: 12px;
  }
</style>
