<script lang="ts">
  // A sound menu that plays what you're about to pick: rest the pointer on a
  // sound for a moment, or move to it with the arrow keys, and it plays. The
  // system's own menu (<select>) can't do this: it draws outside the page and
  // never says which option the pointer is over.
  import { anchored, popup, type Anchor } from "../lib/popup";
  import Icon from "../ui/Icon.svelte";
  import type { Sound } from "../lib/sounds";

  let {
    label,
    value,
    options,
    onpick,
    onpreview,
    onstop,
  }: {
    /** What the menu sets, for screen readers ("Incoming message sound"). */
    label: string;
    value: string;
    options: Sound[];
    onpick: (id: string) => void;
    /** Play a sound; "" (None) stops whatever plays. */
    onpreview: (id: string) => void;
    onstop: () => void;
  } = $props();

  // Long enough that sweeping the pointer to "Titan" doesn't play every
  // sound on the way, short enough to feel immediate.
  const HOVER_MS = 200;
  const KEY_MS = 120;

  let button = $state<HTMLButtonElement>();
  let anchor = $state<Anchor | null>(null);
  let timer = 0;
  /** The sound last played from this menu: clicking it doesn't play twice. */
  let heard = "";
  /** The first focus on open is the menu placing itself, not a choice. */
  let settled = false;
  /** Focus following the pointer: the hover's own delay applies. */
  let byPointer = false;

  const current = $derived(options.find((o) => o.id === value) ?? options[0]);

  function open() {
    if (!button) return;
    const r = button.getBoundingClientRect();
    heard = "";
    settled = false;
    anchor = { rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, align: "end" };
    // Focus lands on the current sound as the menu opens; from then on,
    // focus moving is the person choosing.
    requestAnimationFrame(() => (settled = true));
  }

  function close() {
    window.clearTimeout(timer);
    if (anchor) onstop();
    anchor = null;
  }

  function preview(id: string, delay: number) {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      heard = id;
      onpreview(id);
    }, delay);
  }

  /** Moves the menu to <body>: the settings card's glass (backdrop-filter)
   *  would otherwise trap a fixed menu inside it, under the rows below. */
  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }

  function pick(id: string) {
    window.clearTimeout(timer);
    onpick(id);
    // Heard it already on the way here: don't play it again. A quick click
    // that never rested on it still plays once.
    if (heard !== id && id) onpreview(id);
    heard = id;
    anchor = null;
  }
</script>

<button
  bind:this={button}
  class="sound-select"
  aria-label={label}
  aria-haspopup="listbox"
  aria-expanded={!!anchor}
  onclick={() => (anchor ? close() : open())}>
  <span>{current?.label}</span>
  <Icon name="chevron-down" size={14} />
</button>

{#if anchor}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="scrim" use:portal onclick={close}></div>
  <div class="menu sound-menu" use:portal role="listbox" tabindex="-1" aria-label={label} use:anchored={anchor} use:popup={{ onclose: close }}>
    {#each options as o (o.id)}
      <button
        class="item"
        role="option"
        aria-selected={o.id === value}
        data-autofocus={o.id === value ? "" : undefined}
        onpointerenter={(e) => {
          // The pointer and the arrow keys share one highlight, like a
          // system menu: ↓ goes on from where the pointer is.
          byPointer = true;
          (e.currentTarget as HTMLElement).focus({ preventScroll: true });
          byPointer = false;
          preview(o.id, HOVER_MS);
        }}
        onpointerleave={() => window.clearTimeout(timer)}
        onfocus={() => settled && !byPointer && preview(o.id, KEY_MS)}
        onclick={() => pick(o.id)}>
        <span class="check">{#if o.id === value}<Icon name="receipt-one" size={14} />{/if}</span>
        <span>{o.label}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .sound-select {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-width: 150px;
    padding: 6px 10px 6px 12px;
    border-radius: 10px;
    border: 1px solid var(--divider);
    background: var(--bg);
    color: var(--text);
    font-size: 13px;
  }
  .sound-select:hover {
    background: var(--hover);
  }
  .sound-select[aria-expanded="true"] {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 49;
  }
  .sound-menu {
    min-width: 180px;
    max-height: min(420px, calc(100vh - 32px));
    overflow-y: auto;
  }
  .sound-menu .item {
    padding: 6px 10px;
    font-size: 13px;
  }
  /* One highlight for pointer and keys: the focused item. */
  .sound-menu .item:focus {
    background: var(--hover);
    outline: none;
  }
  .sound-menu .item[aria-selected="true"] {
    font-weight: 600;
  }
  .check {
    width: 14px;
    display: inline-grid;
    place-items: center;
    color: var(--accent);
  }
</style>
