
import React, { useState } from 'react';

import {
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';

import { mfs100Service } from '../../services/mfs100.service';
import toast from 'react-hot-toast';

export interface FingerprintData {
  fingerIndex: 'FINGER_1' | 'FINGER_2' | 'FINGER_3';
  biometricData: string;
  qualityScore: number;
  deviceModel: string;
  scannedAt: string;
  previewImage: string;
}

interface FingerprintScanCardProps {
  label: string;
  fingerIndex: 'FINGER_1' | 'FINGER_2' | 'FINGER_3';
  value: FingerprintData | null;
  onChange: (data: FingerprintData | null) => void;
  onDeviceError?: () => void;
  isReadOnly?: boolean;
}

export const GradientFingerprintIcon: React.FC<{
  className?: string;
}> = ({ className = 'w-24 h-32' }) => {
  return (
    <svg
      viewBox="0 0 100 130"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="fpPinkOrangeGrad"
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#f43f5e" />
          <stop offset="45%" stopColor="#ec4899" />
          <stop offset="100%" stopColor="#fb923c" />
        </linearGradient>
      </defs>

      <path
        d="M50 14 C28 14 14 30 14 54 C14 80 28 106 50 120"
        stroke="url(#fpPinkOrangeGrad)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      <path
        d="M50 14 C72 14 86 30 86 54 C86 80 72 106 50 120"
        stroke="url(#fpPinkOrangeGrad)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      <path
        d="M50 24 C33 24 23 37 23 54 C23 75 33 97 50 110"
        stroke="url(#fpPinkOrangeGrad)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      <path
        d="M50 24 C67 24 77 37 77 54 C77 75 67 97 50 110"
        stroke="url(#fpPinkOrangeGrad)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      <path
        d="M50 34 C39 34 32 44 32 56 C32 70 39 85 50 97"
        stroke="url(#fpPinkOrangeGrad)"
        strokeWidth="2.9"
        strokeLinecap="round"
      />

      <path
        d="M50 34 C61 34 68 44 68 56 C68 70 61 85 50 97"
        stroke="url(#fpPinkOrangeGrad)"
        strokeWidth="2.9"
        strokeLinecap="round"
      />

      <path
        d="M50 44 C44 44 40 50 40 59 C40 68 44 76 50 84"
        stroke="url(#fpPinkOrangeGrad)"
        strokeWidth="3"
        strokeLinecap="round"
      />

      <path
        d="M50 44 C56 44 60 50 60 59 C60 68 56 76 50 84"
        stroke="url(#fpPinkOrangeGrad)"
        strokeWidth="3"
        strokeLinecap="round"
      />

      <path
        d="M50 54 C48.5 54 47.5 57 47.5 62 C47.5 67 49 71 50 73"
        stroke="url(#fpPinkOrangeGrad)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
};

export const FingerprintScanCard: React.FC<
  FingerprintScanCardProps
> = ({
  label,
  fingerIndex,
  value,
  onChange,
  onDeviceError,
  isReadOnly = false,
}) => {
  const [isScanning, setIsScanning] = useState(false);

  const handleScan = async () => {
    if (isReadOnly || isScanning) return;

    setIsScanning(true);
    onChange(null);

    toast.loading(
      'Mantra MFS100: Place your finger on the scanner...',
      {
        id: 'scan-toast',
        duration: 10000,
      }
    );

    try {
      const result = await mfs100Service.capture(55, 10);

      if (!result?.success) {
        throw new Error(
          result?.errorDescription || 'Fingerprint capture failed.'
        );
      }

      if (
        typeof result.templateData !== 'string' ||
        !result.templateData.trim()
      ) {
        throw new Error(
          'Scanner did not return a valid biometric template.'
        );
      }

      if (
        typeof result.previewImage !== 'string' ||
        !result.previewImage.startsWith('data:image/')
      ) {
        throw new Error(
          'Scanner did not return a valid fingerprint image.'
        );
      }

      const qualityScore = Number(result.qualityScore);

      if (
        !Number.isFinite(qualityScore) ||
        qualityScore < 0 ||
        qualityScore > 100
      ) {
        throw new Error('Invalid fingerprint quality score.');
      }

      const fingerprintData: FingerprintData = {
        fingerIndex,
        biometricData: result.templateData,
        qualityScore,
        deviceModel: 'Mantra MFS100',
        scannedAt: new Date().toISOString(),

        // Already enhanced in mfs100.service.ts.
        previewImage: result.previewImage,
      };

      onChange(fingerprintData);

      toast.success(
        `${label} captured successfully. Quality: ${qualityScore}%`,
        {
          id: 'scan-toast',
          duration: 4000,
        }
      );
    } catch (error: unknown) {
      onChange(null);

      const message =
        error instanceof Error
          ? error.message
          : 'Unable to capture fingerprint.';

      const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';

      if (isHttps) {
        toast((t) => (
          <div className="flex flex-col gap-2 py-1 text-left">
            <span className="font-bold text-slate-900 text-xs">
              MFS100 SSL Certificate Permission Required
            </span>
            <span className="text-[11px] text-slate-600 leading-normal">
              On HTTPS (Vercel), Chrome blocks local MFS100 until approved. Click below, then click &apos;Advanced&apos; &rarr; &apos;Proceed to 127.0.0.1&apos;.
            </span>
            <button
              onClick={() => {
                mfs100Service.openCertPermissionTab();
                toast.dismiss(t.id);
              }}
              className="mt-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold text-xs text-center hover:bg-indigo-700 transition-colors shadow-sm"
            >
              1. Click Here to Allow MFS100 SSL
            </button>
          </div>
        ), {
          id: 'scan-toast',
          duration: 10000,
        });
      } else {
        toast.error(message, {
          id: 'scan-toast',
          duration: 6000,
        });
      }

      onDeviceError?.();
    } finally {
      setIsScanning(false);
    }
  };

  const handleClear = () => {
    if (isScanning || isReadOnly) return;
    onChange(null);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col items-center text-center justify-between w-full transition-all hover:shadow-md">

      <div className="w-full flex justify-center items-center py-2 min-h-[205px]">

        {isScanning ? (
          <div className="flex flex-col items-center">
            {/* Consistent Sized Scan Box */}
            <div className="relative w-[160px] h-[184px] rounded-xl bg-[#242933] border border-[#373e4d] shadow-md flex items-center justify-center overflow-hidden">
              <GradientFingerprintIcon className="w-24 h-32 opacity-80" />
              <div className="absolute left-0 right-0 h-1 bg-rose-400 shadow-[0_0_12px_#f43f5e] animate-scan-laser" />
            </div>

            {/* Status Indicator Below and Outside the Box */}
            <div className="w-[160px] bg-[#242933]/95 py-1 px-2.5 rounded-lg flex items-center justify-center gap-2 border border-[#373e4d] mt-2 shadow-sm">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
              <span className="text-xs font-bold text-indigo-300 font-mono tracking-wide">
                Scanning...
              </span>
            </div>
          </div>
        ) : value ? (
          <div className="flex flex-col items-center">
            {/* Captured Fingerprint Box - Light Black */}
            <div className="w-[160px] h-[184px] rounded-xl bg-[#242933] border border-[#373e4d] shadow-md p-1 overflow-hidden">
              <img
                src={value.previewImage}
                alt={`${label} fingerprint`}
                className="block w-full h-full object-contain mix-blend-screen"
                draggable={false}
              />
            </div>

            {/* Percentage & Quality Badge - Below and Outside the Box */}
            <div className="w-[160px] bg-[#242933]/95 py-1 px-2.5 rounded-lg flex items-center justify-between border border-[#373e4d] mt-2 shadow-sm">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />

                <span className="text-xs font-bold text-emerald-400 font-mono">
                  {value.qualityScore}%
                </span>
              </div>

              <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-950 text-indigo-300 border border-indigo-700">
                <Sparkles className="w-3 h-3" />
                HD
              </span>
            </div>
          </div>
        ) : (
          <GradientFingerprintIcon className="w-24 h-32" />
        )}

      </div>

      <h3 className="font-bold text-slate-900 text-base sm:text-lg mt-2">
        {label}
      </h3>

      <p className="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">
        {value
          ? `Fingerprint captured. Quality: ${value.qualityScore}%`
          : 'Place your finger on the scanner to capture.'}
      </p>

      <div className="w-full flex flex-col items-center justify-center gap-1.5">

        {isScanning ? (
          <button
            type="button"
            disabled
            className="w-full py-2.5 rounded-xl font-bold text-sm text-white bg-[#5B50E5] flex items-center justify-center gap-2"
          >
            <Loader2 className="w-4 h-4 animate-spin" />
            SCANNING...
          </button>
        ) : value ? (
          <button
            type="button"
            disabled={isReadOnly}
            onClick={handleClear}
            className="w-full py-2.5 rounded-xl font-bold text-sm text-white bg-rose-500 hover:bg-rose-600 disabled:opacity-50"
          >
            CLEAR
          </button>
        ) : (
          <button
            type="button"
            disabled={isReadOnly}
            onClick={handleScan}
            className="w-full py-2.5 rounded-xl font-bold text-sm text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
          >
            CAPTURE
          </button>
        )}

        {typeof window !== 'undefined' && window.location.protocol === 'https:' && (
          <button
            type="button"
            onClick={() => mfs100Service.openCertPermissionTab()}
            className="text-[11px] text-slate-400 hover:text-indigo-600 underline font-medium mt-1 transition-colors block text-center"
            title="Click to allow local Mantra MFS100 SSL certificate on HTTPS (Vercel)"
          >
            HTTPS on Vercel? Enable MFS100 SSL
          </button>
        )}

      </div>
    </div>
  );
};

