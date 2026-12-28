export type CropRatio = '3:4' | '1:1';

export interface CropTransform {
  zoom: number;
  offsetX: number;
  offsetY: number;
  ratio?: CropRatio;
}

const RATIO_MAP: Record<CropRatio, number> = {
  '3:4': 3 / 4,
  '1:1': 1,
};

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
    img.src = url;
  });
}

export async function cropFileTo3x4(
  file: File,
  transform: CropTransform = { zoom: 1, offsetX: 0, offsetY: 0 }
): Promise<File> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const natW = img.naturalWidth || 1;
    const natH = img.naturalHeight || 1;

    const targetRatio = RATIO_MAP[transform.ratio || '3:4'];
    let baseW = natW;
    let baseH = natH;
    if (natW / natH > targetRatio) {
      baseW = natH * targetRatio;
    } else {
      baseH = natW / targetRatio;
    }

    const zoom = Math.max(1, transform.zoom);
    const cropW = baseW / zoom;
    const cropH = baseH / zoom;

    const maxPanX = Math.max(0, (natW - cropW) / 2);
    const maxPanY = Math.max(0, (natH - cropH) / 2);
    const sx = Math.min(
      Math.max(0, (natW - cropW) / 2 - transform.offsetX * maxPanX),
      natW - cropW
    );
    const sy = Math.min(
      Math.max(0, (natH - cropH) / 2 - transform.offsetY * maxPanY),
      natH - cropH
    );

    const outW = Math.min(1200, Math.round(cropW));
    const outH = Math.round(outW / targetRatio);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH);

    const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, 0.92)
    );
    if (!blob) return file;

    const ext = mime === 'image/png' ? 'png' : 'jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${baseName}.${ext}`, { type: mime });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
