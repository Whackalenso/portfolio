import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { publicVideoHasAudio } from "../lib/videoHasAudio.mjs";

/**
 * Rehype plugin: rewrite every markdown image into a `<figure class="side-media">`
 * element with a variant controlled by the markdown image's `title` attribute.
 *
 * In markdown:
 *
 *   ![Caption text.](./foo.jpg)              → variant "side"   (default, sidebar column)
 *   ![Caption text.](./foo.jpg "wide")       → variant "wide"   (spans content column)
 *   ![Caption text.](./foo.jpg "inline")     → variant "inline" (normal inline image)
 *   ![Caption text.](./foo.jpg "bleed")      → variant "bleed"  (full-bleed viewport)
 *   ![Caption text.](./foo.jpg "0.75")       → side, scaled to 75% of the default size
 *   ![Caption text.](./foo.jpg "wide 0.75")  → wide + scale
 *
 * Scale is a positive multiplier of the figure's default size for that
 * variant. `1` (or omitted) keeps the current size. Values below 1 shrink
 * the image/video; values above 1 enlarge it. Native aspect ratio is kept.
 * The page-wide `--project-side-media-scale` still applies on top.
 *
 * HTML images can set the same options with `data-variant` and `data-scale`,
 * or with the same title tokens (`title="wide 0.75"`).
 *
 * Src resolution:
 *
 *   https://… / http://…      → passthrough
 *   /…                         → passthrough (already site-absolute)
 *   anything else              → prefixed with `/projects/<slug>/`, where
 *                                `<slug>` is the markdown file's basename
 *                                (so `src/content/projects/01-sample.md`
 *                                resolves `hero.svg` to
 *                                `/projects/01-sample/hero.svg`).
 *
 * This matches the layout rule that every project's media lives flat in
 * `public/projects/<slug>/`, so authors never need to write a path.
 *
 * If the src file extension is a known video format, a `<video>` element with
 * autoplay/muted/loop/playsInline is emitted instead of `<img>`. Videos that
 * contain an audio track also get a mute toggle in the bottom-left corner.
 * Silent videos omit the button. The page-wide mute state is wired up by a
 * small script in the project page.
 *
 * `inline` variant leaves the img as a regular image; everything else is wrapped
 * in a <figure> so the project-content layout can position it in the grid.
 */

const VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov", "m4v", "ogv"]);

const VALID_VARIANTS = new Set(["side", "wide", "inline", "bleed"]);

function getExtension(src) {
  const clean = src.split("?")[0]?.split("#")[0] ?? "";
  const dot = clean.lastIndexOf(".");
  if (dot === -1) return "";
  return clean.slice(dot + 1).toLowerCase();
}

function isVideo(src) {
  return VIDEO_EXTENSIONS.has(getExtension(src));
}

function h(tagName, properties, children) {
  return {
    type: "element",
    tagName,
    properties: properties ?? {},
    children: children ?? [],
  };
}

function textNode(value) {
  return { type: "text", value };
}

