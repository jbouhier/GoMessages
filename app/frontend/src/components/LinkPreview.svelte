<script lang="ts">
  // A link's card inside its bubble, like the phone's: the page's picture,
  // site, title and description. A small or square picture (a logo, an
  // avatar) sits beside the text instead of stretched across the top.
  import { openURL } from "../lib/go";
  import { mediaURL, type LinkPreview } from "../lib/types";

  /** alone: the message is just the link, so no text follows the card. */
  let { href, preview: p, alone = false }: { href: string; preview: LinkPreview; alone?: boolean } = $props();

  let imageFailed = $state(false);
  let compact = $state(false);

  $effect(() => {
    void p.image;
    imageFailed = false;
    compact = false;
  });

  function open(e: MouseEvent) {
    // The web view must never navigate away from the app.
    e.preventDefault();
    openURL(href);
  }
</script>

<a class="lp" class:compact class:alone {href} title={href} rel="noreferrer" draggable="false" onclick={open}>
  {#if p.image && !imageFailed}
    <img
      class="hero"
      src={mediaURL(p.image)}
      alt=""
      draggable="false"
      onload={(e) => {
        const img = e.currentTarget as HTMLImageElement;
        compact = img.naturalWidth < 400 || img.naturalWidth / img.naturalHeight < 1.2;
      }}
      onerror={() => (imageFailed = true)} />
  {/if}
  <span class="body">
    <span class="site">
      {#if p.icon}<img class="fav" src={mediaURL(p.icon)} alt="" draggable="false" />{/if}
      <span>{p.site}</span>
    </span>
    <span class="title">{p.title}</span>
    {#if p.description}<span class="desc">{p.description}</span>{/if}
  </span>
</a>

<style>
  .lp {
    display: flex;
    flex-direction: column;
    /* Fills the bubble: as wide as its text, never narrower than this. The
       page's own text wraps to that instead of widening the bubble. */
    min-width: min(320px, 62cqw);
    contain: inline-size;
    box-sizing: border-box;
    color: inherit;
    text-decoration: none;
    cursor: pointer;
    background: color-mix(in srgb, currentColor 5%, transparent);
    border-bottom: 1px solid color-mix(in srgb, currentColor 10%, transparent);
  }
  .lp.alone {
    border-bottom: none;
  }
  .lp:hover .title {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .hero {
    display: block;
    width: 100%;
    aspect-ratio: 1.91 / 1;
    max-height: 220px;
    object-fit: cover;
    background: var(--composer);
  }
  .compact {
    flex-direction: row-reverse;
    align-items: flex-start;
  }
  .compact .hero {
    flex: none;
    width: 64px;
    height: 64px;
    aspect-ratio: 1;
    margin: 10px 12px 10px 0;
    border-radius: 8px;
  }
  .body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 9px 14px 11px;
  }
  .site {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    opacity: 0.75;
    min-width: 0;
  }
  .site span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .fav {
    flex: none;
    width: 14px;
    height: 14px;
    border-radius: 3px;
    object-fit: contain;
  }
  .title {
    font-weight: 600;
    line-height: 1.3;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .desc {
    font-size: 13px;
    line-height: 1.35;
    opacity: 0.75;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
</style>
