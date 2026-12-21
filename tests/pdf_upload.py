"""Browser checks for a running Document Studio site. No user documents are needed."""

import base64
from io import BytesIO
from shutil import which
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas


def make_pdf(page, kinds):
    """Generate PDFs with real text and/or a raster image without a text layer."""
    pdf = BytesIO()
    doc = Canvas(pdf, pagesize=(600, 300))
    for number, kind in enumerate(kinds, 1):
        if kind == "text":
            doc.setFont("Helvetica", 24)
            doc.drawString(45, 200, f"Selectable page {number}")
        elif kind == "scan":
            png = page.evaluate("""() => {
              const c = document.createElement('canvas');
              c.width = 1200; c.height = 600;
              const ctx = c.getContext('2d');
              ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 1200, 600);
              ctx.fillStyle = 'black'; ctx.font = 'bold 64px Arial';
              ctx.fillText('SCANNED REPORT', 90, 200);
              ctx.fillText('DOCUMENT STUDIO', 90, 340);
              return c.toDataURL().split(',')[1];
            }""")
            doc.drawImage(ImageReader(BytesIO(base64.b64decode(png))), 0, 0, 600, 300)
        doc.showPage()
    doc.save()
    return pdf.getvalue()


def test_site(url):
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=which("chromium"))
        page = browser.new_page()
        errors = []
        requests = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: requests.append((request.method, request.url)))
        page.set_default_timeout(90000)
        expect.set_options(timeout=90000)
        assert page.goto(url).ok
        title, editor = page.locator("#title"), page.locator("#editor")

        def choose(button, name, data):
            with page.expect_file_chooser() as picker:
                page.locator(button).click()
            picker.value.set_files({"name": name, "mimeType": "application/pdf", "buffer": data})

        choose("#uploadPdf", "Text.PDF", make_pdf(page, ["text"]))
        expect(editor).to_contain_text("Selectable page 1")
        assert not any("/vendor/tesseract/" in path for _, path in requests)
        print("Selectable PDF via Upload PDF passed", flush=True)

        mixed = make_pdf(page, ["text", "scan", "text"])
        choose("#open", "Mixed.pdf", mixed)
        expect(title).to_have_value("Mixed")
        text = editor.inner_text()
        assert text.index("Selectable page 1") < text.index("SCANNED REPORT") < text.index("Selectable page 3")
        print("Mixed pages via Open passed", flush=True)

        scan = make_pdf(page, ["scan"])
        page.evaluate("""data => {
          const transfer = new DataTransfer();
          const bytes = Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
          transfer.items.add(new File([bytes], 'Photo', {type:'application/pdf'}));
          document.dispatchEvent(new DragEvent('drop', {dataTransfer:transfer}));
        }""", base64.b64encode(scan).decode())
        expect(title).to_have_value("Photo")
        expect(editor).to_contain_text("SCANNED REPORT")
        with page.expect_download() as saved:
            page.click("#txt")
        assert b"SCANNED REPORT" in saved.value.path().read_bytes()
        choose("#uploadPdf", "Broken.pdf", b"not a valid PDF")
        expect(page.locator("#status")).to_contain_text("Could not open")
        expect(editor).to_contain_text("SCANNED REPORT")
        expect(title).to_have_value("Photo")
        print("Dropped scan, text export and failed-import recovery passed", flush=True)

        page.click("#photo")
        expect(page.locator("h1")).to_have_text("Photo Text")
        choose("#open", "Mixed.pdf", mixed)
        expect(page.locator("#pageCount")).to_have_text("of 3")
        page.click("#next")
        expect(page.locator("#list")).to_contain_text("SCANNED REPORT")
        expect(page.locator("#pdfPage")).to_have_value("2")
        page.locator("#replacement").fill("REVISED")
        page.once("dialog", lambda dialog: dialog.dismiss())
        page.click("#previous")
        expect(page.locator("#pdfPage")).to_have_value("2")
        expect(page.locator("#replacement")).to_have_value("REVISED")
        with page.expect_download() as edited:
            page.click("#save")
        assert edited.value.suggested_filename == "Mixed-page-2-edited.png"
        assert edited.value.path().read_bytes().startswith(b"\x89PNG")
        for width in (1280, 390, 320):
            page.set_viewport_size({"width": width, "height": 850})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert not errors, errors
        for method, path in requests:
            if path.startswith("http"):
                assert method == "GET" and urlsplit(path).netloc == urlsplit(url).netloc, path
        print("Photo page navigation, edit protection, export and local processing passed", flush=True)
        browser.close()


if __name__ == "__main__":
    test_site(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4100/")