/** Parse a positive finite scale, or `null` if the value is unusable. */
function parseScale(raw) {
  if (raw == null || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

/**
 * Read layout options from an authored `<img>`.
 *
 * Markdown uses the title attribute (`"wide"`, `"0.75"`, `"wide 0.75"`).
 * HTML can also set `data-variant` / `data-scale`, which win over title tokens.
 */
function parseMediaOptions(properties) {
  const title = properties?.title == null ? "" : String(properties.title);
  const tokens = title.trim().length > 0 ? title.trim().split(/\s+/) : [];

  let variant = "side";
  let scale = null;

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (VALID_VARIANTS.has(lower)) {
      variant = lower;
      continue;
    }
    const labeled = lower.match(/^scale[=:](.+)$/);
    const parsed = parseScale(labeled ? labeled[1] : token);
    if (parsed != null) scale = parsed;
  }

  const dataVariantRaw =
    properties?.dataVariant ?? properties?.["data-variant"] ?? "";
  const dataVariant = String(dataVariantRaw).trim().toLowerCase();
  if (VALID_VARIANTS.has(dataVariant)) variant = dataVariant;

  const dataScale = parseScale(
    properties?.dataScale ?? properties?.["data-scale"],
  );
  if (dataScale != null) scale = dataScale;

  return { variant, scale };
}

/** Inline style + data attribute for a non-default item scale. */
function scaleProperties(scale) {
  if (scale == null || scale === 1) return {};
  return {
    "data-scale": String(scale),
    style: `--side-media-item-scale: ${scale}`,
  };
}

function applyInlineScale(img, scale) {
  img.properties = img.properties ?? {};
  // Title tokens are layout options, not a tooltip.
  delete img.properties.title;
  if (scale == null || scale === 1) return;
  Object.assign(img.properties, scaleProperties(scale));
}

function buildSideMedia(src, alt, variant, scale) {
  const video = isVideo(src);
  const caption = typeof alt === "string" && alt.trim().length > 0 ? alt.trim() : null;

  const mediaChildren = [];
  if (video) {
    // `null` means the file could not be inspected; keep the button so a
    // video with sound never loses its control.
    const hasAudio = publicVideoHasAudio(src);
    mediaChildren.push(
      h("video", {
        src,
        autoplay: true,
        muted: true,
        loop: true,
        playsinline: true,
        preload: "metadata",
        ...(hasAudio == null ? {} : { "data-has-audio": hasAudio ? "true" : "false" }),
      }),
    );
    // Mute toggle — bottom-left corner, shared page-wide state is managed
    // by the inline script in the project page. Omitted when the file has
    // no audio track.
    if (hasAudio !== false) {
      mediaChildren.push(
        h(
          "button",
          {
            type: "button",
            className: ["side-media__mute"],
            "data-mute-toggle": true,
            "aria-label": "Unmute",
            "aria-pressed": "false",
          },
          [
            h(
              "span",
              { className: ["side-media__mute-icon"], "aria-hidden": "true" },
              [textNode("🔇")],
            ),
          ],
        ),
      );
    }
  } else {
    mediaChildren.push(
      h("img", { src, alt: alt ?? "", loading: "lazy" }),
    );
  }

  const children = [
    h("div", { className: ["side-media__media"] }, mediaChildren),
  ];

  if (caption) {
    children.push(
      h("figcaption", { className: ["side-media__caption"] }, [
        textNode(caption),
      ]),
    );
  }

  return h(
    "figure",
    {
      className: ["side-media"],
      "data-variant": variant,
      "data-kind": video ? "video" : "image",
      ...scaleProperties(scale),
    },
    children,
  );
}

/**
 * Derive the project slug from the markdown file's filesystem path.
 * `src/content/projects/01-sample.md` → `01-sample`.
 * Returns `null` if we can't recover a sensible slug.
 */
function slugFromFilePath(filePath) {
  if (!filePath) return null;
  let p = filePath;
  if (p.startsWith("file://")) {
    try {
      p = fileURLToPath(p);
    } catch {
      /* leave as-is */
    }
  }
  const base = basename(p);
  if (!base.endsWith(".md")) return null;
  return base.slice(0, -3);
}

/** Resolve an authored markdown-image src to a browser URL. */
function resolveSrc(src, slug) {
  if (!src) return src;
  if (/^(?:[a-z]+:)?\/\//i.test(src)) return src; // http(s) / protocol-relative
  if (src.startsWith("/")) return src; // already site-absolute
  if (!slug) return src;

  // Strip a leading `./` for cleanliness; `../` bails out (not supported).
  let name = src.replace(/^\.\//, "");
  if (name.startsWith("../")) return src;
  return `/projects/${slug}/${name}`;
}

function visit(node, parent, index, slug) {
  if (!node || typeof node !== "object") return;

  // Image inside a paragraph that contains only that image (optional
  // whitespace siblings): extract and replace the whole <p> with the
  // generated figure — unless variant is "inline", in which case leave
  // the paragraph untouched so the image sits in text flow.
  if (node.type === "element" && node.tagName === "p" && Array.isArray(node.children)) {
    const significant = node.children.filter((c) => {
      if (c.type === "text") return c.value && c.value.trim().length > 0;
      return true;
    });

    if (
      significant.length === 1 &&
      significant[0].type === "element" &&
      significant[0].tagName === "img"
    ) {
      const img = significant[0];
      const rawSrc = String(img.properties?.src ?? "");
      const alt = img.properties?.alt == null ? "" : String(img.properties.alt);
      const { variant, scale } = parseMediaOptions(img.properties);
      const src = resolveSrc(rawSrc, slug);

      if (src && variant !== "inline") {
        const figure = buildSideMedia(src, alt, variant, scale);
        if (parent && typeof index === "number") {
          parent.children[index] = figure;
          return;
        }
      }
      // For "inline", fall through — the <p><img></p> stays as authored,
      // but still rewrite the src so the browser can load it.
      if (variant === "inline") {
        if (src !== rawSrc) img.properties.src = src;
        applyInlineScale(img, scale);
      }
    }
  }

  // Standalone <img> not inside a <p> (e.g. after other plugins have
  // unwrapped them). Skip the figure wrap if variant is "inline" so plain
  // images pass through untouched, but still rewrite the src.
  if (node.type === "element" && node.tagName === "img" && parent && typeof index === "number") {
    const rawSrc = String(node.properties?.src ?? "");
    const alt = node.properties?.alt == null ? "" : String(node.properties.alt);
    const { variant, scale } = parseMediaOptions(node.properties);
    const src = resolveSrc(rawSrc, slug);
    if (src && variant !== "inline") {
      parent.children[index] = buildSideMedia(src, alt, variant, scale);
      return;
    }
    if (src !== rawSrc) node.properties.src = src;
    if (variant === "inline") applyInlineScale(node, scale);
  }

  if (Array.isArray(node.children)) {
    for (let i = 0; i < node.children.length; i++) {
      visit(node.children[i], node, i, slug);
    }
  }
}

export default function rehypeSideMedia() {
  return (tree, file) => {
    // Disable Astro's built-in local-image resolver for this file. Its
    // `remark-collect-images` populates `localImagePaths` before we run,
    // and the downstream `rehype-images` + `getImage` path only knows
    // how to handle real image formats resolved relative to the markdown
    // file. Our bare-filename refs (`hero.svg`) and videos (`motion.mp4`)
    // both break that path. We own URL rewriting here instead, so clear
    // the lists before `rehype-images` runs later in the pipeline.
    if (file?.data?.astro) {
      file.data.astro.localImagePaths = [];
      file.data.astro.remoteImagePaths = [];
    }

    const filePath = typeof file?.path === "string" ? file.path : undefined;
    const slug = slugFromFilePath(filePath);
    visit(tree, null, null, slug);
  };
}
