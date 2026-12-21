// All document processing stays in the browser. URLs are relative to the deployed project.
export function isPdf(file) {
  return /\.pdf$/i.test(file.name) || file.type === "application/pdf";
}

export function acceptFileDrops(openFile) {
  document.addEventListener("dragover", (event) => {
    if (event.dataTransfer.types.includes("Files")) event.preventDefault();
  });
  document.addEventListener("drop", (event) => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    openFile(event.dataTransfer.files[0]);
  });
}

export async function openPdf(file) {
  const pdfjs = await import("./vendor/pdf/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf/pdf.worker.min.mjs", import.meta.url).href;
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: new URL("./vendor/pdf/cmaps/", import.meta.url).href,
    cMapPacked: true,
    standardFontDataUrl: new URL("./vendor/pdf/standard_fonts/", import.meta.url).href,
    isEvalSupported: false,
  });
  try {
    return await task.promise;
  } catch (error) {
    await task.destroy();
    if (error.name === "PasswordException") {
      throw new Error("This PDF is password protected. Choose an unlocked copy.");
    }
    if (error.name === "InvalidPDFException") {
      throw new Error("This PDF is empty or damaged. Try a different copy.");
    }
    throw error;
  }
}

export async function createOcrWorker() {
  await import("./vendor/tesseract/tesseract.min.js");
  return window.Tesseract.createWorker("eng", 1, {
    workerPath: "./vendor/tesseract/worker.min.js",
    corePath: "./vendor/tesseract/core",
    langPath: "./vendor/tesseract/lang",
    gzip: false,
  });
}

export async function renderPdfPage(page) {
  // Limit canvas memory on phones and on unusually large scans.
  const { width, height } = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: 2000 / Math.max(width, height) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  await page.render({ canvasContext: canvas.getContext("2d"), viewport, background: "#fff" }).promise;
  return canvas;
}

function pageText(items) {
  const lines = [];
  let line = "";
  let y = null;
  for (const item of items) {
    if (!("str" in item)) continue;
    const nextY = item.transform[5];
    if (line && Math.abs(nextY - y) > 2) {
      lines.push(line.trim());
      line = "";
    }
    line += item.str;
    if (item.hasEOL) {
      if (line.trim()) lines.push(line.trim());
      line = "";
    }
    y = nextY;
  }
  if (line.trim()) lines.push(line.trim());
  return lines.join("\n").trim();
}

export async function readPdf(file, progress) {
  progress("Opening PDF…");
  const pdf = await openPdf(file);
  const pages = [];
  let worker;
  let scanned = 0;
  try {
    // Only rasterize pages without a text layer. Reuse one OCR worker across scans.
    for (let n = 1; n <= pdf.numPages; n++) {
      const position = "page " + n + " of " + pdf.numPages;
      progress("Reading " + position + "…");
      const page = await pdf.getPage(n);
      try {
        const content = await page.getTextContent();
        let text = pageText(content.items);
        if (!text) {
          progress("Recognizing text on " + position + "…");
          if (!worker) worker = await createOcrWorker();
          const canvas = await renderPdfPage(page);
          try {
            const result = await worker.recognize(canvas);
            text = result.data.text.trim();
            if (text) scanned++;
          } finally {
            canvas.width = canvas.height = 0;
          }
        }
        pages.push(text);
      } finally {
        page.cleanup();
      }
    }
    const text = pages.join("\n\n").trim();
    if (!text) throw new Error("No readable text found. Try opening the PDF in Edit photo text.");
    return { text, scanned, unreadable: pages.filter((page) => !page).length };
  } finally {
    await Promise.all([worker?.terminate(), pdf.destroy()]);
  }
}
