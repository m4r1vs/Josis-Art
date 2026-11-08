// Image imports with explicit vite-imagetools directives. TypeScript matches a module pattern by
// its suffix, so each query ends with the directive that decides what the import returns
// (enhanced-img's own declaration only covers a bare `?enhanced`)

/** `?w=400;800&enhanced`: an enhanced-img `Picture` with the given widths */
declare module "*&enhanced" {
  const picture: import("vite-imagetools").Picture;
  export default picture;
}

/** `?w=24&format=webp&inline`: a data URI (tiny placeholders, inlined into the HTML) */
declare module "*&inline" {
  const dataUri: string;
  export default dataUri;
}

/** `?w=1280&format=webp`: the URL of a single resized WebP (e.g. a video poster) */
declare module "*&format=webp" {
  const url: string;
  export default url;
}
