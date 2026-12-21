# Document Studio

[Open Document Studio](https://guna522.github.io/document-studio/)

Document Studio edits text and images in the browser. The static website includes the document editor and the photo text editor. The Windows launcher and local server are unnecessary for web hosting.

## Open a PDF

- Use **Upload PDF**, **Open**, or drag a PDF onto the document editor. The editor imports text in page order. For pages without selectable text it automatically recognizes English text using OCR. Review the result before saving. Images and page layout do not carry over to the text editor.
- For the original layout, choose **Edit photo text** → **Open image or PDF**. Use the page controls to find a page. Save edits to that page as a PNG before moving to another page.

Choose an unlocked PDF. Files stay on your device. The first scan may take longer while the browser downloads the recognition model.

## Run locally

Use Node.js 22 or newer, npm, and an HTTP server. The following commands build and serve the site on a computer with Python 3.

```sh
npm ci --omit=optional --ignore-scripts
npm run build
python3 -m http.server 4100 --bind 127.0.0.1 --directory dist
```

Open [Document Studio](http://127.0.0.1:4100/). Serve the site over HTTP or HTTPS so the browser can load PDF modules and OCR workers.

## Publish updates on GitHub Pages

GitHub Pages serves the root of the [gh-pages branch](https://github.com/Guna522/document-studio/tree/gh-pages) over HTTPS. The source lives on `main`. Publishing is a separate step after changing the source.

1. Run the clean install and build commands above on `main`.
2. In a separate checkout of `gh-pages`, replace the website files with the contents of `dist/`. Keep the empty `.nojekyll` file at the root of the branch.
3. Review the changes, commit and push to `gh-pages`. Only the built files and `.nojekyll` belong there.
4. Check the [Pages deployment](https://github.com/Guna522/document-studio/deployments) and verify the public site.

## Verify a deployment

1. Open a TXT or HTML file, edit it and download a copy.
2. Save a DOCX file and open it again. Try a PDF with selectable text and an English scan on separate pages.
3. Choose **Edit photo text**, open an image with English text, change a detected line and select **Save PNG copy**.
4. Use **Back to documents** to return to the editor.

DOCX import keeps basic formatting. Recognition works best on clear, straight text. The photo editor scales images to a maximum dimension of 2,000 pixels.

The optional browser test uses Python 3, Playwright, Chromium and ReportLab. With the local server running, run `python3 tests/pdf_upload.py`. To test a deployment, pass its URL as the first argument. The test generates its own PDF samples.

## Privacy and dependencies

The editors process documents and images locally. Save copies before leaving the page. The browser loads the PDF reader, OCR worker and English recognition data from the same site.

The build copies [PDF.js](https://github.com/mozilla/pdf.js) and [Tesseract.js](https://github.com/naptha/tesseract.js) browser assets from the versions in the npm lockfile. The bundled [English model](https://github.com/tesseract-ocr/tessdata_fast/blob/main/eng.traineddata) is distributed under the [Apache 2.0 license](vendor/tesseract/lang/LICENSE). The build includes the vendor license files.
