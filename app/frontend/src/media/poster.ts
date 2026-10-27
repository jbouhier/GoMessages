// A video's first frame as a picture, for videos the phone sent without a
// usable thumbnail. Drawn once per file from a hidden <video>: more
// dependable than asking each web view to paint a paused video's frame.

const MAX_WIDTH = 640;
const cache = new Map<string, Promise<string | null>>();

/** A data: URL of the frame at about 0.1 s, or null when the web view can't
 *  decode the video. */
export function poster(url: string): Promise<string | null> {
  let p = cache.get(url);
  if (!p) {
    p = grab(url);
    cache.set(url, p);
  }
  return p;
}

function grab(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    let settled = false;
    const done = (r: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      v.removeAttribute("src");
      v.load(); // lets the web view drop the decoder
      resolve(r);
    };
    const timer = window.setTimeout(() => done(null), 15000);
    v.onloadeddata = () => {
      // A frame in, past a black first frame.
      v.currentTime = Math.min(0.1, (v.duration || 0.2) / 2);
    };
    v.onseeked = () => {
      try {
        const w = Math.min(MAX_WIDTH, v.videoWidth);
        const h = Math.round((v.videoHeight * w) / v.videoWidth);
        if (!w || !h) return done(null);
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        c.getContext("2d")!.drawImage(v, 0, 0, w, h);
        done(c.toDataURL("image/jpeg", 0.8));
      } catch {
        done(null);
      }
    };
    v.onerror = () => done(null);
    v.src = url;
  });
}
