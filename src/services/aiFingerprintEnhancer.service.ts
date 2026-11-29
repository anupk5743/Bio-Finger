
export interface AIEnhancementResult {
  enhancedImage: string;
  originalImage: string;
  clarityScore: number;
  ridgeCountEstimate: number;
  processingTimeMs: number;
}

export class AIFingerprintEnhancer {
  private static percentile(
    values: number[],
    percent: number
  ): number {
    if (!values.length) return 0;

    values.sort((a, b) => a - b);

    const index = Math.min(
      values.length - 1,
      Math.max(0, Math.floor((percent / 100) * values.length))
    );

    return values[index];
  }

  private static async loadImage(
    source: string
  ): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image();

      image.onload = () => resolve(image);
      image.onerror = () => reject(
        new Error('Unable to load fingerprint image.')
      );

      image.src = source;
    });
  }

  static async enhance(dataUrl: string): Promise<string> {
    if (
      !dataUrl ||
      typeof window === 'undefined' ||
      !dataUrl.startsWith('data:image/')
    ) {
      return dataUrl;
    }

    try {
      const image = await this.loadImage(dataUrl);

      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;

      if (!width || !height) return dataUrl;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext('2d', {
        willReadFrequently: true,
      });

      if (!context) return dataUrl;

      context.drawImage(image, 0, 0, width, height);

      const imageData = context.getImageData(
        0,
        0,
        width,
        height
      );

      const pixels = imageData.data;
      const totalPixels = width * height;

      const gray = new Float32Array(totalPixels);
      const samples: number[] = [];
      const borderSamples: number[] = [];
      const centerSamples: number[] = [];

      const sampleStep = Math.max(
        1,
        Math.floor(Math.sqrt(totalPixels / 12000))
      );

      // 1. Grayscale luminance extraction & Polarity detection
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const index = y * width + x;
          const pixel = index * 4;

          const value =
            pixels[pixel] * 0.299 +
            pixels[pixel + 1] * 0.587 +
            pixels[pixel + 2] * 0.114;

          gray[index] = value;

          if (
            x % sampleStep === 0 &&
            y % sampleStep === 0
          ) {
            samples.push(value);

            if (
              x < width * 0.08 ||
              x > width * 0.92 ||
              y < height * 0.08 ||
              y > height * 0.92
            ) {
              borderSamples.push(value);
            } else {
              centerSamples.push(value);
            }
          }
        }
      }

      // 2. Detect image polarity (scanner glass light vs dark)
      const borderMedian = this.percentile(
        [...borderSamples],
        50
      );

      const centerMedian = this.percentile(
        [...centerSamples],
        50
      );

      const invert =
        borderSamples.length > 0 &&
        centerSamples.length > 0 &&
        borderMedian > centerMedian;

      // Normalized luminance array: ridges = high, valleys/glass = low
      const normalized = new Float32Array(totalPixels);
      for (let i = 0; i < totalPixels; i++) {
        normalized[i] = invert ? (255 - gray[i]) : gray[i];
      }

      // 3. Fingerprint Foreground Segmentation Mask
      // Discards all sensor glass smudge, dust, and border background artifacts
      const mask = new Float32Array(totalPixels);
      const blockSize = 8;
      for (let by = 0; by < height; by += blockSize) {
        for (let bx = 0; bx < width; bx += blockSize) {
          let sum = 0;
          let sumSq = 0;
          let count = 0;
          for (let dy = 0; dy < blockSize && by + dy < height; dy++) {
            for (let dx = 0; dx < blockSize && bx + dx < width; dx++) {
              const val = normalized[(by + dy) * width + (bx + dx)];
              sum += val;
              sumSq += val * val;
              count++;
            }
          }
          const mean = sum / count;
          const variance = (sumSq / count) - (mean * mean);
          const isForeground = variance > 22 && mean > 16;

          for (let dy = 0; dy < blockSize && by + dy < height; dy++) {
            for (let dx = 0; dx < blockSize && bx + dx < width; dx++) {
              mask[(by + dy) * width + (bx + dx)] = isForeground ? 1 : 0;
            }
          }
        }
      }

      // 4. Sobel Gradient & Local Ridge Orientation Field
      // Measures precise physical angle theta along every ridge
      const gx = new Float32Array(totalPixels);
      const gy = new Float32Array(totalPixels);
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * width + x;
          gx[idx] =
            -normalized[(y - 1) * width + (x - 1)] + normalized[(y - 1) * width + (x + 1)]
            - 2 * normalized[y * width + (x - 1)] + 2 * normalized[y * width + (x + 1)]
            - normalized[(y + 1) * width + (x - 1)] + normalized[(y + 1) * width + (x + 1)];

          gy[idx] =
            -normalized[(y - 1) * width + (x - 1)] - 2 * normalized[(y - 1) * width + x] - normalized[(y - 1) * width + (x + 1)]
            + normalized[(y + 1) * width + (x - 1)] + 2 * normalized[(y + 1) * width + x] + normalized[(y + 1) * width + (x + 1)];
        }
      }

      const orientation = new Float32Array(totalPixels);
      const radius = 3;
      for (let y = radius; y < height - radius; y++) {
        for (let x = radius; x < width - radius; x++) {
          const idx = y * width + x;
          if (mask[idx] === 0) continue;

          let gxx = 0;
          let gyy = 0;
          let gxy = 0;

          for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
              const sIdx = (y + dy) * width + (x + dx);
              const xVal = gx[sIdx];
              const yVal = gy[sIdx];
              gxx += xVal * xVal;
              gyy += yVal * yVal;
              gxy += xVal * yVal;
            }
          }

          const vx = 2 * gxy;
          const vy = gxx - gyy;
          orientation[idx] = 0.5 * Math.atan2(vx, vy) + Math.PI / 2;
        }
      }

      // 5. Directional Coherent Ridge Filtering & Gap Reconstruction
      // Filters along ridge angle theta to bridge broken lines and eliminate noise
      const smoothedRidges = new Float32Array(totalPixels);
      const filterLength = 4;
      const kernel = [0.06, 0.12, 0.20, 0.24, 0.20, 0.12, 0.06];

      for (let y = filterLength; y < height - filterLength; y++) {
        for (let x = filterLength; x < width - filterLength; x++) {
          const idx = y * width + x;
          if (mask[idx] === 0) {
            smoothedRidges[idx] = 0;
            continue;
          }

          const angle = orientation[idx];
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);

          // Sample along ridge path (connects broken lines, removes grain/blur)
          let sumAlong = 0;
          let weightAlong = 0;
          for (let step = -3; step <= 3; step++) {
            const sx = Math.round(x + step * cosA);
            const sy = Math.round(y + step * sinA);
            if (sx >= 0 && sx < width && sy >= 0 && sy < height) {
              const w = kernel[step + 3];
              sumAlong += normalized[sy * width + sx] * w;
              weightAlong += w;
            }
          }

          const valAlong = weightAlong > 0 ? (sumAlong / weightAlong) : normalized[idx];

          // Sample orthogonal to ridge (maximizes ridge-to-valley sharpness)
          const perpCos = -sinA;
          const perpSin = cosA;
          const perpStep = 2.0;
          const p1x = Math.round(x + perpStep * perpCos);
          const p1y = Math.round(y + perpStep * perpSin);
          const p2x = Math.round(x - perpStep * perpCos);
          const p2y = Math.round(y - perpStep * perpSin);

          let valleyVal = 0;
          let valleyCount = 0;
          if (p1x >= 0 && p1x < width && p1y >= 0 && p1y < height) {
            valleyVal += normalized[p1y * width + p1x];
            valleyCount++;
          }
          if (p2x >= 0 && p2x < width && p2y >= 0 && p2y < height) {
            valleyVal += normalized[p2y * width + p2x];
            valleyCount++;
          }
          const avgValley = valleyCount > 0 ? (valleyVal / valleyCount) : valAlong;

          // Unsharp sharpening: enhances line precision and sharpness
          const sharpened = valAlong + 1.25 * (valAlong - avgValley);
          smoothedRidges[idx] = sharpened;
        }
      }

      // 6. Contrast Limits from Clean Ridge Samples
      const foregroundSamples: number[] = [];
      for (let i = 0; i < totalPixels; i++) {
        if (mask[i] > 0) {
          foregroundSamples.push(smoothedRidges[i]);
        }
      }

      if (foregroundSamples.length < 50) return dataUrl;

      const pLow = this.percentile(foregroundSamples, 15);
      const pHigh = this.percentile(foregroundSamples, 88);
      const pRange = Math.max(10, pHigh - pLow);

      // 7. 2x Super-Resolution Rendering with Vector-like Smoothstep Curves
      // Outputs ultra-sharp, crisp, clean white lines on pure pitch black (#000000)
      const scale = 2;
      const outWidth = width * scale;
      const outHeight = height * scale;

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outWidth;
      outCanvas.height = outHeight;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return dataUrl;

      const outImageData = outCtx.createImageData(outWidth, outHeight);
      const outPixels = outImageData.data;

      for (let oy = 0; oy < outHeight; oy++) {
        const srcY = Math.min(height - 1, Math.max(0, oy / scale));
        const y0 = Math.floor(srcY);
        const y1 = Math.min(height - 1, y0 + 1);
        const wy1 = srcY - y0;
        const wy0 = 1 - wy1;

        for (let ox = 0; ox < outWidth; ox++) {
          const srcX = Math.min(width - 1, Math.max(0, ox / scale));
          const x0 = Math.floor(srcX);
          const x1 = Math.min(width - 1, x0 + 1);
          const wx1 = srcX - x0;
          const wx0 = 1 - wx1;

          // Bilinear interpolation
          const val =
            wy0 * (wx0 * smoothedRidges[y0 * width + x0] + wx1 * smoothedRidges[y0 * width + x1]) +
            wy1 * (wx0 * smoothedRidges[y1 * width + x0] + wx1 * smoothedRidges[y1 * width + x1]);

          const m =
            wy0 * (wx0 * mask[y0 * width + x0] + wx1 * mask[y0 * width + x1]) +
            wy1 * (wx0 * mask[y1 * width + x0] + wx1 * mask[y1 * width + x1]);

          let finalV = 0;
          if (m > 0.08) {
            const norm = Math.max(0, Math.min(1, (val - pLow) / pRange));
            // Quintic smoothstep for smooth, vector-sharp edges with no jagged pixelation
            const s = norm * norm * norm * (norm * (norm * 6 - 15) + 10);
            finalV = Math.round(s * 255 * m);
          }

          const outIdx = (oy * outWidth + ox) * 4;
          outPixels[outIdx] = finalV;     // Pure white lines (255) / Pure black (0)
          outPixels[outIdx + 1] = finalV;
          outPixels[outIdx + 2] = finalV;
          outPixels[outIdx + 3] = 255;
        }
      }

      outCtx.putImageData(outImageData, 0, 0);
      return outCanvas.toDataURL('image/png');
    } catch (error) {
      console.error(
        'Fingerprint enhancement failed:',
        error
      );

      return dataUrl;
    }
  }

  static async enhanceWithMetadata(
    dataUrl: string
  ): Promise<AIEnhancementResult> {
    const start = performance.now();

    const enhancedImage = await this.enhance(dataUrl);

    return {
      originalImage: dataUrl,
      enhancedImage,
      clarityScore: 0,
      ridgeCountEstimate: 0,
      processingTimeMs: performance.now() - start,
    };
  }
}
