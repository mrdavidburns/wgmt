import { HtmlBasePlugin } from "@11ty/eleventy";

export default function (eleventyConfig) {
  // Rewrites root-relative URLs (href/src) with the path prefix, so the same
  // build works at mrdavidburns.github.io/wgmt/ and at a custom domain root.
  eleventyConfig.addPlugin(HtmlBasePlugin);

  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  // PDF.js is used by the tile catalog's first-party viewer. Keep the viewer
  // and worker self-hosted so GitHub Pages does not depend on a CDN at runtime.
  eleventyConfig.addPassthroughCopy({
    "node_modules/pdfjs-dist/build/pdf.mjs": "assets/vendor/pdfjs/pdf.mjs",
    "node_modules/pdfjs-dist/build/pdf.worker.mjs": "assets/vendor/pdfjs/pdf.worker.mjs",
  });

  // Sveltia CMS admin: static page + self-hosted bundle (no CDN at runtime).
  // Passthrough only — ignored as templates so /admin/ stays out of
  // collections (and the sitemap).
  eleventyConfig.ignores.add("src/admin/**");
  eleventyConfig.addPassthroughCopy({ "src/admin": "admin" });
  eleventyConfig.addPassthroughCopy({
    "node_modules/@sveltia/cms/dist/sveltia-cms.js": "admin/sveltia-cms.js",
    // CMS v5 loads these modules relative to the main script on demand.
    "node_modules/@sveltia/cms/dist/chunks/*.js": "admin/chunks",
    "node_modules/@sveltia/cms/dist/chunks/assets/*.js": "admin/chunks/assets",
  });

  eleventyConfig.addWatchTarget("src/assets/css/");
  eleventyConfig.addWatchTarget("src/assets/js/");

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    pathPrefix: process.env.PATH_PREFIX || "/",
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
