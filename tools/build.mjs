import { build } from "vite";
import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
import { resolve } from "node:path";
const url = "https://barros-remote-gateway.netlify.app";
for (const demo of [false, true]) {
  const dir = demo ? "demo" : "dist";
  await build({
    publicDir: false,
    resolve: {
      alias: {
        "gateway-client": resolve(demo ? "ui/demo.js" : "ui/private.js"),
      },
    },
    define: { DEMO: JSON.stringify(demo) },
    build: { outDir: dir, emptyOutDir: true, sourcemap: false },
  });
  const licenses = [
    "papaparse",
    "tesseract.js",
    "tesseract.js-core",
    "pdfjs-dist",
    "react",
    "react-dom",
    "scheduler",
    "lucide-react",
    "@fontsource-variable/inter",
    "@fontsource-variable/source-serif-4",
    ...(demo ? [] : ["@simplewebauthn/browser"]),
  ];
  const notices = licenses
    .map(
      (pkg) =>
        pkg +
        "\n" +
        fs.readFileSync(
          "node_modules/" +
            pkg +
            "/LICENSE" +
            (pkg.includes("webauthn") || pkg === "tesseract.js" ? ".md" : ""),
          "utf8",
        ),
    )
    .join("\n\n");
  fs.writeFileSync(dir + "/notices.txt", notices);
  const assets = dir + "/assets/";
  for (const [src, target] of Object.entries({
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs": "pages.js",
    "tesseract.js/dist/worker.min.js": "reader.js",
    "tesseract.js-core/tesseract-core-lstm.wasm.js": "language-core.js",
  }))
    fs.copyFileSync("node_modules/" + src, assets + target);
  // Tesseract.js 7.0.0 accepts bytes at loadLanguage but uses .data as
  // the name during initialize. Supply only the language ID for that step.
  fs.writeFileSync(
    assets + "reader.js",
    fs.readFileSync("tools/language.js", "utf8") +
      "\n" +
      fs.readFileSync(assets + "reader.js", "utf8"),
  );
  fs.copyFileSync("samples/example.pdf", assets + "example.pdf");
  fs.appendFileSync(
    dir + "/notices.txt",
    "\nEnglish trained data (tessdata) • Apache-2.0 • https://github.com/tesseract-ocr/tessdata\n" +
      fs.readFileSync(
        "node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt",
        "utf8",
      ),
  );
  fs.writeFileSync(
    assets + "english.js",
    'export default Uint8Array.from(atob("' +
      fs
        .readFileSync(
          "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
        )
        .toString("base64") +
      '"),c=>c.charCodeAt(0));',
  );
  const svg = (w, h, body) =>
    new Resvg(
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        w +
        '" height="' +
        h +
        '" viewBox="0 0 ' +
        w +
        " " +
        h +
        '"><rect width="100%" height="100%" fill="#043727"/>' +
        body +
        "</svg>",
    )
      .render()
      .asPng();
  const mark =
    '<path d="M12 29 50 10 88 29 50 48ZM12 49 50 68 88 49M12 69 50 88 88 69" fill="none" stroke="#b8f6da" stroke-width="5" stroke-linejoin="round"/>';
  for (const [name, w] of Object.entries({ touch: 180, icon: 192, large: 512 }))
    fs.writeFileSync(
      dir + "/" + name + ".png",
      svg(w, w, '<g transform="scale(' + w / 100 + ')">' + mark + "</g>"),
    );
  fs.writeFileSync(
    dir + "/app.webmanifest",
    JSON.stringify({
      name: "BARROS Remote Gateway",
      short_name: "Gateway",
      display: "standalone",
      start_url: "/",
      theme_color: "#043727",
      background_color: "#fafaf7",
      icons: [
        { src: "/icon.png", sizes: "192x192", type: "image/png" },
        { src: "/large.png", sizes: "512x512", type: "image/png" },
      ],
    }),
  );
  if (!demo) continue;
  fs.writeFileSync(
    dir + "/share.png",
    svg(
      1200,
      630,
      '<g transform="translate(90 100) scale(1.25)">' +
        mark +
        '</g><g fill="white" font-family="Georgia"><text x="92" y="370" font-size="114">Remote Gateway</text><text x="96" y="472" font-size="40" fill="#b8f6da">BARROS  /  Interactive demonstration</text></g>',
    ),
  );
  const path = dir + "/index.html";
  fs.writeFileSync(
    path,
    fs
      .readFileSync(path, "utf8")
      .replace(
        "</head>",
        '<meta property="og:title" content="BARROS Remote Gateway"><meta property="og:description" content="Explore a simulated installation with sample data."><meta property="og:type" content="website"><meta property="og:url" content="' +
          url +
          '/"><meta property="og:image" content="' +
          url +
          '/share.png"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="' +
          url +
          '/share.png"></head>',
      ),
  );
  fs.writeFileSync(
    dir + "/_headers",
    `/*
  Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'none'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), publickey-credentials-get=()
`,
  );
}
