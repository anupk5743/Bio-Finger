import React, { useEffect, useState, useMemo } from 'react';
import {
  Fingerprint,
  ShieldCheck,
  Users,
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Edit3,
  Plus,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { biometricAuthService } from '../../services/biometricAuth.service';
import { userService } from '../../services/user.service';
import { batchService } from '../../services/batch.service';
import {
  Batch,
  BiometricAuthorizationRecord,
  BiometricAuthStatusType,
  User,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import { TableLoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

export const BiometricAuthorizationPage: React.FC = () => {
  const { isAdmin } = useAuth();

  const [authorizations, setAuthorizations] = useState<BiometricAuthorizationRecord[]>([]);
  const [normalUsers, setNormalUsers] = useState<User[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filters
  const [filterUserId, setFilterUserId] = useState<string>('');
  const [filterBatchId, setFilterBatchId] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  // Assign Form State
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [maxCandidates, setMaxCandidates] = useState<number>(10);
  const [assignStatus, setAssignStatus] = useState<BiometricAuthStatusType>('ACTIVE');

  // Edit Modal State
  const [editingRecord, setEditingRecord] = useState<BiometricAuthorizationRecord | null>(null);
  const [editMaxCandidates, setEditMaxCandidates] = useState<number>(0);
  const [editStatus, setEditStatus] = useState<BiometricAuthStatusType>('ACTIVE');

  const fetchAll = async () => {
    setIsLoading(true);
    try {
      const [authList, usersRes, batchesRes] = await Promise.all([
        biometricAuthService.list({
          userId: filterUserId || undefined,
          batchId: filterBatchId || undefined,
          status: filterStatus || undefined,
        }),
        userService.getUsers({ limit: 100 }),
        batchService.getBatches({ limit: 100 }),
      ]);

      setAuthorizations(authList || []);

      const allUsers = (usersRes?.data || []) as User[];
      const onlyNormalUsers = allUsers.filter((u) => {
        const roleName = typeof u.role === 'string' ? u.role : u.role?.name;
        return roleName === 'USER';
      });
      setNormalUsers(onlyNormalUsers);
      if (!selectedUserId && onlyNormalUsers.length > 0) {
        setSelectedUserId(onlyNormalUsers[0].id);
      }

      setBatches((batchesRes?.data || []) as Batch[]);
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || 'Failed to load biometric authorizations'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      fetchAll();
    }
  }, [isAdmin, filterUserId, filterBatchId, filterStatus]);

  const userOwnedBatches = useMemo(() => {
    if (!selectedUserId) return batches;
    return batches.filter(
      (b) => b.createdBy?.id === selectedUserId || !b.createdBy?.id
    );
  }, [batches, selectedUserId]);

  const toggleBatchSelection = (batchId: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(batchId)
        ? prev.filter((id) => id !== batchId)
        : [...prev, batchId]
    );
  };

  const handleSelectAllBatches = () => {
    if (selectedBatchIds.length === userOwnedBatches.length) {
      setSelectedBatchIds([]);
    } else {
      setSelectedBatchIds(userOwnedBatches.map((b) => b.id));
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error('Please select a Normal User');
      return;
    }
    if (selectedBatchIds.length === 0) {
      toast.error('Please select at least one batch');
      return;
    }
    if (Number.isNaN(maxCandidates) || maxCandidates < 0) {
      toast.error('Biometric candidate limit must be 0 or greater');
      return;
    }

    setIsSubmitting(true);
    try {
      await biometricAuthService.assign({
        userId: selectedUserId,
        batchIds: selectedBatchIds,
        maxCandidates: Number(maxCandidates),
        status: assignStatus,
      });
      toast.success('Biometric authorization saved successfully');
      setSelectedBatchIds([]);
      await fetchAll();
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || 'Failed to assign biometric authorization'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (record: BiometricAuthorizationRecord) => {
    setEditingRecord(record);
    setEditMaxCandidates(record.maxCandidates);
    setEditStatus(record.status);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    if (Number.isNaN(editMaxCandidates) || editMaxCandidates < 0) {
      toast.error('Candidate limit must be 0 or greater');
      return;
    }

    setIsSubmitting(true);
    try {
      await biometricAuthService.update(editingRecord.id, {
        maxCandidates: Number(editMaxCandidates),
        status: editStatus,
      });
      toast.success('Biometric authorization updated');
      setEditingRecord(null);
      await fetchAll();
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || 'Failed to update biometric authorization'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (
    record: BiometricAuthorizationRecord,
    newStatus: BiometricAuthStatusType
  ) => {
    try {
      await biometricAuthService.updateStatus(record.id, newStatus);
      toast.success(`Authorization marked as ${newStatus}`);
      await fetchAll();
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || 'Failed to update authorization status'
      );
    }
  };

  const totals = useMemo(() => {
    return authorizations.reduce(
      (acc, r) => {
        if (r.status === 'ACTIVE') {
          acc.approved += r.maxCandidates;
        }
        acc.registered += r.registeredCandidates;
        acc.remaining += r.status === 'ACTIVE' ? r.remainingCandidates : 0;
        return acc;
      },
      { approved: 0, registered: 0, remaining: 0 }
    );
  }, [authorizations]);

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center">
        <ShieldCheck className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">Admin Access Only</h2>
        <p className="text-sm text-slate-500 mt-1">
          Only Admin can approve and manage biometric candidate limits.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Fingerprint className="w-7 h-7 text-indigo-600" />
            Biometric Candidate Control
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Approve batch-wise student biometric registration limits for Normal Users
          </p>
        </div>
        <button
          onClick={fetchAll}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Active Approved Capacity
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{totals.approved}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
            Total Registered Candidates
          </p>
          <p className="text-2xl font-bold text-indigo-700 mt-1">{totals.registered}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
            Active Remaining Slots
          </p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{totals.remaining}</p>
        </div>
      </div>

      {/* Assign Authorization Form */}
      <form
        onSubmit={handleAssignSubmit}
        className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Plus className="w-5 h-5 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">
            Assign or Update Batch Biometric Authorization
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Normal User <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Users className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  setSelectedBatchIds([]);
                }}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                required
              >
                <option value="">Select Normal User</option>
                {normalUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName || `${u.firstName} ${u.lastName}`.trim()} (@{u.username})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Max Biometric Candidates <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min={0}
              value={maxCandidates}
              onChange={(e) => setMaxCandidates(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Authorization Status
            </label>
            <select
              value={assignStatus}
              onChange={(e) => setAssignStatus(e.target.value as BiometricAuthStatusType)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="ACTIVE">Active (Approved)</option>
              <option value="INACTIVE">Inactive (Paused)</option>
              <option value="REVOKED">Revoked</option>
            </select>
          </div>
        </div>

        {/* Multi-select Batches */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-slate-500" />
              Authorized Batches ({selectedBatchIds.length} selected){' '}
              <span className="text-rose-500">*</span>
            </label>
            {userOwnedBatches.length > 0 && (
              <button
                type="button"
                onClick={handleSelectAllBatches}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                {selectedBatchIds.length === userOwnedBatches.length
                  ? 'Clear Selection'
                  : 'Select All User Batches'}
              </button>
            )}
          </div>

          {userOwnedBatches.length === 0 ? (
            <p className="text-xs text-slate-500 italic">
              This user has not created any batches yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto p-3 rounded-xl border border-slate-200 bg-slate-50/50">
              {userOwnedBatches.map((batch) => {
                const checked = selectedBatchIds.includes(batch.id);
                return (
                  <label
                    key={batch.id}
                    className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                      checked
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleBatchSelection(batch.id)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="truncate font-medium">
                      {batch.name}
                      {batch.createdBy?.username ? (
                        <span className="ml-1.5 text-xs text-slate-400 font-normal">
                          (@{batch.createdBy.username})
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting || normalUsers.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-sm"
          >
            <ShieldCheck className="w-4 h-4" />
            {isSubmitting ? 'Saving...' : 'Approve & Save Authorization'}
          </button>
        </div>
      </form>

      {/* Authorizations Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
          <h2 className="text-base font-bold text-slate-900">
            Assigned Biometric Limits & Live Usage
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={filterUserId}
              onChange={(e) => setFilterUserId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="">All Normal Users</option>
              {normalUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName || `${u.firstName} ${u.lastName}`.trim()} (@{u.username})
                </option>
              ))}
            </select>

            <select
              value={filterBatchId}
              onChange={(e) => setFilterBatchId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="">All Batches</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="REVOKED">Revoked</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="p-6">
            <TableLoadingSkeleton rows={5} cols={7} />
          </div>
        ) : authorizations.length === 0 ? (
          <div className="p-10">
            <EmptyState
              title="No biometric authorizations found"
              description="Assign a candidate limit above to authorize a Normal User to enroll student biometrics in a batch."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Normal User</th>
                  <th className="py-3 px-4">Batch</th>
                  <th className="py-3 px-4 text-right">Approved Limit</th>
                  <th className="py-3 px-4 text-right">Registered</th>
                  <th className="py-3 px-4 text-right">Remaining</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {authorizations.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{rec.user.fullName}</div>
                      <div className="text-xs text-slate-500">@{rec.user.username}</div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700">
                      {rec.batch.name}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-800">
                      {rec.maxCandidates}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-indigo-700">
                      {rec.registeredCandidates}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                      {rec.remainingCandidates}
                    </td>
                    <td className="py-3 px-4">
                      {rec.status === 'ACTIVE' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Active
                        </span>
                      )}
                      {rec.status === 'INACTIVE' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Inactive
                        </span>
                      )}
                      {rec.status === 'REVOKED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3.5 h-3.5" />
                          Revoked
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditModal(rec)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit Limit
                        </button>
                        {rec.status === 'ACTIVE' ? (
                          <button
                            onClick={() => handleQuickStatusChange(rec, 'INACTIVE')}
                            className="px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-xs font-medium text-amber-700 hover:bg-amber-100"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            onClick={() => handleQuickStatusChange(rec, 'ACTIVE')}
                            className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                          >
                            Activate
                          </button>
                        )}
                        {rec.status !== 'REVOKED' && (
                          <button
                            onClick={() => handleQuickStatusChange(rec, 'REVOKED')}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              Update Biometric Candidate Limit
            </h3>
            <div className="text-sm text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <span className="font-semibold">User:</span> {editingRecord.user.fullName} (@
                {editingRecord.user.username})
              </div>
              <div>
                <span className="font-semibold">Batch:</span> {editingRecord.batch.name}
              </div>
              <div>
                <span className="font-semibold">Currently Registered:</span>{' '}
                {editingRecord.registeredCandidates}
              </div>
            </div>

            <form onSubmit={handleEditSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Max Biometric Candidates
                </label>
                <input
                  type="number"
                  min={0}
                  value={editMaxCandidates}
                  onChange={(e) => setEditMaxCandidates(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as BiometricAuthStatusType)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="REVOKED">Revoked</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
