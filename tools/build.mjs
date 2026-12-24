import { installReader } from "@barros/document-reader/assets";
import { build } from "vite";
import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
import { resolve } from "node:path";
const pin = process.env.WORKSPACE_SHA256 || "";
if (pin && !/^[a-f0-9]{64}$/.test(pin)) throw Error("Invalid workspace pin");
const url = "https://barros-remote-gateway.netlify.app";
for (const demo of [false, true]) {
  const dir = demo ? "demo" : "dist";
  await build({
    publicDir: false,
    resolve: {
      dedupe: [
        "react",
        "react-dom",
        "pdfjs-dist",
        "tesseract.js",
        "@barros/document-reader",
      ],
      alias: {
        "legal-extension": resolve(
          !demo && process.env.LEX
            ? process.env.LEX + "/gateway/Private.jsx"
            : "ui/NoExtension.jsx",
        ),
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
  installReader(dir);
  if (!demo && process.env.LEX)
    for (const name of ["@barros/cooperative-runtime", "pdf-lib"])
      fs.appendFileSync(
        dir + "/notices.txt",
        fs.readFileSync(
          resolve(
            process.env.LEX,
            "node_modules",
            name,
            name === "pdf-lib" ? "LICENSE.md" : "LICENSE",
          ),
        ),
      );
  fs.copyFileSync("samples/example.pdf", dir + "/assets/example.pdf");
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
        '<meta name="workspace-pin" content="' +
          pin +
          '">' +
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
