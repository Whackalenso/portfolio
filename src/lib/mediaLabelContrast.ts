/**
 * Choose light or dark overlay-label color from the pixels behind the text.
 *
 * Each label sits in the bottom-left of a media tile (project card or
 * gallery image). We paint that tile onto a canvas — fill color, then the
 * image or video with the same object-fit crop the browser uses — and
 * average the relative luminance under the label. Dark enough → white text.
 *
 * A page-level override (`auto` | `dark` | `light`) can skip sampling and
 * force one color on every label.
 */

export type LabelTone = "dark" | "light";
export type LabelToneMode = "auto" | LabelTone;

const LABEL_SELECTOR = ".project-card__name, .gallery-tile__label";
const TILE_SELECTOR = ".project-card__thumb, .gallery-tile";

/**
 * Relative luminance below this counts as "dark enough" for white text.
 * Around 0.22, white and near-black text have similar contrast; darker
 * backgrounds read more clearly with white.
 */
const DARK_LUMINANCE = 0.22;

const SAMPLE_PAD_PX = 4;
const REFRESH_EVENT = "media-label-refresh";

let started = false;
let refreshTimer = 0;

/** Ask every overlay label to recompute its contrast color. */
export function requestMediaLabelRefresh(): void {
  window.dispatchEvent(new Event(REFRESH_EVENT));
}

function toneModeFor(label: HTMLElement): LabelToneMode {
  const root = document.documentElement.dataset;
  const raw = label.classList.contains("gallery-tile__label")
    ? root.galleryLabelTone
    : root.cardLabelTone;
  if (raw === "dark" || raw === "light") return raw;
  return "auto";
}

function applyTone(label: HTMLElement, tone: LabelTone): void {
  label.dataset.labelTone = tone;
}

function relativeLuminance(r: number, g: number, b: number): number {
  const linear = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

function mediaReady(media: HTMLImageElement | HTMLVideoElement): boolean {
  if (media instanceof HTMLVideoElement) {
    return media.readyState >= 2 && media.videoWidth > 0 && media.videoHeight > 0;
  }
  if (!media.complete) return false;
  // SVGs without width/height can report naturalWidth 0; the laid-out box
  // is still enough to sample once the image has decoded.
  return (
    (media.naturalWidth > 0 && media.naturalHeight > 0) ||
    (media.clientWidth > 0 && media.clientHeight > 0)
  );
}

function mediaSize(media: HTMLImageElement | HTMLVideoElement): {
  width: number;
  height: number;
} {
  if (media instanceof HTMLVideoElement) {
    return { width: media.videoWidth, height: media.videoHeight };
  }
  return {
    width: media.naturalWidth || media.clientWidth,
    height: media.naturalHeight || media.clientHeight,
  };
}

/**
 * Draw `media` into the destination rect using the element's current
 * `object-fit` (`cover` or `contain`) and centered `object-position`.
 */
function drawMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const { width: nw, height: nh } = mediaSize(media);
  if (nw <= 0 || nh <= 0 || dw <= 0 || dh <= 0) return;

  const fit = getComputedStyle(media).objectFit;
  if (fit === "contain") {
    const scale = Math.min(dw / nw, dh / nh);
    const rw = nw * scale;
    const rh = nh * scale;
    ctx.drawImage(media, dx + (dw - rw) / 2, dy + (dh - rh) / 2, rw, rh);
    return;
  }

  const destAspect = dw / dh;
  const srcAspect = nw / nh;
  let sx = 0;
  let sy = 0;
  let sw = nw;
  let sh = nh;
  if (srcAspect > destAspect) {
    sw = nh * destAspect;
    sx = (nw - sw) / 2;
  } else {
    sh = nw / destAspect;
    sy = (nh - sh) / 2;
  }
  ctx.drawImage(media, sx, sy, sw, sh, dx, dy, dw, dh);
}

