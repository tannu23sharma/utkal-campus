const MAX_IMAGE_DIM = 2048;
const MAX_GUARD_DIM = 8192;
const MAX_GUARD_PIXELS = 64_000_000;
const PDF_IMAGE_MAX_DIM = 2000;
const PDF_IMAGE_JPEG_QUALITY = 0.8;
const MIN_IMAGE_COMPRESS_BYTES = 100 * 1024;
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const MIN_PDF_COMPRESS_BYTES = 5 * 1024 * 1024;
const COMPRESS_TIMEOUT_MS = 8000;

function hasPdfSignature(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, 1024);
  for (let i = 0; i <= limit - 5; i++) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 &&
      bytes[i + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
}

function readImageDimensionsFromHeader(
  buffer: ArrayBuffer,
  mime: string
): { width: number; height: number } | null {
  const bytes = new Uint8Array(buffer);
  if (mime === 'image/png' && bytes.length >= 24) {
    const view = new DataView(buffer);
    const w = view.getUint32(16, false);
    const h = view.getUint32(20, false);
    if (w > 0 && h > 0) return { width: w, height: h };
  }
  if (mime === 'image/jpeg') {
    let offset = 2;
    while (offset + 8 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = bytes[offset + 1];
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x00) {
        offset += 2;
        continue;
      }
      const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
      if (segLen < 2) break;
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 9 <= bytes.length) {
        const h = (bytes[offset + 5] << 8) | bytes[offset + 6];
        const w = (bytes[offset + 7] << 8) | bytes[offset + 8];
        if (w > 0 && h > 0) return { width: w, height: h };
      }
      offset += 2 + segLen;
    }
  }
  return null;
}

async function compressImageFile(file: File): Promise<File> {
  if (
    typeof createImageBitmap !== 'function' ||
    typeof document === 'undefined'
  ) {
    return file;
  }
  const headerBuf = await file.slice(0, 65536).arrayBuffer();
  const dims = readImageDimensionsFromHeader(headerBuf, file.type);
  if (
    dims &&
    (dims.width > MAX_GUARD_DIM ||
      dims.height > MAX_GUARD_DIM ||
      dims.width * dims.height > MAX_GUARD_PIXELS)
  ) {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(
      1,
      MAX_IMAGE_DIM / Math.max(bitmap.width, bitmap.height)
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);

    const quality = file.size > 1_500_000 ? 0.76 : 0.84;
    const candidates: { blob: Blob; mime: string; ext: string }[] = [];
    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality)
    );
    if (webpBlob && webpBlob.size > 0) {
      candidates.push({ blob: webpBlob, mime: 'image/webp', ext: '.webp' });
    }
    if (file.type === 'image/jpeg') {
      const jpegBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality)
      );
      if (jpegBlob && jpegBlob.size > 0) {
        candidates.push({ blob: jpegBlob, mime: 'image/jpeg', ext: '.jpg' });
      }
    }
    candidates.sort((a, b) => a.blob.size - b.blob.size);
    const best = candidates[0];
    if (!best || best.blob.size >= file.size) {
      return file;
    }
    const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
    return new File([best.blob], `${baseName}${best.ext}`, {
      type: best.mime,
      lastModified: file.lastModified,
    });
  } finally {
    bitmap.close?.();
  }
}

async function reencodeBitmapToJpegBytes(
  source: ImageBitmap | ImageData,
  width: number,
  height: number
): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  const scale = Math.min(1, PDF_IMAGE_MAX_DIM / Math.max(width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  if (source instanceof ImageData) {
    const tmp = document.createElement('canvas');
    tmp.width = source.width;
    tmp.height = source.height;
    const tctx = tmp.getContext('2d');
    if (!tctx) return null;
    tctx.putImageData(source, 0, 0);
    ctx.drawImage(tmp, 0, 0, targetW, targetH);
  } else {
    ctx.drawImage(source, 0, 0, targetW, targetH);
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', PDF_IMAGE_JPEG_QUALITY)
  );
  if (!blob || blob.size === 0) return null;
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    width: targetW,
    height: targetH,
  };
}

import type { PDFDict, PDFDocument } from 'pdf-lib';

