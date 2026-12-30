import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Detect whether a local public video file contains an audio track.
 *
 * Returns `true` / `false` when the container can be inspected, or `null`
 * when the file is missing or the format is unrecognized.
 */

const MP4_CONTAINER_BOXES = new Set([
  "moov",
  "trak",
  "mdia",
  "minf",
  "stbl",
  "edts",
  "dinf",
  "udta",
  "moof",
  "traf",
  "mvex",
  "meco",
  "mere",
]);

function readU32(buf, offset) {
  return buf.readUInt32BE(offset);
}

function mp4HasAudio(buf) {
  let foundAudio = false;

  function walk(start, end) {
    let offset = start;
    while (offset + 8 <= end) {
      let size = readU32(buf, offset);
      const type = buf.toString("ascii", offset + 4, offset + 8);
      let header = 8;
      if (size === 1) {
        if (offset + 16 > end) break;
        const high = readU32(buf, offset + 8);
        const low = readU32(buf, offset + 12);
        size = high * 2 ** 32 + low;
        header = 16;
      } else if (size === 0) {
        size = end - offset;
      }
      if (size < header || offset + size > end) break;

      if (type === "hdlr" && offset + header + 12 <= offset + size) {
        const handler = buf.toString("ascii", offset + header + 8, offset + header + 12);
        if (handler === "soun") foundAudio = true;
      } else if (MP4_CONTAINER_BOXES.has(type)) {
        walk(offset + header, offset + size);
      }

      offset += size;
    }
  }

  walk(0, buf.length);
  return foundAudio;
}

/** Read an EBML element ID at `offset`. Returns `{ id, length }` or null. */
function readEbmlId(buf, offset) {
  if (offset >= buf.length) return null;
  const first = buf[offset];
  let length = 1;
  if (first & 0x80) length = 1;
  else if (first & 0x40) length = 2;
  else if (first & 0x20) length = 3;
  else if (first & 0x10) length = 4;
  else return null;
  if (offset + length > buf.length) return null;
  let id = 0;
  for (let i = 0; i < length; i++) id = (id << 8) | buf[offset + i];
  return { id, length };
}

/** Read an EBML data size at `offset`. Returns `{ size, length, unknown }` or null. */
function readEbmlSize(buf, offset) {
  if (offset >= buf.length) return null;
  const first = buf[offset];
  let length = 1;
  let mask = 0x80;
  while (length <= 8 && (first & mask) === 0) {
    length++;
    mask >>= 1;
  }
  if (length > 8 || offset + length > buf.length) return null;
  let size = first & (mask - 1);
  for (let i = 1; i < length; i++) size = size * 256 + buf[offset + i];
  const unknown = size === 2 ** (7 * length) - 1;
  return { size, length, unknown };
}

const WEBM_CONTAINER_IDS = new Set([
  0x18538067, // Segment
  0x1654ae6b, // Tracks
  0xae, // TrackEntry
  0x1f43b675, // Cluster
  0xa0, // BlockGroup
  0x1c53bb6b, // Cues
  0xbb, // CuePoint
  0xb7, // CueTrackPositions
  0x1549a966, // Info
  0x1043a770, // Chapters
  0x1941a469, // Attachments
  0x1254c367, // Tags
  0x7373, // Tag
  0x67c8, // SimpleTag
  0x6944, // ChapterAtom
  0x8f, // ChapterTrack
  0x80, // ChapterDisplay
  0x6240, // ContentEncoding
  0x5034, // ContentCompression
  0x5035, // ContentEncryption
  0x47e1, // ContentEncAESSettings
  0xe0, // Video
  0xe1, // Audio
]);

function webmHasAudio(buf) {
  let foundAudio = false;

  function walk(start, end) {
    let offset = start;
    while (offset < end && !foundAudio) {
      const id = readEbmlId(buf, offset);
      if (!id) break;
      const size = readEbmlSize(buf, offset + id.length);
      if (!size) break;
      const dataStart = offset + id.length + size.length;
      const dataEnd = size.unknown ? end : dataStart + size.size;
      if (dataEnd > end || dataStart > end) break;

      // TrackType: 1 = video, 2 = audio
      if (id.id === 0x83 && size.size >= 1 && buf[dataStart] === 2) {
        foundAudio = true;
        return;
      }

      if (WEBM_CONTAINER_IDS.has(id.id)) {
        walk(dataStart, dataEnd);
      }

      offset = dataEnd;
    }
  }

  walk(0, buf.length);
  return foundAudio;
}

function bufferHasAudio(buf) {
  if (buf.length < 12) return null;
  const boxType = buf.toString("ascii", 4, 8);
  if (
    boxType === "ftyp" ||
    boxType === "moov" ||
    boxType === "mdat" ||
    boxType === "wide" ||
    boxType === "free" ||
    boxType === "skip"
  ) {
    return mp4HasAudio(buf);
  }
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return webmHasAudio(buf);
  }
  return null;
}

/**
 * Inspect a site-absolute video URL such as `/projects/slug/clip.webm`.
 * Returns `true`/`false` when known, otherwise `null`.
 */
export function publicVideoHasAudio(src) {
  if (!src || typeof src !== "string") return null;
  if (/^(?:[a-z]+:)?\/\//i.test(src)) return null;
  const clean = src.split("?")[0]?.split("#")[0] ?? "";
  if (!clean.startsWith("/")) return null;
  const filePath = join(process.cwd(), "public", clean);
  if (!existsSync(filePath)) return null;
  try {
    return bufferHasAudio(readFileSync(filePath));
  } catch {
    return null;
  }
}
