// @ts-check
import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import rehypeRaw from "rehype-raw";
import rehypeSideMedia from "./src/plugins/rehype-side-media.mjs";

// https://astro.build/config
export default defineConfig({
  markdown: {
    // Astro v6+ defaults to the Sätteri processor; opt back into the
    // unified remark/rehype pipeline so we can run our SideMedia plugin
    // that rewrites markdown images into figure/sidebar elements and
    // disables Astro's built-in local-image resolver (see that plugin's
    // header comment for why).
    //
    // `rehype-raw` runs *before* rehype-side-media so that any literal
    // HTML in the markdown source (e.g. `<img src="foo" style="...">`
    // from a README-style authoring) is parsed into real HAST elements.
    // The side-media plugin then wraps both markdown `![]()` images and
    // raw `<img>` tags with the same figure/sidebar treatment, so "all
    // images are side-media by default" holds regardless of syntax.
    // Astro re-runs rehype-raw at the end of the pipeline; it's a no-op
    // the second time because there are no raw nodes left.
    processor: unified({
      rehypePlugins: [rehypeRaw, rehypeSideMedia],
    }),
  },
});
