export const MAX_CV_BYTES = 5 * 1024 * 1024;

export type CvMetadata = { name: string; size: number; version: string; updatedAt: string };

export function cvUploadHeaders(file: File) {
  return { "Content-Type": "application/pdf", "X-CV-Filename": encodeURIComponent(file.name) };
}

export function cvFileError(file: File) {
  if (file.size > MAX_CV_BYTES) return "حجم السيرة الذاتية يجب ألا يزيد عن 5 ميجابايت.";
  if (!/\.pdf$/i.test(file.name) || !file.size || (file.type && file.type !== "application/pdf")) {
    return "اختر ملف PDF صالحًا.";
  }
  return "";
}
