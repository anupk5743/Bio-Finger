
import React from 'react';
import {
  Fingerprint as FingerprintIcon,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

import { getDistinctStudentFingerprint } from '../../assets/fingerprints';

/**
 * Enhancement is performed only once in mfs100.service.ts.
 * Never process the same image again inside UI components.
 */
export function useInvertedFingerprint(
  imageSource?: string | null
): string {
  return imageSource || '';
}

export interface FingerprintPatternProps {
  type: 'FINGER_1' | 'FINGER_2' | 'FINGER_3';
  previewImage?: string | null;
  seed?: string;
  isEnrolled?: boolean;
  qualityScore?: number;
  className?: string;
}

export const FingerprintPattern: React.FC<
  FingerprintPatternProps
> = ({
  type,
  previewImage,
  seed,
  isEnrolled = false,
  qualityScore,
  className = 'w-full h-full',
}) => {
  const rawImage =
    previewImage ||
    getDistinctStudentFingerprint(seed || type, type);

  const imageSource = useInvertedFingerprint(rawImage);

  return (
    <div
      className={`${className} flex flex-col items-center justify-center rounded-xl bg-black border border-slate-800 text-white p-2`}
    >
      <div className="w-full flex-1 flex items-center justify-center overflow-hidden">
        <img
          src={imageSource}
          alt={type}
          className="w-full h-full object-contain"
          draggable={false}
        />
      </div>

      <span className="text-xs font-bold mt-2">
        {type.replace('_', ' ')}
      </span>

      {isEnrolled ? (
        <>
          <div className="flex items-center gap-1 mt-1.5 text-emerald-400">
            <CheckCircle2 className="w-3 h-3" />
            <span className="text-xs font-semibold">
              Enrolled
            </span>
          </div>

          {typeof qualityScore === 'number' &&
            qualityScore > 0 && (
              <span className="text-xs mt-0.5 text-slate-300 font-mono">
                Quality: {qualityScore}%
              </span>
            )}
        </>
      ) : (
        <span className="text-xs mt-1 text-slate-400">
          Not Enrolled
        </span>
      )}
    </div>
  );
};

export interface BiometricFingerprintViewProps {
  fingerIndex: 'FINGER_1' | 'FINGER_2' | 'FINGER_3';
  isEnrolled?: boolean;
  qualityScore?: number;
  previewImage?: string | null;
  seed?: string;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  showQualityBadge?: boolean;
  className?: string;
}

export const BiometricFingerprintView: React.FC<
  BiometricFingerprintViewProps
> = ({
  fingerIndex,
  isEnrolled = true,
  qualityScore = 0,
  previewImage,
  seed,
  size = 'md',
  onClick,
  showQualityBadge = true,
  className = '',
}) => {
  const isLarge = size === 'lg';
  // Desktop maintains exact 140px (or 160px for lg), mobile displays compact 70px (matching phone video)
  const boxDimensionClasses = isLarge
    ? 'w-[110px] sm:w-[160px] h-auto'
    : 'w-[70px] sm:w-[140px] h-auto';

  const rawImage =
    previewImage ||
    getDistinctStudentFingerprint(
      seed || fingerIndex,
      fingerIndex
    );

  const imageSource = useInvertedFingerprint(rawImage);

  if (!isEnrolled) {
    return (
      <div
        onClick={onClick}
        style={{
          borderRadius: '7px',
          position: 'unset',
        }}
        className={`${boxDimensionClasses} !static rounded-[7px] border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-slate-400 p-2 sm:p-3 mx-auto ${
          onClick ? 'cursor-pointer hover:border-indigo-500' : ''
        } ${className}`}
        title={`Click to enroll ${fingerIndex}`}
      >
        <FingerprintIcon className="w-5 h-5 sm:w-9 sm:h-9 opacity-40 mb-1" />

        <span className="text-[10px] sm:text-xs font-semibold text-slate-500">
          Not Enrolled
        </span>

        <span className="text-[9px] sm:text-[10px] text-slate-400 mt-0.5">
          Click to Scan
        </span>
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center mx-auto ${className}`}>
      {/* Fingerprint Image Box - Black Background (Desktop: 140px, Mobile: 70px matching phone video) */}
      <div
        onClick={onClick}
        style={{
          borderRadius: '7px',
          position: 'unset',
        }}
        className={`${boxDimensionClasses} !static rounded-[7px] bg-black border border-slate-800 shadow-md flex items-center justify-center overflow-hidden transition-all ${
          onClick ? 'cursor-pointer hover:ring-2 hover:ring-indigo-500' : ''
        }`}
        title={`${fingerIndex} - Quality ${qualityScore}%`}
      >
        <img
          src={imageSource}
          alt={fingerIndex}
          style={{
            borderRadius: '7px',
          }}
          className={`block ${boxDimensionClasses} object-cover rounded-[7px]`}
          draggable={false}
        />
      </div>

      {/* Percentage & Quality Badge - Below and Outside the Box */}
      {showQualityBadge && (
        <div className={`${isLarge ? 'w-[110px] sm:w-[160px]' : 'w-[70px] sm:w-[140px]'} bg-black/95 py-0.5 sm:py-1 px-1.5 sm:px-2.5 rounded-lg flex items-center justify-between border border-slate-800 mt-1.5 sm:mt-2 shadow-sm`}>
          <div className="flex items-center gap-1 sm:gap-1.5">
            <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400" />

            <span className="text-[10px] sm:text-xs font-bold text-emerald-400 font-mono">
              {qualityScore > 0
                ? `${qualityScore}%`
                : 'Enrolled'}
            </span>
          </div>

          <span className="inline-flex items-center gap-0.5 sm:gap-1 text-[8px] sm:text-[9px] font-bold px-1 sm:px-1.5 py-0.5 rounded-full bg-indigo-950 text-indigo-300 border border-indigo-700">
            <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
            HD
          </span>
        </div>
      )}
    </div>
  );
};
