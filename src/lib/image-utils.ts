export interface ProcessedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
}

export async function compressImageFile(
  file: File,
  maxDimension = 960,
  quality = 0.78
): Promise<string> {
  const result = await processImageUpload(file, { maxDimension, quality });
  return result.dataUrl;
}

export async function processImageUpload(
  file: File,
  options?: {
    maxDimension?: number;
    quality?: number;
    maxBytes?: number;
    onProgress?: (percent: number) => void;
  }
): Promise<ProcessedImageResult> {
  const maxDimension = options?.maxDimension ?? 1440;
  let quality = options?.quality ?? 0.82;
  const maxBytes = options?.maxBytes ?? 620 * 1024;
  const onProgress = options?.onProgress;

  onProgress?.(10);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        const readPct = 10 + Math.round((ev.loaded / ev.total) * 35);
        onProgress(Math.min(45, readPct));
      }
    };
    reader.onload = () => {
      onProgress?.(55);
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image.'));
      img.onload = () => {
        onProgress?.(70);
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const raw = reader.result as string;
          onProgress?.(100);
          resolve({
            dataUrl: raw,
            width,
            height,
            sizeBytes: raw.length,
            mimeType: file.type || 'image/jpeg',
          });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        onProgress?.(85);

        let compressed = canvas.toDataURL('image/jpeg', quality);
        // Step down quality cleanly if over Firestore-friendly ceiling
        while (compressed.length > maxBytes && quality > 0.45) {
          quality = Math.max(0.42, quality - 0.12);
          compressed = canvas.toDataURL('image/jpeg', quality);
        }

        const base64Part = compressed.split(',')[1] || '';
        const sizeBytes = Math.round((base64Part.length * 3) / 4);
        onProgress?.(100);
        resolve({
          dataUrl: compressed,
          width,
          height,
          sizeBytes,
          mimeType: 'image/jpeg',
        });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export async function measureImageUrl(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve({ width: img.naturalWidth || 1200, height: img.naturalHeight || 1600 });
    img.onerror = () => resolve({ width: 1200, height: 1600 });
    img.src = url;
  });
}
