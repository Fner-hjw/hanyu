// Copies the PDF.js worker and character maps into public/pdfjs so PDF import works offline and
// without a CDN. Runs after npm install (postinstall); public/pdfjs is git-ignored.
import { cpSync, existsSync, mkdirSync } from "node:fs";

const src = "node_modules/pdfjs-dist";
if (!existsSync(src)) process.exit(0);
mkdirSync("public/pdfjs", { recursive: true });
cpSync(`${src}/build/pdf.worker.min.mjs`, "public/pdfjs/pdf.worker.min.mjs");
cpSync(`${src}/cmaps`, "public/pdfjs/cmaps", { recursive: true });
console.log("copied PDF.js worker and cmaps to public/pdfjs");
