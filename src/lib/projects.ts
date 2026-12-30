import { getCollection, type CollectionEntry } from "astro:content";

/** One resolved gallery tile, ready to render. */
export type GalleryTile = {
  src: string;
  label: string;
  /** Media size relative to the tile. Omitted / `1` fills the tile. */
  scale?: number;
  /** Tile background shown around scaled-down media. */
  fill?: string;
};

/**
 * A single gallery row. `full` is one tile spanning 100% viewport width,
 * `split` is two half-width tiles side by side.
 * `height` multiplies the default gallery height (`1.5` = 1.5×).
 */
export type GalleryRow =
  | ({ kind: "full"; height?: number } & GalleryTile)
  | {
      kind: "split";
      left: GalleryTile;
      right: GalleryTile;
      height?: number;
    };

/** Frontmatter gallery item: bare filename or `{ src, scale?, fill? }`. */
type GalleryItemInput =
  | string
  | { src: string; scale?: number; fill?: string };

function parseGalleryItem(item: GalleryItemInput): {
  filename: string;
  scale?: number;
  fill?: string;
} {
  if (typeof item === "string") return { filename: item };
  return { filename: item.src, scale: item.scale, fill: item.fill };
}

/** One outbound project link parsed from frontmatter. */
export type ProjectLink = {
  kind: string;
  href: string;
  /** Visible text: the raw URL for `external`, otherwise the kind name. */
  label: string;
};

/**
 * Derive the slug a project uses in URLs from its content-collection entry.
 * With the flat `*.md` glob loader the id is the filename sans extension
 * (e.g. `01-sample`), which is also the URL slug.
 */
export function slugFromEntry(entry: CollectionEntry<"projects">): string {
  return entry.id;
}

/** Public URL for a media file in a project's `public/projects/<slug>/` folder. */
function assetUrl(slug: string, filename: string): string {
  return `/projects/${slug}/${filename}`;
}

/** Resolved home-page cover image, ready to render. */
export type CoverImage = {
  src: string;
  /** Media size relative to the card. Omitted / `1` fills the card. */
  scale?: number;
  /** Card background shown around scaled-down media. */
  fill?: string;
};

/**
 * Build the home-page cover for a project, or `undefined` when the
 * markdown file does not set one. Accepts a bare filename or
 * `{ src, scale?, fill? }`, same as a gallery item.
 */
export function loadCover(entry: CollectionEntry<"projects">): CoverImage | undefined {
  const raw = entry.data.cover;
  if (!raw) return undefined;
  const parsed = parseGalleryItem(raw);
  const filename = parsed.filename.trim();
  if (!filename) return undefined;
  return {
    src: assetUrl(slugFromEntry(entry), filename),
    ...(parsed.scale != null ? { scale: parsed.scale } : {}),
    ...(parsed.fill ? { fill: parsed.fill } : {}),
  };
}

/**
 * Build the typed gallery rows for a project. Reads the `gallery` array
 * from frontmatter and resolves each filename to a public URL. Labels are
 * auto-numbered sequentially (01, 02, 03 …) across the whole gallery.
 */
export function loadGallery(entry: CollectionEntry<"projects">): GalleryRow[] {
  const slug = slugFromEntry(entry);
  const raw = entry.data.gallery ?? [];
  const rows: GalleryRow[] = [];
  let imageIndex = 0;

  const nextLabel = (): string => {
    imageIndex += 1;
    return String(imageIndex).padStart(2, "0");
  };

  const toTile = (item: GalleryItemInput): GalleryTile => {
    const parsed = parseGalleryItem(item);
    return {
      src: assetUrl(slug, parsed.filename),
      label: nextLabel(),
      ...(parsed.scale != null ? { scale: parsed.scale } : {}),
      ...(parsed.fill ? { fill: parsed.fill } : {}),
    };
  };

  for (const row of raw) {
    const height = row.height != null ? { height: row.height } : {};
    if ("full" in row) {
      rows.push({
        kind: "full",
        ...toTile(row.full),
        ...height,
      });
    } else {
      const [l, r] = row.split;
      rows.push({
        kind: "split",
        left: toTile(l),
        right: toTile(r),
        ...height,
      });
    }
  }

  return rows;
}

function stripProtocol(value: string): string {
  return value.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

function toHref(value: string): string {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

/**
 * Read `links` from project frontmatter. Each entry is a one-key object
 * such as `{ external: "jamguide.org" }`. Display text for `external` is
 * the URL itself; other kinds use the key (`github`, `youtube`, …).
 */
export function loadLinks(entry: CollectionEntry<"projects">): ProjectLink[] {
  const raw = entry.data.links ?? [];
  const links: ProjectLink[] = [];

  for (const item of raw) {
    for (const [kind, value] of Object.entries(item)) {
      if (typeof value !== "string" || value.trim() === "") continue;
      const trimmed = value.trim();
      links.push({
        kind,
        href: toHref(trimmed),
        label: kind === "external" ? stripProtocol(trimmed) : kind,
      });
    }
  }

  return links;
}

/**
 * All projects, sorted by their content-collection id. Since files are
 * named with a numeric prefix like `01-sample.md`, this yields the
 * intended display order.
 */
export async function listProjects(): Promise<CollectionEntry<"projects">[]> {
  const all = await getCollection("projects");
  return all.sort((a, b) => a.id.localeCompare(b.id));
}
