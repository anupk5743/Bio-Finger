import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Student } from '../../types';
import { BiometricFingerprintView } from '../../components/biometrics/BiometricFingerprintView';
import { StatusBadge } from '../../components/common/StatusBadge';

interface StudentDetailsViewProps {
  student: Student;
  onBack: () => void;
}

export const StudentDetailsView: React.FC<StudentDetailsViewProps> = ({
  student,
  onBack,
}) => {
  const getInitials = (firstName: string, lastName: string) => {
    return `${(firstName?.[0] || 'S').toUpperCase()}${(lastName?.[0] || 'P').toUpperCase()}`;
  };

  return (
    <div className="animate-fadeIn">
      {/* Main White Card Container matching Student Details screenshot */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Integrated Top Header inside Card: ← Student Details */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center space-x-3">
          <button
            type="button"
            onClick={onBack}
            className="p-1 rounded-lg text-rose-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            title="Back to Students List"
            aria-label="Back to Students List"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
            Student Details
          </h1>
        </div>

        {/* Card Body */}
        <div className="p-5 sm:p-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Student Info */}
            <div className="lg:col-span-4 xl:col-span-3">
              <h2 className="text-sm font-bold text-slate-900 tracking-tight mb-6">
                Student Info
              </h2>

              {/* Centered Circular Blue Avatar + Full Name matching screenshot */}
              <div className="flex flex-col items-center mb-6">
                <div className="w-16 h-16 rounded-full bg-[#0b5ed7] text-white flex items-center justify-center font-semibold text-xl shadow-sm mb-3">
                  {getInitials(student.firstName, student.lastName)}
                </div>
                <h3 className="text-base font-bold text-slate-900 text-center">
                  {student.firstName} {student.lastName}
                </h3>
              </div>

              {/* Aligned Info List: Label | : | Value */}
              <div className="space-y-3 text-xs sm:text-sm max-w-[260px] mx-auto lg:mx-0">
                <div className="grid grid-cols-[92px_14px_1fr] items-center">
                  <span className="text-slate-600 font-medium">Mobile No.</span>
                  <span className="text-slate-500">:</span>
                  <span className="font-medium text-slate-800">
                    {student.mobileNumber}
                  </span>
                </div>

                <div className="grid grid-cols-[92px_14px_1fr] items-center">
                  <span className="text-slate-600 font-medium">Batch Name</span>
                  <span className="text-slate-500">:</span>
                  <span className="font-medium text-slate-800">
                    {student.batchName}
                  </span>
                </div>

                <div className="grid grid-cols-[92px_14px_1fr] items-center">
                  <span className="text-slate-600 font-medium">Status</span>
                  <span className="text-slate-500">:</span>
                  <StatusBadge status={student.status} />
                </div>

                <div className="grid grid-cols-[92px_14px_1fr] items-center">
                  <span className="text-slate-600 font-medium">Address</span>
                  <span className="text-slate-500">:</span>
                  <span className="font-medium text-slate-800">
                    {student.email ? student.email.split('@')[0] : 'Maholi'}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Biometrics Captured */}
            <div className="lg:col-span-8 xl:col-span-9">
              <h2 className="text-sm font-bold text-slate-900 tracking-tight mb-5">
                Biometrics Captured
              </h2>

              {/* 3 Wide Black Biometric Fingerprint Boxes side by side (no extra labels/badges) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <BiometricFingerprintView
                  fingerIndex="FINGER_1"
                  isEnrolled={!!student.finger1?.isEnrolled}
                  qualityScore={student.finger1?.qualityScore ?? 0}
                  previewImage={student.finger1?.previewImage}
                  seed={`${student.id}_FINGER_1`}
                  size="lg"
                  showQualityBadge={false}
                  className="w-full"
                />

                <BiometricFingerprintView
                  fingerIndex="FINGER_2"
                  isEnrolled={!!student.finger2?.isEnrolled}
                  qualityScore={student.finger2?.qualityScore ?? 0}
                  previewImage={student.finger2?.previewImage}
                  seed={`${student.id}_FINGER_2`}
                  size="lg"
                  showQualityBadge={false}
                  className="w-full"
                />

                <BiometricFingerprintView
                  fingerIndex="FINGER_3"
                  isEnrolled={!!student.finger3?.isEnrolled}
                  qualityScore={student.finger3?.qualityScore ?? 0}
                  previewImage={student.finger3?.previewImage}
                  seed={`${student.id}_FINGER_3`}
                  size="lg"
                  showQualityBadge={false}
                  className="w-full"
                />
              </div>

              {/* Warning Notice directly under the 3 boxes inside Right Column */}
              <p className="mt-5 text-xs sm:text-[13px] leading-relaxed text-[#d32f2f]">
                <span className="font-bold">Warning: </span>
                This system utilizes student fingerprint data. Unauthorized access, use, or distribution of this sensitive information for personal or illegal purposes is strictly prohibited and may result in severe legal consequences. Ensure compliance with all applicable laws and regulations when handling this data.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
