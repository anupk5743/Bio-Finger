import React from 'react';
import { Fingerprint, CheckCircle2, AlertTriangle, XCircle, Layers } from 'lucide-react';
import { UserBiometricSummary } from '../../types';

interface BiometricQuotaWidgetProps {
  summary: UserBiometricSummary | null;
  isLoading?: boolean;
}

const getStatusBadge = (status: string) => {
  switch (status) {
    case 'ACTIVE':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Active
        </span>
      );
    case 'INACTIVE':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <AlertTriangle className="w-3.5 h-3.5" />
          Inactive
        </span>
      );
    case 'REVOKED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3.5 h-3.5" />
          Revoked
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
          Not Authorized
        </span>
      );
  }
};

export const BiometricQuotaWidget: React.FC<BiometricQuotaWidgetProps> = ({
  summary,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 animate-pulse">
        <div className="h-5 w-56 bg-slate-200 rounded mb-4" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
          <div className="h-20 bg-slate-100 rounded-xl" />
          <div className="h-20 bg-slate-100 rounded-xl" />
          <div className="h-20 bg-slate-100 rounded-xl" />
        </div>
        <div className="h-32 bg-slate-100 rounded-xl" />
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  const percentage =
    summary.totalApproved > 0
      ? Math.min(100, Math.round((summary.totalRegistered / summary.totalApproved) * 100))
      : 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
            <Fingerprint className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Biometric Candidate Authorization
            </h2>
            <p className="text-xs text-slate-500">
              Admin-approved batch-wise fingerprint registration quota
            </p>
          </div>
        </div>
        <div>{getStatusBadge(summary.overallStatus)}</div>
      </div>

      <div className="p-6 space-y-6">
        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Approved Biometric Limit
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {summary.totalApproved}
            </p>
          </div>
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
            <p className="text-xs font-medium text-indigo-600 uppercase tracking-wider">
              Registered Candidates
            </p>
            <p className="mt-1 text-2xl font-bold text-indigo-700">
              {summary.totalRegistered}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
            <p className="text-xs font-medium text-emerald-700 uppercase tracking-wider">
              Remaining Candidates
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {summary.totalRemaining}
            </p>
          </div>
        </div>

        {/* Usage Progress Bar */}
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1.5">
            <span>Overall Biometric Quota Usage</span>
            <span>
              {summary.totalRegistered} / {summary.totalApproved} ({percentage}%)
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                percentage >= 100
                  ? 'bg-rose-500'
                  : percentage >= 80
                  ? 'bg-amber-500'
                  : 'bg-indigo-600'
              }`}
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>

        {/* Batch-wise Table */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Layers className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-800">
              Authorized Batches
            </h3>
          </div>

          {summary.batches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              No batch biometric authorizations have been assigned by Admin yet. You can still create batches, and Admin will authorize candidate limits.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    <th className="py-2.5 px-4">Batch</th>
                    <th className="py-2.5 px-4 text-right">Authorized Limit</th>
                    <th className="py-2.5 px-4 text-right">Registered</th>
                    <th className="py-2.5 px-4 text-right">Remaining</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.batches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-medium text-slate-800">
                        {b.batchName}
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold text-slate-700">
                        {b.maxCandidates}
                      </td>
                      <td className="py-2.5 px-4 text-right text-indigo-700 font-medium">
                        {b.registeredCandidates}
                      </td>
                      <td className="py-2.5 px-4 text-right text-emerald-700 font-semibold">
                        {b.remainingCandidates}
                      </td>
                      <td className="py-2.5 px-4">{getStatusBadge(b.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