function sampleLuminance(
  tile: HTMLElement,
  label: HTMLElement,
): number | null {
  const tileRect = tile.getBoundingClientRect();
  const labelRect = label.getBoundingClientRect();
  if (tileRect.width < 1 || tileRect.height < 1) return null;
  if (labelRect.width < 1 || labelRect.height < 1) return null;

  const sampleX = Math.max(0, labelRect.left - tileRect.left - SAMPLE_PAD_PX);
  const sampleY = Math.max(0, labelRect.top - tileRect.top - SAMPLE_PAD_PX);
  const sampleW = Math.min(
    tileRect.width - sampleX,
    labelRect.width + SAMPLE_PAD_PX * 2,
  );
  const sampleH = Math.min(
    tileRect.height - sampleY,
    labelRect.height + SAMPLE_PAD_PX * 2,
  );
  if (sampleW < 1 || sampleH < 1) return null;

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sampleW));
  canvas.height = Math.max(1, Math.round(sampleH));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.fillStyle = getComputedStyle(tile).backgroundColor || "#e8e6e1";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const media = tile.querySelector<HTMLImageElement | HTMLVideoElement>(
    "img, video",
  );
  if (media && !mediaReady(media)) return null;
  if (media && mediaReady(media)) {
    const mediaRect = media.getBoundingClientRect();
    try {
      drawMedia(
        ctx,
        media,
        mediaRect.left - tileRect.left - sampleX,
        mediaRect.top - tileRect.top - sampleY,
        mediaRect.width,
        mediaRect.height,
      );
    } catch {
      return null;
    }
  }

  let data: ImageData;
  try {
    data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    return null;
  }

  const pixels = data.data;
  let total = 0;
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3]! / 255;
    if (alpha < 0.05) continue;
    total += relativeLuminance(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!);
    count += 1;
  }
  if (count === 0) return null;
  return total / count;
}

function refreshLabel(label: HTMLElement): void {
  const mode = toneModeFor(label);
  if (mode !== "auto") {
    applyTone(label, mode);
    return;
  }

  const tile = label.closest<HTMLElement>(TILE_SELECTOR);
  if (!tile) {
    applyTone(label, "dark");
    return;
  }

  const luminance = sampleLuminance(tile, label);
  if (luminance == null) return;
  applyTone(label, luminance < DARK_LUMINANCE ? "light" : "dark");
}

function refreshAll(): void {
  const labels = document.querySelectorAll<HTMLElement>(LABEL_SELECTOR);
  for (const label of labels) refreshLabel(label);
}

function scheduleRefresh(): void {
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(refreshAll, 40);
}

function bindMedia(tile: HTMLElement): void {
  const media = tile.querySelector<HTMLImageElement | HTMLVideoElement>(
    "img, video",
  );
  if (!media) return;
  const onReady = (): void => scheduleRefresh();
  if (media instanceof HTMLVideoElement) {
    media.addEventListener("loadeddata", onReady);
    media.addEventListener("seeked", onReady);
  } else if (!media.complete) {
    media.addEventListener("load", onReady);
  }
}

/** Start contrast updates for overlay labels on the current page. */
export function initMediaLabelContrast(): void {
  if (started) {
    scheduleRefresh();
    return;
  }
  started = true;

  const tiles = document.querySelectorAll<HTMLElement>(TILE_SELECTOR);
  const resizeObserver =
    "ResizeObserver" in window
      ? new ResizeObserver(() => scheduleRefresh())
      : null;
  const visibilityObserver =
    "IntersectionObserver" in window
      ? new IntersectionObserver(() => scheduleRefresh(), { threshold: 0.01 })
      : null;

  for (const tile of tiles) {
    bindMedia(tile);
    resizeObserver?.observe(tile);
    visibilityObserver?.observe(tile);
  }

  window.addEventListener("resize", scheduleRefresh);
  window.addEventListener(REFRESH_EVENT, scheduleRefresh);
  if (document.fonts?.ready) {
    void document.fonts.ready.then(() => scheduleRefresh());
  }

  refreshAll();
}
