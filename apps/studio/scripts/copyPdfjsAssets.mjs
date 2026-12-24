// pdf.js fetches these at runtime by URL, so a bundler can't include them:
// its worker, character maps to read CJK text, and WebAssembly decoders for JPEG
// 2000 and JBIG2 images.
import { cpSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const source = dirname(
  fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")),
)
const target = fileURLToPath(new URL("../public/assets/pdfjs", import.meta.url))

for (const folder of ["cmaps", "wasm"]) {
  cpSync(join(source, folder), join(target, folder), { recursive: true })
}
cpSync(
  join(source, "legacy/build/pdf.worker.min.mjs"),
  join(target, "pdf.worker.js"),
)
