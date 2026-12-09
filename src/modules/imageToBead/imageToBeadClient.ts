import type { PaletteColor, StitchLayout } from '../../types/pattern';
import type {
  ImageToBeadWorkerRequest,
  ImageToBeadWorkerResponse,
} from './imageToBeadWorker';

export interface DecodedImageSource {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  previewUrl: string;
}

/**
 * Decodes a user-uploaded photo into raw RGBA pixel data (downscaled to max 600px
 * for instant responsive processing in mobile browsers).
 */
export async function decodeImageFile(file: File): Promise<DecodedImageSource> {
  const previewUrl = URL.createObjectURL(file);
  const img = new Image();
  img.src = previewUrl;

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('No se pudo leer esta imagen. Prueba con una foto JPG o PNG.'));
  });

  const maxSide = 600;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight, 1));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo procesar la imagen en el navegador.');

  ctx.drawImage(img, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);

  return {
    data: imgData.data,
    width,
    height,
    previewUrl,
  };
}

/**
 * Runs geometric image-to-bead resampling + CIELAB quantization + morphological cleanup
 * inside a dedicated Web Worker so the UI stays 60fps smooth on phones and laptops.
 */
export function convertImageToBeadsInWorker(params: {
  source: DecodedImageSource;
  layout: StitchLayout;
  maxColors: number;
  useBeadBox: boolean;
  beadBoxPalette: PaletteColor[];
  cleanSpeckles: boolean;
  ignoreWhiteBackground: boolean;
}): Promise<ImageToBeadWorkerResponse> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./imageToBeadWorker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent<ImageToBeadWorkerResponse>) => {
      worker.terminate();
      resolve(event.data);
    };

    worker.onerror = (err) => {
      worker.terminate();
      reject(new Error(err.message || 'Error al convertir la foto en patrón.'));
    };

    const request: ImageToBeadWorkerRequest = {
      imageData: params.source.data,
      imgWidth: params.source.width,
      imgHeight: params.source.height,
      rows: params.layout.rows,
      cols: params.layout.cols,
      stitch: params.layout.stitch,
      bounds: params.layout.bounds,
      cellCoords: params.layout.cells.map((c) => ({
        key: c.key,
        row: c.row,
        col: c.col,
        cx: c.cx,
        cy: c.cy,
      })),
      maxColors: params.maxColors,
      useBeadBox: params.useBeadBox,
      beadBoxPalette: params.beadBoxPalette,
      cleanSpeckles: params.cleanSpeckles,
      ignoreWhiteBackground: params.ignoreWhiteBackground,
    };

    worker.postMessage(request);
  });
}
