import { createWorker } from "tesseract.js";
import * as pdf from "pdfjs-dist/legacy/build/pdf.mjs";
pdf.GlobalWorkerOptions.workerSrc = "/assets/pages.js";
export async function scan(file, notify, signal) {
  const isPdf = /\.pdf$/i.test(file.name);
  let task,
    worker,
    image,
    expired = false;
  const pages = [],
    canvas = document.createElement("canvas");
  const stop = () => {
    worker?.terminate();
    task?.destroy();
    image?.close();
    canvas.width = canvas.height = 0;
  };
  const assertActive = () => signal.throwIfAborted();
  let abort;
  const cancel = new Promise((_, reject) => {
    abort = () => {
      stop();
      reject(Error("Cancelled"));
    };
  });
  signal.addEventListener("abort", abort, { once: true });
  let timer;
  const bounded = (p, ms = 90000) =>
    Promise.race([
      p,
      cancel,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          expired = true;
          reject(Error("Reader timed out. Use a smaller document."));
        }, ms);
      }),
    ]).finally(() => clearTimeout(timer));
  try {
    assertActive();
    if (file.size > 15 * 1024 * 1024)
      throw Error("Use a file of 15 MB or less.");
    if (!isPdf && !/\.(png|jpe?g)$/i.test(file.name))
      throw Error("Choose a PDF, PNG or JPEG.");
    notify("Opening document…");
    if (isPdf)
      task = pdf.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        isEvalSupported: false,
        useWasm: false,
        enableXfa: false,
        stopAtErrors: true,
        disableFontFace: false,
        useSystemFonts: true,
        maxImageSize: 24000000,
        canvasMaxAreaInBytes: 16000000,
      });
    else image = await bounded(createImageBitmap(file));
    const doc = task ? await bounded(task.promise) : null,
      count = doc?.numPages || 1;
    if (count > 20)
      throw Error(
        "This reader accepts up to 20 pages. Split the file before trying again.",
      );
    notify("Loading English OCR…");
    const { default: language } = await bounded(
      import(
        /* @vite-ignore */ new URL("/assets/english.js", location.origin).href
      ),
    );
    assertActive();
    const loading = createWorker([{ code: "eng", data: language }], 1, {
      workerPath: "/assets/reader.js",
      corePath: "/assets/language-core.js",
      workerBlobURL: false,
      cacheMethod: "none",
      errorHandler: () => {},
    });
    loading.then(
      (w) => {
        if (signal.aborted || expired) w.terminate();
      },
      () => {},
    );
    worker = await bounded(loading);
    for (let i = 1; i <= count; i++) {
      assertActive();
      notify("Reading page " + i + " of " + count + "…");
      const page = doc ? await bounded(doc.getPage(i)) : null;
      const source = page ? page.getViewport({ scale: 1 }) : image;
      const scale = Math.min(
        2200 / Math.max(source.width, source.height),
        Math.sqrt(3100000 / (source.width * source.height)),
        page ? 3 : 2,
      );
      canvas.width = Math.round(source.width * scale);
      canvas.height = Math.round(source.height * scale);
      if (!canvas.width || !canvas.height)
        throw Error("Invalid page dimensions.");
      const ctx = canvas.getContext("2d", { alpha: false });
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (page)
        await bounded(
          page.render({
            canvasContext: ctx,
            canvas,
            viewport: page.getViewport({ scale }),
          }).promise,
        );
      else ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const { data } = await bounded(worker.recognize(canvas));
      pages.push({
        text: data.text.trim(),
        confidence: Math.round(data.confidence),
        url: canvas.toDataURL("image/jpeg", 0.78),
      });
      page?.cleanup();
    }
    return pages;
  } catch (e) {
    if (e.name === "PasswordException")
      throw Error("Unlock the PDF on your device first.");
    if (e.name === "InvalidPDFException")
      throw Error("This PDF is damaged or invalid.");
    if (/^(Use |Choose |This reader|Reader timed|Cancelled)/.test(e.message))
      throw e;
    throw Error(
      "Couldn’t read every page. Try a smaller, unlocked PDF or a clear photo. No records were added.",
    );
  } finally {
    signal.removeEventListener("abort", abort);
    stop();
  }
}
