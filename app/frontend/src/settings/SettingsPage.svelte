<script lang="ts">
  import { app, zoomStep } from "../lib/app.svelte";
  import { isMac, keys } from "../lib/platform";
  import { Go } from "../lib/go";
  import { THEMES } from "../theme/themes";
  import { SOUNDS } from "../lib/sounds";
  import Icon from "../ui/Icon.svelte";

  const s = $derived(app.settings);


  function set<K extends keyof typeof app.settings>(key: K, value: (typeof app.settings)[K]) {
    app.settings[key] = value;
    app.saveSettings();
  }

  /** A setting that changes the colors: crossfades to them. */
  function restyle<K extends "mode" | "theme" | "background">(key: K, value: (typeof app.settings)[K]) {
    if (app.settings[key] === value) return;
    app.restyle(() => set(key, value));
  }

  function back() {
    app.settingsOpen = false;
    app.confirmUnpair = false;
  }

  /** Whether banners can show; off in System Settings is the usual reason
   *  none appear. */
  let notifyStatus = $state("allowed");
  $effect(() => {
    void Go.NotificationStatus().then((v) => (notifyStatus = v), () => {});
  });

  /** The chosen sound and a banner, as a message would bring them. */
  async function testSound() {
    const played = await Go.PlaySound(s.received_sound).catch(() => false);
    void Go.Notify("GoMessages", "This is how new messages sound.", !played);
  }

  /** Picking a sound plays it. */
  function pick(key: "received_sound" | "sent_sound", id: string) {
    set(key, id);
    if (id) void Go.PlaySound(id).catch(() => {});
  }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && back()} />

