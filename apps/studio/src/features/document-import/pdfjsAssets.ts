export const PDFJS_WORKER_URL = new URL(
  "../../../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs",
  import.meta.url,
).href

const ASSET_URLS = import.meta.glob<string>(
  [
    "../../../node_modules/pdfjs-dist/cmaps/*.bcmap",
    "../../../node_modules/pdfjs-dist/wasm/jbig2.wasm",
    "../../../node_modules/pdfjs-dist/wasm/openjpeg.wasm",
  ],
  { query: "?url", import: "default" },
)

// pdf.js loads character maps and image decoders while it runs, from a folder
// by default. This lets the bundler serve them instead.
export class BundledPdfjsAssets {
  async fetch({ filename }: { filename: string }) {
    const path = Object.keys(ASSET_URLS).find((key) =>
      key.endsWith(`/${filename}`),
    )
    const getUrl = path && ASSET_URLS[path]
    if (!getUrl) throw new Error(`pdf.js asset isn't bundled: ${filename}`)
    const response = await fetch(await getUrl())
    if (!response.ok) throw new Error(`Can't load pdf.js asset: ${filename}`)
    return new Uint8Array(await response.arrayBuffer())
  }
}
