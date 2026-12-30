import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

/**
 * Projects collection.
 *
 * One markdown file per project: `src/content/projects/<slug>.md`.
 *
 * Media for each project lives under `public/projects/<slug>/` as a flat
 * folder of images and videos. Markdown references them by bare filename:
 *
 *   ![Caption](hero.jpg)
 *
 * Optional layout and scale go in the markdown title:
 *
 *   ![Caption](hero.jpg "wide")
 *   ![Caption](hero.jpg "0.75")
 *   ![Caption](hero.mp4 "wide 0.75")
 *
 * Scale is a positive multiplier of that figure's default size (`1` keeps
 * the current size). Native aspect ratio is preserved. The page-wide
 * content image scale still applies on top.
 *
 * The rehype-side-media plugin derives the slug from the markdown file's
 * name and prefixes refs with `/projects/<slug>/` automatically.
 *
 * Prefix slugs with `01-`, `02-`, … to control display order on the home
 * page.
 */

/**
 * One gallery media item. A bare filename keeps the default crop-to-fill
 * tile. The object form can shrink the media inside the tile (`scale` in
 * `(0, 1]`). Scaled media keeps its own aspect ratio and is shown in full;
 * `fill` sets the leftover-space color (any CSS color).
 *
 *   - full: front.png
 *   - full:
 *       src: jupiter_compressed.mp4
 *       scale: 0.8
 *       fill: "#1a1a1a"
 *   - split:
 *       - src: pcb.png
 *         scale: 0.7
 *         fill: "#0b1a2b"
 *       - vibrato.mp4
 *
 * Optional `height` on a full or split row multiplies the default gallery
 * height (`1.5` = 1.5×). Omit it to keep the default.
 *
 *   - full: front.png
 *     height: 1.5
 *   - split: [pcb.png, vibrato.mp4]
 *     height: 0.8
 */
const galleryItem = z.union([
  z.string(),
  z.object({
    src: z.string(),
    scale: z.number().gt(0).max(1).optional(),
    fill: z.string().optional(),
  }),
]);

const galleryHeight = z.number().gt(0).optional();

/** One row in the top-of-page gallery. */
const galleryRow = z.union([
  z.object({ full: galleryItem, height: galleryHeight }),
  z.object({ split: z.tuple([galleryItem, galleryItem]), height: galleryHeight }),
]);

const projects = defineCollection({
  loader: glob({
    pattern: "*.md",
    base: "./src/content/projects",
  }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    year: z.string().optional(),
    role: z.string().optional(),
    /**
     * Home-page card image. Same item shape as gallery media: a bare
     * filename, or `{ src, scale?, fill? }` to shrink the image and set
     * the leftover-space color.
     *
     *   cover: front.png
     *   cover:
     *     src: icon.png
     *     scale: 0.5
     *     fill: "#101F30"
     */
    cover: galleryItem.optional(),
    gallery: z.array(galleryRow).optional(),
    /**
     * Outbound project links. Each item is a single-key map, e.g.
     * `{ external: "jamguide.org" }` or `{ github: "github.com/..." }`.
     * `external` is the project's own site.
     */
    links: z.array(z.record(z.string(), z.string())).optional(),
  }),
});

export const collections = { projects };
