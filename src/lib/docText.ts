"use client";

/**
 * Plain text from files a learner brings from work. Everything runs in the browser; nothing is
 * uploaded. Supported: .txt/.md/.csv, .html, .docx (Word), .pdf (with a text layer; scanned
 * PDFs have no text to extract).
 */

export const ACCEPT = ".txt,.md,.csv,.htm,.html,.docx,.pdf,text/plain,text/html,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MAX_CHARS = 60000;

export async function fileToText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  let text: string;
  if (name.endsWith(".pdf") || file.type === "application/pdf") text = await pdfText(file);
  else if (name.endsWith(".docx")) text = await docxText(file);
  else if (name.endsWith(".doc")) throw new Error("Old .doc files can't be read in the browser. Save it as .docx or PDF, or paste the text.");
  else if (name.endsWith(".html") || name.endsWith(".htm") || file.type === "text/html") text = htmlText(await file.text());
  else text = await file.text();
  return tidy(text).slice(0, MAX_CHARS);
}

export function htmlText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,style,noscript,nav,footer,header").forEach((n) => n.remove());
  // keep paragraph breaks
  doc.querySelectorAll("p,div,li,br,h1,h2,h3,h4,tr").forEach((n) => n.append("\n"));
  return doc.body?.textContent ?? "";
}

/** collapse whitespace; drop spaces between Chinese characters that PDFs and Word sometimes insert */
export function tidy(t: string): string {
  return t
    .replace(/\r/g, "")
    .replace(/([一-鿿，。、；：！？“”（）])[ \t]+(?=[一-鿿，。、；：！？“”（）])/g, "$1")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* ---------- .docx: a zip archive; the text is in word/document.xml ---------- */

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** read one file out of a zip archive (central directory lookup, stored or deflated) */
export async function unzipEntry(buf: ArrayBuffer, wanted: string): Promise<Uint8Array | null> {
  const v = new DataView(buf);
  const bytes = new Uint8Array(buf);
  // end of central directory record: search backwards for its signature
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("This doesn't look like a Word (.docx) file.");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (name === wanted) {
      const lNameLen = v.getUint16(local + 26, true), lExtraLen = v.getUint16(local + 28, true);
      const start = local + 30 + lNameLen + lExtraLen;
      const raw = bytes.subarray(start, start + size);
      if (method === 0) return raw;
      if (method === 8) return inflateRaw(raw);
      throw new Error("Unsupported compression in this .docx file.");
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

async function docxText(file: File): Promise<string> {
  const xml = await unzipEntry(await file.arrayBuffer(), "word/document.xml");
  if (!xml) throw new Error("No text found in this Word file.");
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(xml), "application/xml");
  const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const paras = [...doc.getElementsByTagNameNS(W, "p")].map((p) =>
    [...p.getElementsByTagNameNS(W, "*")].map((n) => (n.localName === "t" ? n.textContent ?? "" : n.localName === "tab" ? " " : n.localName === "br" ? "\n" : "")).join(""));
  return paras.join("\n");
}

/* ---------- .pdf: PDF.js, loaded only when needed ---------- */

async function pdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), cMapUrl: "/pdfjs/cmaps/", cMapPacked: true });
  const doc = await task.promise;
  const pages: string[] = [];
  for (let i = 1; i <= Math.min(doc.numPages, 60); i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let line = "";
    const lines: string[] = [];
    for (const item of content.items) {
      if (!("str" in item)) continue;
      line += item.str;
      if (item.hasEOL) { lines.push(line); line = ""; }
    }
    if (line) lines.push(line);
    // PDF lines break where the page wraps: rejoin lines that don't end a sentence
    pages.push(lines.reduce((acc, l) => (acc && !/[。！？!?；;：:]\s*$/.test(acc) && /[一-鿿，、]\s*$/.test(acc) ? acc + l : acc + (acc ? "\n" : "") + l), ""));
    if (pages.join("").length > MAX_CHARS) break;
  }
  await task.destroy();
  const text = pages.join("\n\n");
  if (!/[一-鿿]/.test(text)) throw new Error("No Chinese text found in this PDF. If it's a scan, it has no text layer to read.");
  return text;
}
