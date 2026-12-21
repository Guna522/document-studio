import { cp, mkdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const output = join(root, "dist");

// Keep the publish directory limited to browser resources, even on a rebuild.
await rm(output, { recursive: true, force: true });
async function publish(source, destination = source) {
  const to = join(output, destination);
  await mkdir(dirname(to), { recursive: true });
  await cp(join(root, source), to, { recursive: true });
}

await publish("index.html");
await publish("pdf-tools.js");
for (const name of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
  await publish("node_modules/pdfjs-dist/legacy/build/" + name, "vendor/pdf/" + name);
}
for (const name of ["cmaps", "standard_fonts", "LICENSE"]) {
  await publish("node_modules/pdfjs-dist/" + name, "vendor/pdf/" + name);
}

await publish("Photo Studio.html");
await publish("vendor/tesseract/lang");
for (const name of ["tesseract.min.js", "worker.min.js"]) {
  for (const suffix of ["", ".LICENSE.txt"]) {
    await publish(
      "node_modules/tesseract.js/dist/" + name + suffix,
      "vendor/tesseract/" + name + suffix,
    );
  }
}
await publish("node_modules/tesseract.js/LICENSE.md", "vendor/tesseract/LICENSE.md");
for (const variant of ["", "-lstm", "-simd", "-simd-lstm"]) {
  const name = "tesseract-core" + variant + ".wasm.js";
  await publish("node_modules/tesseract.js-core/" + name, "vendor/tesseract/core/" + name);
}
await publish("node_modules/tesseract.js-core/LICENSE", "vendor/tesseract/core/LICENSE");