<section class="page">
  <header class="drag">
    <button class="icon-button" title="Back  Esc" onclick={back}><Icon name="arrow-left" size={19} /></button>
    <h1>Settings</h1>
  </header>
  <div class="scroll">
    <div class="column">
      <h2>Appearance</h2>
      <div class="card glass">
        <div class="row">
          <div><div>Mode</div><div class="hint">Every theme has a light and a dark side.</div></div>
          <div class="segmented" role="radiogroup" aria-label="Mode">
            {#each [["system", "System"], ["light", "Light"], ["dark", "Dark"]] as [value, label] (value)}
              <button class:on={s.mode === value} role="radio" aria-checked={s.mode === value} onclick={() => restyle("mode", value)}>{label}</button>
            {/each}
          </div>
        </div>
        <div class="row">
          <div><div>Theme</div><div class="hint">Colors for both sides.</div></div>
          <div class="swatches" role="radiogroup" aria-label="Theme">
            {#each THEMES as t (t.id)}
              <button
                class="swatch"
                class:on={app.theme === t.id}
                role="radio"
                aria-checked={app.theme === t.id}
                aria-label={t.name}
                title={t.credit ? `${t.name}: ${t.credit}` : t.name}
                style:--light={t.light.accent}
                style:--dark={t.dark.accent}
                onclick={() => restyle("theme", t.id)}>
                <span class="dot"></span>
                <span class="name">{t.name}</span>
              </button>
            {/each}
          </div>
        </div>
        <div class="row">
          <div><div>Background</div><div class="hint">The theme's gradient, or plain color.</div></div>
          <div class="segmented" role="radiogroup" aria-label="Background">
            {#each [["gradient", "Gradient"], ["solid", "Solid"]] as [value, label] (value)}
              <button class:on={(s.background || "gradient") === value} role="radio" aria-checked={(s.background || "gradient") === value} onclick={() => restyle("background", value)}>{label}</button>
            {/each}
          </div>
        </div>
        <div class="row">
          <div>
            <div>Transparency</div>
            <div class="hint">
              {app.blurSupported ? "Shows what's behind the window, blurred." : "Fades the theme's background."}
            </div>
          </div>
          <div class="slider">
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              aria-label="Transparency"
              value={s.transparency}
              oninput={(e) => set("transparency", Number(e.currentTarget.value))} />
            <span>{Math.round(s.transparency)}%</span>
          </div>
        </div>
        <div class="row">
          <div><div>Text size</div><div class="hint">{keys("Also ⌘+ / ⌘− / ⌘0.")}</div></div>
          <div class="zoom">
            <button class="secondary" onclick={() => app.setZoom(zoomStep(s.zoom, false))}>−</button>
            <span>{Math.round(s.zoom * 100)}%</span>
            <button class="secondary" onclick={() => app.setZoom(zoomStep(s.zoom, true))}>+</button>
            <button class="secondary" title="Reset" onclick={() => app.setZoom(1)}>↺</button>
          </div>
        </div>
      </div>

      <h2>Notifications</h2>
      <div class="card glass">
        <div class="row">
          <div><div>Desktop notifications</div><div class="hint">Show a banner when a message arrives.</div></div>
          <button class="switch" class:on={s.notifications} aria-label="Desktop notifications" onclick={() => set("notifications", !s.notifications)}></button>
        </div>
        {#if s.notifications && notifyStatus !== "allowed"}
          <div class="row notice" role="note">
            <div class="hint">
              {#if notifyStatus === "denied"}
                Banners are turned off for GoMessages{isMac ? " in System Settings › Notifications › GoMessages" : " in your system's settings"}. Turn on
                Allow notifications{isMac ? " and Play sound for notifications" : ""} there.
              {:else}
                Banners can't show from this build: run the installed app. The sound still plays.
              {/if}
            </div>
          </div>
        {/if}
        <div class="row" class:disabled={!s.notifications}>
          <div><div>Show message preview</div><div class="hint">Include the sender's text in the banner.</div></div>
          <button class="switch" class:on={s.notification_preview} aria-label="Show message preview" onclick={() => set("notification_preview", !s.notification_preview)}></button>
        </div>
        <div class="row">
          <div><div>Notification sound</div><div class="hint">Play a sound for new messages.</div></div>
          <div class="pair">
            <button class="secondary small" onclick={testSound}>Test</button>
            <button class="switch" class:on={s.notification_sound} aria-label="Notification sound" onclick={() => set("notification_sound", !s.notification_sound)}></button>
          </div>
        </div>
        <div class="row" class:disabled={!s.notification_sound}>
          <div><div>Incoming message sound</div><div class="hint">Android's notification sounds.</div></div>
          <select class="sound" aria-label="Incoming message sound" value={s.received_sound} onchange={(e) => pick("received_sound", e.currentTarget.value)}>
            {#each SOUNDS as snd (snd.id)}<option value={snd.id}>{snd.label}</option>{/each}
          </select>
        </div>
        <div class="row">
          <div><div>Sent message sound</div><div class="hint">Plays when the phone has your message.</div></div>
          <select class="sound" aria-label="Sent message sound" value={s.sent_sound} onchange={(e) => pick("sent_sound", e.currentTarget.value)}>
            <option value="">None</option>
            {#each SOUNDS as snd (snd.id)}<option value={snd.id}>{snd.label}</option>{/each}
          </select>
        </div>
      </div>

      <h2>Chats</h2>
      <div class="card glass">
        <div class="row">
          <div><div>Enter key sends</div><div class="hint">{keys("Off: Enter adds a new line and ⌘Enter sends.")}</div></div>
          <button class="switch" class:on={s.enter_sends} aria-label="Enter key sends" onclick={() => set("enter_sends", !s.enter_sends)}></button>
        </div>
        <div class="row">
          <div><div>Send typing indicators</div><div class="hint">Let people see when you're typing (RCS).</div></div>
          <button class="switch" class:on={s.send_typing} aria-label="Send typing indicators" onclick={() => set("send_typing", !s.send_typing)}></button>
        </div>
        <div class="row">
          <div>
            <div>Link previews</div>
            <div class="hint">Show a link's title and picture. Fetching it tells the site you got the link.</div>
          </div>
          <div class="segmented" role="radiogroup" aria-label="Link previews">
            {#each [["contacts", "Contacts"], ["everyone", "Everyone"], ["off", "Off"]] as [value, label] (value)}
              <button class:on={(s.link_previews || "contacts") === value} role="radio" aria-checked={(s.link_previews || "contacts") === value} onclick={() => set("link_previews", value)}>{label}</button>
            {/each}
          </div>
        </div>
      </div>

      <h2>Account</h2>
      <div class="card glass">
        <div class="row">
          <div>
            <div>{app.account ? `Paired with ${app.account}` : "Paired with your phone"}</div>
            <div class="hint">Messages sync through your phone. It needs to stay online.</div>
          </div>
          {#if app.confirmUnpair}
            <div class="pair">
              <button class="secondary" onclick={() => (app.confirmUnpair = false)}>Cancel</button>
              <button class="secondary danger" onclick={() => app.logout()}>Unpair</button>
            </div>
          {:else}
            <button class="secondary" onclick={() => (app.confirmUnpair = true)}>Unpair…</button>
          {/if}
        </div>
      </div>
    </div>
  </div>
</section>

<style>
  .page {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    background: var(--pane);
  }
  header {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: calc(var(--top-inset) + 12px) 16px 10px 12px;
    border-bottom: 1px solid var(--divider);
  }
  h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 400;
  }
  .scroll {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
  }
  .column {
    width: min(600px, calc(100% - 48px));
    margin: 0 auto 24px;
  }
  h2 {
    margin: 22px 0 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent);
  }
  .card {
    background: var(--sidebar);
    border-radius: 14px;
    padding: 2px 14px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    min-height: 56px;
    padding: 6px 0;
  }
  .row + .row {
    border-top: 1px solid var(--divider);
  }
  .row.disabled {
    opacity: 0.5;
  }
  .row.notice .hint {
    color: var(--danger);
    margin-top: 0;
  }
  .hint {
    font-size: 12px;
    color: var(--subtle);
    margin-top: 2px;
  }
  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .swatch {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    width: 56px;
    padding: 6px 0 4px;
    border-radius: var(--row-radius);
    font-size: 12px;
    color: var(--subtle);
  }
  .swatch:hover {
    background: var(--hover);
  }
  /* The theme's accent on its light and dark sides. */
  .dot {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--light) 50%, var(--dark) 50%);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text) 18%, transparent);
  }
  .swatch.on .dot {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
  .swatch.on .name {
    color: var(--text);
    font-weight: 600;
  }
  .slider {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    max-width: 100%;
  }
  .slider input {
    width: 180px;
    min-width: 0;
    flex-shrink: 1;
    accent-color: var(--accent);
    cursor: pointer;
  }
  .slider span {
    min-width: 40px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .segmented {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
  }
  .segmented button {
    padding: 7px 14px;
    border-radius: 18px;
  }
  .segmented button.on {
    background: var(--selected);
  }
  .zoom,
  .sound {
    min-width: 130px;
    padding: 6px 28px 6px 12px;
    border-radius: 10px;
    border: 1px solid var(--divider);
    background: var(--bg) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 10px center;
    color: var(--text);
    font: inherit;
    font-size: 13px;
    appearance: none;
    -webkit-appearance: none;
    cursor: pointer;
  }
  .sound:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .pair {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .zoom span {
    min-width: 46px;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  .danger {
    color: var(--danger);
  }
</style>
