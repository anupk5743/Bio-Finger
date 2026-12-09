import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Edit,
  Eye,
  Shield,
  UserCheck,
  UserX,
  Calendar,
  Clock,
  AlertTriangle,
  ShieldCheck,
  KeyRound,
  X,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { userService } from '../../services/user.service';
import { User, UserPermissions } from '../../types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Pagination } from '../../components/common/Pagination';
import { SlideOver } from '../../components/common/SlideOver';
import { TableLoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';

const DEFAULT_PERMISSIONS: UserPermissions = {
  dashboard: true,
  studentsView: true,
  studentCreate: true,
  studentEdit: true,
  studentDelete: false,
  batchesView: true,
  batchCreate: true,
  batchEdit: false,
  biometricRegister: true,
  deviceStatus: true,
  exports: true,
};

const PERMISSION_LABELS: Array<{ key: keyof UserPermissions; label: string; desc: string }> = [
  { key: 'dashboard', label: 'Dashboard', desc: 'View dashboard & biometric quota' },
  { key: 'studentsView', label: 'Student List', desc: 'View student list & details' },
  { key: 'studentCreate', label: 'Student Registration', desc: 'Add new student records' },
  { key: 'studentEdit', label: 'Edit Students', desc: 'Modify existing student details' },
  { key: 'studentDelete', label: 'Delete Students', desc: 'Delete student records' },
  { key: 'batchesView', label: 'Batch List', desc: 'View available batches' },
  { key: 'batchCreate', label: 'Create Batches', desc: 'Create new batches' },
  { key: 'batchEdit', label: 'Edit Batches', desc: 'Update batch names/status' },
  { key: 'biometricRegister', label: 'Biometric Registration', desc: 'Scan & enroll fingerprints (within Admin limit)' },
  { key: 'deviceStatus', label: 'Device Status', desc: 'Check Mantra MFS100 status' },
  { key: 'exports', label: 'Export / Downloads', desc: 'Export PDF & Excel reports' },
];

const createUserSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Full Name is required').max(200),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(100)
      .regex(/^[a-zA-Z0-9._-]+$/, 'Only letters, numbers, dots, underscores, and hyphens allowed'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(1, 'Please confirm password'),
    role: z.literal('USER').default('USER'),
    status: z.enum(['ACTIVE', 'INACTIVE']),
    validUntilPreset: z.string().optional(),
    customValidUntil: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const editUserSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Full Name is required').max(200),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(100)
      .regex(/^[a-zA-Z0-9._-]+$/, 'Only letters, numbers, dots, underscores, and hyphens allowed'),
    password: z.string().optional(),
    confirmPassword: z.string().optional(),
    role: z.literal('USER').default('USER'),
    status: z.enum(['ACTIVE', 'INACTIVE']),
    validUntilPreset: z.string().optional(),
    customValidUntil: z.string().optional(),
  })
  .refine(
    (data) => {
      if (!data.password || !data.password.trim()) return true;
      return data.password.length >= 6;
    },
    { message: 'New password must be at least 6 characters', path: ['password'] }
  )
  .refine(
    (data) => {
      if (!data.password || !data.password.trim()) return true;
      return data.password === data.confirmPassword;
    },
    { message: 'Passwords do not match', path: ['confirmPassword'] }
  );