async function optimizePdfEmbeddedImages(doc: PDFDocument): Promise<void> {
  if (
    typeof createImageBitmap !== 'function' ||
    typeof document === 'undefined'
  ) {
    return;
  }
  const { PDFArray, PDFName, PDFNumber, PDFRawStream } = await import(
    'pdf-lib'
  );
  const { inflate } = await import('pako');

  const getNum = (dict: PDFDict, key: string): number | null => {
    const val = dict.lookup(PDFName.of(key));
    return val instanceof PDFNumber ? val.asNumber() : null;
  };

  const getFilters = (dict: PDFDict): string[] => {
    const f = dict.lookup(PDFName.of('Filter'));
    if (f instanceof PDFName) return [f.decodeText()];
    if (f instanceof PDFArray) {
      const out: string[] = [];
      for (let i = 0; i < f.size(); i++) {
        const item = f.lookup(i);
        if (item instanceof PDFName) out.push(item.decodeText());
      }
      return out;
    }
    return [];
  };

  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const dict = obj.dict;
    const subtype = dict.lookup(PDFName.of('Subtype'));
    if (!(subtype instanceof PDFName) || subtype.decodeText() !== 'Image')
      continue;
    if (
      dict.has(PDFName.of('SMask')) ||
      dict.has(PDFName.of('Mask')) ||
      dict.has(PDFName.of('Decode')) ||
      dict.has(PDFName.of('DecodeParms'))
    ) {
      continue;
    }
    const width = getNum(dict, 'Width');
    const height = getNum(dict, 'Height');
    const bpc = getNum(dict, 'BitsPerComponent') ?? 8;
    if (!width || !height || width <= 200 || height <= 200 || bpc !== 8)
      continue;
    if (
      width > MAX_GUARD_DIM ||
      height > MAX_GUARD_DIM ||
      width * height > MAX_GUARD_PIXELS
    )
      continue;

    const cs = dict.lookup(PDFName.of('ColorSpace'));
    const csName = cs instanceof PDFName ? cs.decodeText() : '';
    if (csName !== 'DeviceRGB' && csName !== 'DeviceGray') continue;
    const channels = csName === 'DeviceGray' ? 1 : 3;

    const filters = getFilters(dict);
    const raw = obj.getContents();
    if (raw.byteLength < 12000) continue;

    try {
      let encoded: { bytes: Uint8Array; width: number; height: number } | null =
        null;
      if (filters.length === 1 && filters[0] === 'DCTDecode') {
        const blob = new Blob([new Uint8Array(raw)], { type: 'image/jpeg' });
        const bmp = await createImageBitmap(blob);
        try {
          encoded = await reencodeBitmapToJpegBytes(bmp, bmp.width, bmp.height);
        } finally {
          bmp.close?.();
        }
      } else if (filters.length === 1 && filters[0] === 'FlateDecode') {
        const pixels = inflate(raw);
        if (pixels.length === width * height * channels) {
          const rgba = new Uint8ClampedArray(width * height * 4);
          for (let i = 0, p = 0; i < rgba.length; i += 4, p += channels) {
            rgba[i] = pixels[p];
            rgba[i + 1] = channels === 1 ? pixels[p] : pixels[p + 1];
            rgba[i + 2] = channels === 1 ? pixels[p] : pixels[p + 2];
            rgba[i + 3] = 255;
          }
          encoded = await reencodeBitmapToJpegBytes(
            new ImageData(rgba, width, height),
            width,
            height
          );
        }
      }

      if (encoded && encoded.bytes.byteLength < raw.byteLength) {
        dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
        dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
        dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
        dict.set(PDFName.of('Width'), PDFNumber.of(encoded.width));
        dict.set(PDFName.of('Height'), PDFNumber.of(encoded.height));
        dict.set(PDFName.of('Length'), PDFNumber.of(encoded.bytes.byteLength));
        doc.context.assign(ref, PDFRawStream.of(dict, encoded.bytes));
      }
    } catch {
    }
  }
}

async function compressPdfFile(file: File): Promise<File> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!hasPdfSignature(bytes)) {
    return file;
  }
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(bytes, {
    ignoreEncryption: false,
    updateMetadata: false,
  });
  await optimizePdfEmbeddedImages(doc);
  const compressed = await doc.save({ useObjectStreams: true });
  if (
    !compressed ||
    compressed.byteLength === 0 ||
    compressed.byteLength >= file.size ||
    !hasPdfSignature(compressed)
  ) {
    return file;
  }
  return new File([new Uint8Array(compressed).buffer], file.name || 'document.pdf', {
    type: 'application/pdf',
    lastModified: file.lastModified,
  });
}

export async function compressForUpload(file: File): Promise<File> {
  if (!file || typeof file.size !== 'number') {
    return file;
  }
  const name = (file.name || '').toLowerCase();
  const type = (file.type || '').toLowerCase();
  const isCompressibleImage =
    type === 'image/jpeg' || type === 'image/png' || type === 'image/webp';
  const isPdf = type === 'application/pdf' || name.endsWith('.pdf');
  if (isCompressibleImage && file.size < MIN_IMAGE_COMPRESS_BYTES) {
    return file;
  }
  if (isPdf && file.size < MIN_PDF_COMPRESS_BYTES) {
    return file;
  }
  let finalFile = file;
  if (!isCompressibleImage && !isPdf) {
    if (finalFile.size > MAX_UPLOAD_BYTES) {
      throw new Error('Maximum file size is 50MiB.');
    }
    return finalFile;
  }
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const task = isCompressibleImage
      ? compressImageFile(file)
      : compressPdfFile(file);
    const result = await Promise.race([
      task,
      new Promise<File>((resolve) => {
        timeoutId = setTimeout(() => resolve(file), COMPRESS_TIMEOUT_MS);
      }),
    ]);
    finalFile = result && result.size > 0 && result.size < file.size ? result : file;
  } catch {
    finalFile = file;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
  if (finalFile.size > MAX_UPLOAD_BYTES) {
    throw new Error('Maximum file size is 50MiB.');
  }
  return finalFile;
}
