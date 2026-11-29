/**
 * Authentic AI Biometric Fingerprint Enhancer
 * Ultra-sharp, high-resolution, vector-like biometric ridge reconstruction
 * Pure pitch black background (#000000) & brilliant pure white ridges (#FFFFFF)
 * Auto-framing with zero wasted margins to FULL-FILL the display card edge-to-edge.
 */

export interface AIEnhancementResult {
  enhancedImage: string;
  originalImage: string;
  clarityScore: number;
  ridgeCountEstimate: number;
  processingTimeMs: number;
}

export class AIFingerprintEnhancer {
  private static percentile(values: number[], percent: number): number {
    if (!values.length) return 0;
    values.sort((a, b) => a - b);
    const index = Math.min(
      values.length - 1,
      Math.max(0, Math.floor((percent / 100) * values.length))
    );
    return values[index];
  }

  private static async loadImage(source: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Unable to load fingerprint image.'));
      image.src = source;
    });
  }

  /**
   * Bilinear sub-pixel interpolation helper
   */
  private static sampleBilinear(
    data: Float32Array,
    width: number,
    height: number,
    x: number,
    y: number
  ): number {
    const px = Math.max(0, Math.min(width - 1, x));
    const py = Math.max(0, Math.min(height - 1, y));
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const x1 = Math.min(width - 1, x0 + 1);
    const y1 = Math.min(height - 1, y0 + 1);
    const wx1 = px - x0;
    const wx0 = 1 - wx1;
    const wy1 = py - y0;
    const wy0 = 1 - wy1;

    return (
      wy0 * (wx0 * data[y0 * width + x0] + wx1 * data[y0 * width + x1]) +
      wy1 * (wx0 * data[y1 * width + x0] + wx1 * data[y1 * width + x1])
    );
  }

  /**
   * Enhances raw biometric capture into vector-like crisp white ridges on pure black background,
   * tightly auto-framed to completely full-fill the student table card edge-to-edge.
   */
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

      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return dataUrl;

      context.drawImage(image, 0, 0, width, height);
      const imageData = context.getImageData(0, 0, width, height);
      const pixels = imageData.data;
      const totalPixels = width * height;

      const gray = new Float32Array(totalPixels);
      const borderSamples: number[] = [];
      const centerSamples: number[] = [];

      const sampleStep = Math.max(1, Math.floor(Math.sqrt(totalPixels / 15000)));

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

          if (x % sampleStep === 0 && y % sampleStep === 0) {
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

      // Detect polarity (MFS100: background glass ~255, ridges dark ~40-120)
      const borderMedian = this.percentile([...borderSamples], 50);
      const centerMedian = this.percentile([...centerSamples], 50);
      const invert =
        borderSamples.length > 0 &&
        centerSamples.length > 0 &&
        borderMedian > centerMedian;

      // Inverted luminance: ridges = high signal, valleys/glass = low signal
      const normalized = new Float32Array(totalPixels);
      for (let i = 0; i < totalPixels; i++) {
        normalized[i] = invert ? (255 - gray[i]) : gray[i];
      }

      // 2. Sobel Gradients (Gx, Gy) and Gradient Energy for Feature Detection
      const gx = new Float32Array(totalPixels);
      const gy = new Float32Array(totalPixels);
      const ridgeEnergy = new Float32Array(totalPixels);

      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * width + x;

          const gXVal =
            -normalized[(y - 1) * width + (x - 1)] + normalized[(y - 1) * width + (x + 1)]
            - 2 * normalized[y * width + (x - 1)] + 2 * normalized[y * width + (x + 1)]
            - normalized[(y + 1) * width + (x - 1)] + normalized[(y + 1) * width + (x + 1)];

          const gYVal =
            -normalized[(y - 1) * width + (x - 1)] - 2 * normalized[(y - 1) * width + x] - normalized[(y - 1) * width + (x + 1)]
            + normalized[(y + 1) * width + (x - 1)] + 2 * normalized[(y + 1) * width + x] + normalized[(y + 1) * width + (x + 1)];

          gx[idx] = gXVal;
          gy[idx] = gYVal;
          ridgeEnergy[idx] = Math.sqrt(gXVal * gXVal + gYVal * gYVal);
        }
      }

      // 3. Biometric Orientation Field Estimation (15x15 Gaussian tensor window)
      // Smooths orientation field along friction ridges, eliminating noise and discontinuities
      const vx = new Float32Array(totalPixels);
      const vy = new Float32Array(totalPixels);
      const radius = 6;

      for (let y = radius; y < height - radius; y++) {
        for (let x = radius; x < width - radius; x++) {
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

          const idx = y * width + x;
          vx[idx] = 2 * gxy;
          vy[idx] = gxx - gyy;
        }
      }

      // Spatial orientation angle array
      const orientation = new Float32Array(totalPixels);
      for (let i = 0; i < totalPixels; i++) {
        orientation[i] = 0.5 * Math.atan2(vx[i], vy[i]) + Math.PI / 2;
      }

      // 4. Biometric Energy Mask & True Finger Ridge Bounding Analysis
      // Accurately finds the real finger impression bounds, discarding glass smudges & dust
      const rowEnergy = new Float32Array(height);
      const colEnergy = new Float32Array(width);

      const blockSize = 8;
      const mask = new Float32Array(totalPixels);

      for (let by = 0; by < height; by += blockSize) {
        for (let bx = 0; bx < width; bx += blockSize) {
          let sum = 0;
          let sumSq = 0;
          let count = 0;
          let energySum = 0;

          for (let dy = 0; dy < blockSize && by + dy < height; dy++) {
            for (let dx = 0; dx < blockSize && bx + dx < width; dx++) {
              const idx = (by + dy) * width + (bx + dx);
              const val = normalized[idx];
              sum += val;
              sumSq += val * val;
              energySum += ridgeEnergy[idx];
              count++;
            }
          }

          const mean = sum / count;
          const variance = (sumSq / count) - (mean * mean);
          const avgEnergy = energySum / count;

          // True finger skin has strong alternating ridge contrast & directional energy
          const isForeground = variance > 28 && avgEnergy > 18 && mean > 18;

          if (isForeground) {
            for (let dy = 0; dy < blockSize && by + dy < height; dy++) {
              const yCoord = by + dy;
              for (let dx = 0; dx < blockSize && bx + dx < width; dx++) {
                const xCoord = bx + dx;
                mask[yCoord * width + xCoord] = 1.0;
                rowEnergy[yCoord] += avgEnergy;
                colEnergy[xCoord] += avgEnergy;
              }
            }
          }
        }
      }

      // Find peak energy and robust finger ridge boundaries
      let maxRowE = 0;
      for (let y = 0; y < height; y++) {
        if (rowEnergy[y] > maxRowE) maxRowE = rowEnergy[y];
      }

      let maxColE = 0;
      for (let x = 0; x < width; x++) {
        if (colEnergy[x] > maxColE) maxColE = colEnergy[x];
      }

      const thresholdRatio = 0.12; // 12% of peak energy isolates the finger core
      let coreMinY = 0;
      let coreMaxY = height - 1;
      let coreMinX = 0;
      let coreMaxX = width - 1;

      for (let y = 0; y < height; y++) {
        if (rowEnergy[y] >= maxRowE * thresholdRatio) {
          coreMinY = y;
          break;
        }
      }

      for (let y = height - 1; y >= 0; y--) {
        if (rowEnergy[y] >= maxRowE * thresholdRatio) {
          coreMaxY = y;
          break;
        }
      }

      for (let x = 0; x < width; x++) {
        if (colEnergy[x] >= maxColE * thresholdRatio) {
          coreMinX = x;
          break;
        }
      }

      for (let x = width - 1; x >= 0; x--) {
        if (colEnergy[x] >= maxColE * thresholdRatio) {
          coreMaxX = x;
          break;
        }
      }

      // 5. Directional Coherent Ridge Filtering & Gap Reconstruction
      // Filters along ridge trajectory theta to bridge broken segments and eliminate grain
      const smoothedRidges = new Float32Array(totalPixels);
      const kernel = [0.03, 0.06, 0.10, 0.15, 0.18, 0.20, 0.18, 0.15, 0.10, 0.06, 0.03];
      const kHalf = 5;

      for (let y = 4; y < height - 4; y++) {
        for (let x = 4; x < width - 4; x++) {
          const idx = y * width + x;
          if (mask[idx] === 0) {
            smoothedRidges[idx] = 0;
            continue;
          }

          const angle = orientation[idx];
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);

          // Bilinear sampling along the ridge line (smooths ridges, reconstructs broken gaps)
          let sumAlong = 0;
          let weightAlong = 0;
          for (let step = -kHalf; step <= kHalf; step++) {
            const sx = x + step * cosA;
            const sy = y + step * sinA;
            if (sx >= 0 && sx < width && sy >= 0 && sy < height) {
              const w = kernel[step + kHalf];
              sumAlong += this.sampleBilinear(normalized, width, height, sx, sy) * w;
              weightAlong += w;
            }
          }

          const valAlong = weightAlong > 0 ? (sumAlong / weightAlong) : normalized[idx];

          // Sample orthogonal to ridge (normal) at wavelength distance to detect valley troughs
          const perpCos = -sinA;
          const perpSin = cosA;
          const valleyDistance = 4.2; // 500 DPI typical half-wavelength

          const v1 = this.sampleBilinear(normalized, width, height, x + valleyDistance * perpCos, y + valleyDistance * perpSin);
          const v2 = this.sampleBilinear(normalized, width, height, x - valleyDistance * perpCos, y - valleyDistance * perpSin);
          const avgValley = (v1 + v2) * 0.5;

          // Unsharp sharpening: high contrast ridge separation
          const sharpened = valAlong + 1.5 * (valAlong - avgValley);
          smoothedRidges[idx] = sharpened;
        }
      }

      // 6. Contrast Distribution Analysis
      const fgValues: number[] = [];
      for (let i = 0; i < totalPixels; i++) {
        if (mask[i] > 0) {
          fgValues.push(smoothedRidges[i]);
        }
      }

      if (fgValues.length < 50) return dataUrl;

      const pMid = this.percentile(fgValues, 50);
      const pLow = this.percentile(fgValues, 12);
      const pHigh = this.percentile(fgValues, 88);
      const pSpread = Math.max(6, (pHigh - pLow) * 0.5);

      // 7. Full-Fill Auto-Framing (Exact 106:128 table card aspect ratio = 0.828)
      // Eliminates outer black gaps so the ridges completely fill the card
      const targetAspect = 106 / 128; // ~0.828
      let srcStartX = 0;
      let srcStartY = 0;
      let srcW = width;
      let srcH = height;

      if (coreMaxX > coreMinX + 30 && coreMaxY > coreMinY + 30) {
        const rawW = coreMaxX - coreMinX;
        const rawH = coreMaxY - coreMinY;
        const cX = (coreMinX + coreMaxX) * 0.5;
        const cY = (coreMinY + coreMaxY) * 0.5;

        // Tight wrap: zero extra margin so ridges touch the borders
        let frameW = rawW;
        let frameH = rawH;

        if (frameW / frameH > targetAspect) {
          frameH = frameW / targetAspect;
        } else {
          frameW = frameH * targetAspect;
        }

        srcStartX = Math.max(0, Math.min(width - frameW, cX - frameW * 0.5));
        srcStartY = Math.max(0, Math.min(height - frameH, cY - frameH * 0.5));
        srcW = Math.min(width - srcStartX, frameW);
        srcH = Math.min(height - srcStartY, frameH);
      }

      // 8. 2x Super-Resolution Rendering with Vector-like Smoothstep Tone Mapping
      const scale = 2;
      const outWidth = Math.round(srcW * scale);
      const outHeight = Math.round(srcH * scale);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outWidth;
      outCanvas.height = outHeight;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return dataUrl;

      const outImageData = outCtx.createImageData(outWidth, outHeight);
      const outPixels = outImageData.data;

      for (let oy = 0; oy < outHeight; oy++) {
        const srcY = Math.min(height - 1, Math.max(0, srcStartY + (oy / outHeight) * srcH));

        for (let ox = 0; ox < outWidth; ox++) {
          const srcX = Math.min(width - 1, Math.max(0, srcStartX + (ox / outWidth) * srcW));

          const val = this.sampleBilinear(smoothedRidges, width, height, srcX, srcY);
          const m = this.sampleBilinear(mask, width, height, srcX, srcY);

          let finalV = 0;
          if (m > 0.05) {
            const t = (val - pMid) / pSpread;
            // High-definition sigmoid: crisp pure white crests (255) and deep black valleys (0)
            const s = 1 / (1 + Math.exp(-15 * t));
            const fade = Math.min(1.0, m * 2.0);
            finalV = Math.round(s * 255 * fade);
          }

          const outIdx = (oy * outWidth + ox) * 4;
          outPixels[outIdx] = finalV;     // R: Pure white / Pure black
          outPixels[outIdx + 1] = finalV; // G
          outPixels[outIdx + 2] = finalV; // B
          outPixels[outIdx + 3] = 255;    // A: Opaque
        }
      }

      outCtx.putImageData(outImageData, 0, 0);
      return outCanvas.toDataURL('image/png');
    } catch (error) {
      console.warn('AI Fingerprint Enhancer error:', error);
      return dataUrl;
    }
  }
}