export const UsersPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();

  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalResults, setTotalResults] = useState<number>(0);

  // Drawers & Modals
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [viewingUser, setViewingUser] = useState<User | null>(null);
  const [permissionsState, setPermissionsState] = useState<UserPermissions>({
    ...DEFAULT_PERMISSIONS,
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<any>({
    resolver: zodResolver(editingUser ? editUserSchema : createUserSchema),
    defaultValues: {
      fullName: '',
      username: '',
      password: '',
      confirmPassword: '',
      role: 'USER',
      status: 'ACTIVE',
      validUntilPreset: 'PERMANENT',
      customValidUntil: '',
    },
  });

  const selectedPreset = watch('validUntilPreset', 'PERMANENT');

  const loadUsers = async () => {
    setIsLoading(true);
    try {
      const res = await userService.getUsers({
        page: currentPage,
        limit: 10,
        search,
        status: statusFilter,
      });
      setUsers(res.data || []);
      setTotalPages(res.meta?.totalPages || 1);
      setTotalResults(res.meta?.total || 0);
    } catch {
      toast.error('Failed to load users from database');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadUsers();
    }
  }, [currentPage, search, statusFilter, isAdmin]);

  const handleOpenAdd = () => {
    setEditingUser(null);
    setPermissionsState({ ...DEFAULT_PERMISSIONS });
    reset({
      fullName: '',
      username: '',
      password: '',
      confirmPassword: '',
      role: 'USER',
      status: 'ACTIVE',
      validUntilPreset: 'PERMANENT',
      customValidUntil: '',
    });
    setIsAddDrawerOpen(true);
  };

  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    setPermissionsState(user.permissions ? { ...user.permissions } : { ...DEFAULT_PERMISSIONS });
    setValue('fullName', user.fullName || `${user.firstName} ${user.lastName}`.trim());
    setValue('username', user.username || '');
    setValue('password', '');
    setValue('confirmPassword', '');
    setValue('role', 'USER');
    setValue('status', user.status);

    if (user.validUntil) {
      const dateStr = new Date(user.validUntil).toISOString().split('T')[0];
      setValue('validUntilPreset', 'CUSTOM');
      setValue('customValidUntil', dateStr);
    } else {
      setValue('validUntilPreset', 'PERMANENT');
      setValue('customValidUntil', '');
    }

    setIsAddDrawerOpen(true);
  };

  const computeValidityDate = (preset: string, customDate?: string): string | null => {
    if (preset === 'PERMANENT') return null;
    const now = new Date();
    if (preset === '7_DAYS') return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
    if (preset === '30_DAYS') return new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
    if (preset === '90_DAYS') return new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString();
    if (preset === '1_YEAR') return new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();
    if (preset === 'CUSTOM' && customDate) {
      const d = new Date(customDate);
      d.setHours(23, 59, 59, 999);
      return d.toISOString();
    }
    return null;
  };

  const handleTogglePermission = (key: keyof UserPermissions) => {
    setPermissionsState((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleFormSubmit = async (data: any) => {
    try {
      const computedValidUntil = computeValidityDate(data.validUntilPreset, data.customValidUntil);

      const payload: any = {
        fullName: String(data.fullName || '').trim(),
        username: String(data.username || '').trim(),
        role: 'USER',
        status: data.status,
        validUntil: computedValidUntil,
        permissions: permissionsState,
      };

      if (!editingUser) {
        payload.password = data.password;
        payload.confirmPassword = data.confirmPassword;
        await userService.createUser(payload);
        toast.success(`Normal User '@${payload.username}' created successfully!`);
      } else {
        if (data.password && data.password.trim()) {
          payload.password = data.password.trim();
        }
        await userService.updateUser(editingUser.id, payload);
        toast.success(`User '@${payload.username}' updated successfully!`);
      }

      setIsAddDrawerOpen(false);
      loadUsers();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Operation failed';
      toast.error(msg);
    }
  };

  const handleToggleStatus = async (user: User) => {
    const newStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await userService.updateStatus(user.id, newStatus);
      toast.success(
        newStatus === 'ACTIVE'
          ? `User '@${user.username}' activated!`
          : `User '@${user.username}' deactivated!`
      );
      loadUsers();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update user status');
    }
  };

  const getInitials = (first?: string, last?: string) => {
    return `${(first?.[0] || 'U').toUpperCase()}${(last?.[0] || '').toUpperCase()}`;
  };

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-12 text-center shadow-sm max-w-2xl mx-auto mt-8">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500 mx-auto mb-4">
          <Shield className="w-9 h-9" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Access Restricted</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Only the system <strong>Admin</strong> can access User Management, create Normal User accounts, or manage permissions.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Header Controls */}
        <div className="p-6 pb-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-slate-100">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">User Management</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Admin Control: Create Normal User accounts, manage credentials &amp; module permissions
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-4 py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
            >
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>

            <div className="relative flex-1 sm:w-64">
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search full name or username..."
                className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
              <Search className="w-4.5 h-4.5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            </div>

            <button
              type="button"
              onClick={() => navigate('/biometric-authorizations')}
              className="px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 flex items-center space-x-2 transition-all"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>BIOMETRIC LIMITS</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-5 py-3 rounded-xl text-sm font-bold uppercase tracking-wider text-white bg-brand-primary hover:bg-brand-primary-hover flex items-center space-x-2 shadow-sm transition-all"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>ADD USER</span>
            </button>
          </div>
        </div>

        {/* User Table */}
        {isLoading ? (
          <TableLoadingSkeleton rows={5} cols={7} />
        ) : users.length === 0 ? (
          <EmptyState
            title="No Normal Users found"
            description="Create a Normal User account and configure their module permissions."
            actionText="+ ADD USER"
            onAction={handleOpenAdd}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 uppercase tracking-wider text-xs bg-slate-50/50">
                  <th className="py-4 px-6 font-bold w-16">S.NO</th>
                  <th className="py-4 px-6 font-bold">FULL NAME</th>
                  <th className="py-4 px-6 font-bold">USERNAME</th>
                  <th className="py-4 px-6 font-bold">ROLE</th>
                  <th className="py-4 px-6 font-bold">STATUS</th>
                  <th className="py-4 px-6 font-bold">CREATED DATE</th>
                  <th className="py-4 px-6 font-bold text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u, idx) => {
                  const isExpired = u.validUntil && new Date(u.validUntil) < new Date();
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-4 px-6 text-slate-500 font-semibold text-sm">
                        {(currentPage - 1) * 10 + idx + 1}
                      </td>

                      <td className="py-4 px-6">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-full bg-[#5b52f9] text-white flex items-center justify-center font-bold text-xs shadow-sm flex-shrink-0">
                            {getInitials(u.firstName, u.lastName)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 text-sm">
                              {u.fullName || `${u.firstName} ${u.lastName}`.trim()}
                            </div>
                            {isExpired && (
                              <span className="inline-flex items-center space-x-1 mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-rose-100 text-rose-700">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                <span>Expired</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-6 font-mono text-sm font-semibold text-indigo-700">
                        {u.username}
                      </td>

                      <td className="py-4 px-6">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-100">
                          Normal User
                        </span>
                      </td>

                      <td className="py-4 px-6">
                        <StatusBadge status={u.status} />
                      </td>

                      <td className="py-4 px-6 text-slate-600 text-xs font-medium">
                        {new Date(u.createdAt).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>

                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            type="button"
                            onClick={() => setViewingUser(u)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center space-x-1.5 transition-all"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEdit(u)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 flex items-center space-x-1.5 transition-all"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center space-x-1.5 transition-all ${
                              u.status === 'ACTIVE'
                                ? 'text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/80'
                                : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80'
                            }`}
                          >
                            {u.status === 'ACTIVE' ? (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                <span>Deactivate</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Activate</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalResults={totalResults}
          pageSize={10}
          onPageChange={(page) => setCurrentPage(page)}
        />
      </div>

      {/* Create / Update Normal User SlideOver */}
      <SlideOver
        isOpen={isAddDrawerOpen}
        title={editingUser ? 'Update Normal User Account' : 'Create New Normal User'}
        onClose={() => setIsAddDrawerOpen(false)}
        width="max-w-2xl"
      >
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Full Name *</label>
              <input
                type="text"
                {...register('fullName')}
                placeholder="Enter Full Name"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
              />
              {errors.fullName && (
                <p className="text-xs text-red-500 mt-1">{String(errors.fullName.message || '')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Username *</label>
              <input
                type="text"
                {...register('username')}
                placeholder="e.g. rahul.2026"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
              />
              {errors.username && (
                <p className="text-xs text-red-500 mt-1">{String(errors.username.message || '')}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {editingUser ? 'New Password (optional)' : 'Password *'}
              </label>
              <input
                type="password"
                {...register('password')}
                placeholder={editingUser ? 'Leave blank to keep current' : 'Minimum 6 characters'}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
              />
              {errors.password && (
                <p className="text-xs text-red-500 mt-1">{String(errors.password.message || '')}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {editingUser ? 'Confirm New Password' : 'Confirm Password *'}
              </label>
              <input
                type="password"
                {...register('confirmPassword')}
                placeholder="Confirm password"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
              />
              {errors.confirmPassword && (
                <p className="text-xs text-red-500 mt-1">{String(errors.confirmPassword.message || '')}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Role</label>
              <select
                {...register('role')}
                disabled
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-slate-50 cursor-not-allowed"
              >
                <option value="USER">Normal User</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Account Status</label>
              <select
                {...register('status')}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 bg-white"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>

          {/* Module Permissions Management */}
          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <KeyRound className="w-4.5 h-4.5 text-brand-primary" />
                <span className="text-sm font-bold text-slate-900">Module Access Permissions</span>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                Biometric limits are assigned per user
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PERMISSION_LABELS.map((item) => (
                <label
                  key={item.key}
                  className={`flex items-start space-x-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                    permissionsState[item.key]
                      ? 'border-indigo-200 bg-indigo-50/40'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(permissionsState[item.key])}
                    onChange={() => handleTogglePermission(item.key)}
                    className="mt-0.5 w-4 h-4 rounded text-brand-primary focus:ring-brand-primary"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-800">{item.label}</div>
                    <div className="text-[11px] text-slate-500 leading-tight mt-0.5">{item.desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Account Expiry Duration */}
          <div className="pt-4 border-t border-slate-100">
            <label className="block text-sm font-bold text-slate-900 mb-2 flex items-center space-x-1.5">
              <Clock className="w-4.5 h-4.5 text-brand-primary" />
              <span>Account Validity Period</span>
            </label>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
              {[
                { id: 'PERMANENT', label: 'Permanent' },
                { id: '7_DAYS', label: '7 Days' },
                { id: '30_DAYS', label: '30 Days' },
                { id: '90_DAYS', label: '90 Days' },
                { id: '1_YEAR', label: '1 Year' },
                { id: 'CUSTOM', label: 'Custom' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setValue('validUntilPreset', opt.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center ${
                    selectedPreset === opt.id
                      ? 'border-brand-primary bg-indigo-50/70 text-brand-primary'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {selectedPreset === 'CUSTOM' && (
              <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center space-x-1">
                  <Calendar className="w-3.5 h-3.5 text-brand-primary" />
                  <span>Select Expiry Date:</span>
                </label>
                <input
                  type="date"
                  {...register('customValidUntil')}
                  min={new Date().toISOString().split('T')[0]}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white"
                />
              </div>
            )}
          </div>

          <div className="pt-5 flex items-center justify-end space-x-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAddDrawerOpen(false)}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold uppercase tracking-wider text-slate-600 bg-slate-100 hover:bg-slate-200"
            >
              CANCEL
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-7 py-2.5 rounded-xl text-sm font-bold uppercase tracking-wider text-white bg-brand-primary hover:bg-brand-primary-hover shadow-sm disabled:opacity-50"
            >
              {isSubmitting ? 'SAVING...' : editingUser ? 'UPDATE USER' : 'CREATE USER'}
            </button>
          </div>
        </form>
      </SlideOver>

      {/* View User Details Modal */}
      {viewingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-scaleUp">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center space-x-3">
                <div className="w-11 h-11 rounded-full bg-[#5b52f9] text-white flex items-center justify-center font-bold text-sm">
                  {getInitials(viewingUser.firstName, viewingUser.lastName)}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {viewingUser.fullName || `${viewingUser.firstName} ${viewingUser.lastName}`.trim()}
                  </h3>
                  <p className="text-xs font-mono text-indigo-600 font-semibold">@{viewingUser.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Role</span>
                <span className="font-bold text-indigo-700">Normal User</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Status</span>
                <StatusBadge status={viewingUser.status} />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Created Date</span>
                <span className="font-medium text-slate-800">
                  {new Date(viewingUser.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-700 uppercase mb-2">Enabled Permissions</p>
                <div className="flex flex-wrap gap-1.5">
                  {PERMISSION_LABELS.filter((p) => viewingUser.permissions?.[p.key]).map((p) => (
                    <span
                      key={p.key}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                    >
                      {p.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-2.5">
              <button
                type="button"
                onClick={() => {
                  const u = viewingUser;
                  setViewingUser(null);
                  navigate(`/biometric-authorizations?userId=${u.id}`);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase text-indigo-700 bg-indigo-50 hover:bg-indigo-100"
              >
                Manage Biometric Limits
              </button>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase text-white bg-brand-primary hover:bg-brand-primary-hover"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
