---
title: nw/01
subtitle: A quick study in layout — gallery over a blog-style write-up.
year: "2026"
role: Design & Direction
gallery:
  - full: hero.svg
    height: 1.5
  - split: [elevation.svg, section.svg]
    height: 0.8
  - full:
      src: process.svg
      scale: 0.75
      fill: "#d9cfc0"
  - split:
      - src: detail-a.svg
        scale: 0.7
        fill: "#c5d4c8"
      - detail-b.svg
  - full:
      src: motion.mp4
      scale: 0.8
      fill: "#1a1a1a"
  - full: final.svg
---

This is the opening paragraph. It sits in the main text column and reads
like any other blog post. No media attached yet, so the right column is
empty next to it.

![Early wireframe exploration.](diagram.svg)

The paragraph right after that image gets it pinned to the right. As you
keep writing, the text continues down the left column while the image
stays put in the sidebar until the next image replaces it.

## Process

![](process-note.svg)

Starting a new section works the same way. Drop in another image and the
sidebar swaps to the new asset. The caption on the previous image came
from the alt text; this one has no alt, so the figure appears without a
caption.

![Timing study, 2×.](motion.mp4)

Videos use exactly the same syntax. The rewriter sniffs the file extension
and swaps in a `<video>` element with autoplay, loop and mute by default.
A mute toggle sits in the bottom-left corner of every video on the page
and the state is shared across the whole document.

### Decisions still open

- Is the sidebar the right width to breathe at this body size?
- How much gutter belongs between the text column and the sidebar?
- When the viewport narrows, should the sidebar collapse below each anchor paragraph, or the whole thing become a single column?

## Variants

The default variant is **side**. You get three overrides via markdown's
built-in title attribute. A number in the same title scales that image
or video relative to its default size (`0.75` = 75%):

![A smaller sidebar figure.](diagram.svg "0.7")

![A full-width content figure.](wide.svg "wide")

The `wide` variant above spans the full text column instead of docking in
the sidebar. Useful when an image carries the thought on its own.

![A classic inline image.](inline.svg "inline")

The `inline` variant leaves the image behaving like a plain markdown
image, sized naturally inside the text.

![An edge-to-edge moment.](bleed.svg "bleed 0.85")

The `bleed` variant breaks out of the content measure entirely, spanning
the full viewport width — for the rare image you want to dominate.

## Notes

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod
tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim
veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea
commodo consequat.

> A layout isn't finished when there's nothing left to add — it's
> finished when nothing can be taken away without losing the idea.

Duis aute irure dolor in reprehenderit in voluptate velit esse cillum
dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non
proident, sunt in culpa qui officia deserunt mollit anim id est laborum.
