import { privateHeaders } from "./employer-verification";
import { MAX_CV_BYTES } from "./cv-upload";

export const cvMetadata = { name: true, size: true, version: true, updatedAt: true } as const;
export const profileCvContext = (userId: string) => "profile-cv:" + userId;
export const applicationCvContext = (userId: string, jobId: number) => "application-cv:" + userId + ":" + jobId;

export class CvUploadError extends Error {
  constructor(public status: number) { super("INVALID_CV"); }
}

export async function readCv(request: Request) {
  if (request.headers.get("content-type")?.toLowerCase() !== "application/pdf") throw new CvUploadError(415);
  if (Number(request.headers.get("content-length")) > MAX_CV_BYTES) throw new CvUploadError(413);
  let name: string;
  try { name = decodeURIComponent(request.headers.get("x-cv-filename") ?? "").normalize("NFC").trim(); }
  catch { throw new CvUploadError(400); }
  if (!/^.{1,180}\.pdf$/iu.test(name) || /[\p{Cc}\p{Cf}\\/]/u.test(name)) throw new CvUploadError(400);
  if (!request.body) throw new CvUploadError(400);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_CV_BYTES) {
        await reader.cancel();
        throw new CvUploadError(413);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }

  const bytes = Buffer.concat(chunks, size);
  // Verify the PDF header and trailer, including the pointer to the cross-reference
  // table or stream. MIME type and filename are supplied by the browser.
  const trailer = /startxref[\t \r\n]+(\d+)[\t \r\n]+%%EOF[\t \r\n\f]*$/.exec(bytes.subarray(-4096).toString("latin1"));
  const xref = Number(trailer?.[1]);
  if (!/^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(bytes.subarray(0, 12).toString("latin1")) ||
      !(xref > 0 && xref < size) ||
      !/^(?:xref[\t \r\n]|\d+[\t \r\n]+\d+[\t \r\n]+obj[\t \r\n<])/.test(bytes.subarray(xref, xref + 128).toString("latin1"))) {
    throw new CvUploadError(415);
  }
  return { name, size, bytes };
}

export function cvResponse(bytes: Uint8Array, name: string, download: boolean) {
  const encoded = encodeURIComponent(name).replace(/['()*]/g, c => "%" + c.charCodeAt(0).toString(16));
  const disposition = download ? "attachment" : "inline";
  return new Response(new Uint8Array(bytes), {
    headers: {
      ...privateHeaders,
      "Content-Type": "application/pdf",
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": disposition + "; filename=\"cv.pdf\"; filename*=UTF-8''" + encoded,
      "Cross-Origin-Resource-Policy": "same-origin",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "SAMEORIGIN",
    },
  });
}
