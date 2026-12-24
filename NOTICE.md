# Dependencies and attribution

The [locked inventory](docs/dependencies.json) lists runtime, optional and development packages. Exact versions and integrity hashes are in package-lock.json. Node, npm, Chrome and the optional Tailscale client are separate prerequisites. Tailscale use is subject to the operator's provider agreement. No native provider, customer data or private product is distributed here.

The build generates notices.txt in each output for React, React DOM, Scheduler, Lucide, Inter, Source Serif 4, Papa Parse, PDF.js, Tesseract.js, its core, and the private client's SimpleWebAuthn browser library where used. See [public notices](https://barros-remote-gateway.netlify.app/notices.txt). The [PDF.js](https://github.com/mozilla/pdf.js) and [Tesseract.js](https://github.com/naptha/tesseract.js) projects provide rasterization and recognition. The worker receives a local initialization shim in @barros/document-reader/language. English trained data is the compressed integer English file from @tesseract.js-data/eng, derived from [tessdata](https://github.com/tesseract-ocr/tessdata). Respect upstream Apache 2.0, MIT, ISC and font licenses and bundled notices. No generative model weights are included.

Sample document is fictional. Recreate it with Python 3, Pillow and ReportLab via tools/sample.py. Badge origins are recorded in [sources.txt](docs/badges/sources.txt).

Both vendor archives contain BARROS evaluation source and their original license. The full private application, runtime, credentials and installation are excluded.
