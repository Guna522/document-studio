# Document Studio

Document Studio edits text and images in the browser. The static website includes the document editor and the photo text editor. The Windows launcher and local server are unnecessary for web hosting.

## Run locally

Use Node.js 22 or newer, npm, and an HTTP server. The following commands build and serve the site on a computer with Python 3.

```sh
npm ci --omit=optional --ignore-scripts
npm run build
python3 -m http.server 4100 --bind 127.0.0.1 --directory dist
```

Open [Document Studio](http://127.0.0.1:4100/). Serve the site over HTTP or HTTPS so the browser can load PDF modules and OCR workers.

## Deploy to Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://dashboard.render.com/blueprint/new?repo=https://github.com/Guna522/document-studio)

The [Blueprint](render.yaml) defines one static site on the `main` branch. It publishes only `dist/`. No database, application server or API key is required.

## Verify a deployment

1. Open a TXT or HTML file, edit it and download a copy.
2. Save a DOCX file and open it again. Try a PDF containing selectable text.
3. Choose **Edit photo text**, open an image with English text, change a detected line and select **Save PNG copy**.
4. Use **Back to documents** to return to the editor.

DOCX import keeps basic formatting. PDF import extracts selectable text and discards the page layout. Photo recognition works best on clear, straight text. The photo editor scales images to a maximum dimension of 2,000 pixels.

## Privacy and dependencies

The editors process documents and images locally. Save copies before leaving the page. The browser loads the PDF reader, OCR worker and English recognition data from the same site.

The build copies [PDF.js](https://github.com/mozilla/pdf.js) and [Tesseract.js](https://github.com/naptha/tesseract.js) browser assets from the versions in the npm lockfile. The bundled [English model](https://github.com/tesseract-ocr/tessdata_fast/blob/main/eng.traineddata) is distributed under the [Apache 2.0 license](vendor/tesseract/lang/LICENSE). The build includes the vendor license files.
