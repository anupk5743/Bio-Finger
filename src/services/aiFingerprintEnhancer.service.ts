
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

      // 1. Convert original image to grayscale.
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

      // 2. Detect image polarity.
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

      // 3. Find adaptive contrast limits.
      const normalizedSamples = samples.map(value =>
        invert ? 255 - value : value
      );

      const blackPoint = this.percentile(
        normalizedSamples,
        2
      );

      const whitePoint = this.percentile(
        normalizedSamples,
        98
      );

      const contrastRange = whitePoint - blackPoint;

      // Avoid amplifying flat or invalid images.
      if (contrastRange < 12) {
        return dataUrl;
      }

      // 4. Adaptive contrast enhancement with transparent background
      // Ridges are crisp white, background is made completely transparent
      for (let i = 0; i < totalPixels; i++) {
        const pixel = i * 4;

        const originalValue = gray[i];

        const value = invert
          ? 255 - originalValue
          : originalValue;

        let normalized =
          (value - blackPoint) / contrastRange;

        normalized = Math.max(
          0,
          Math.min(1, normalized)
        );

        // Remove background noise outside the finger; smooth ridge transition
        let alpha = 0;
        if (normalized > 0.05) {
          const t = (normalized - 0.05) / 0.95;
          const enhanced = t * t * (3 - 2 * t);
          alpha = Math.round(Math.min(255, Math.max(0, enhanced * 255)));
        }

        // Crisp white ridges, transparent background (no harsh black image box)
        pixels[pixel] = 255;
        pixels[pixel + 1] = 255;
        pixels[pixel + 2] = 255;
        pixels[pixel + 3] = alpha;
      }

      // 5. Keep original sensor dimensions.
      // Do not upscale or invent fingerprint details.
      context.putImageData(imageData, 0, 0);

      return canvas.toDataURL('image/png');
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
