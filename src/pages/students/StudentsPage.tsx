
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
  Search,
  Plus,
  Download,
  MoreVertical,
  Fingerprint as FingerprintIcon,
  Trash2,
  Edit,
  Eye,
  AlertTriangle,
  RefreshCw,
  ArrowLeft,
  X,
  FileText,
} from 'lucide-react';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';

import {
  studentService,
  type CreateStudentPayload,
  type UpdateStudentPayload,
  type StudentFingerprint,
} from '../../services/student.service';

import { batchService } from '../../services/batch.service';
import { userService } from '../../services/user.service';
import { biometricAuthService } from '../../services/biometricAuth.service';
import { exportService } from '../../services/export.service';
import { mfs100Service } from '../../services/mfs100.service';

import { Student, Batch, User, UserBiometricSummary } from '../../types';
import { useAuth } from '../../context/AuthContext';

import { StatusBadge } from '../../components/common/StatusBadge';
import { Pagination } from '../../components/common/Pagination';
import { SlideOver } from '../../components/common/SlideOver';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { TableLoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

import {
  FingerprintScanCard,
  FingerprintData,
} from '../../components/fingerprint/FingerprintScanCard';

import { AIFingerprintEnhancer } from '../../services/aiFingerprintEnhancer.service';
import { BiometricFingerprintView } from '../../components/biometrics/BiometricFingerprintView';
import { StudentDetailsView } from './StudentDetailsView';
import { pdfExportService } from '../../services/pdfExport.service';

// --------------------------------------------------
// FORM VALIDATION
// --------------------------------------------------

const studentSchema = z.object({
  firstName: z.string().trim().min(1, 'First Name is required'),

  lastName: z.string().trim().min(1, 'Last Name is required'),

  mobileNumber: z
    .string()
    .regex(/^[0-9]{10}$/, 'Mobile number must be exactly 10 digits'),

  email: z
    .string()
    .email('Invalid email address')
    .optional()
    .or(z.literal('')),

  batchId: z.string().min(1, 'Please select a batch'),

  status: z.enum(['ACTIVE', 'INACTIVE']),
});

type StudentFormData = z.infer<typeof studentSchema>;

type FingerIndex =
  | 'FINGER_1'
  | 'FINGER_2'
  | 'FINGER_3';

// --------------------------------------------------
// COMPONENT
// --------------------------------------------------

export const StudentsPage: React.FC = () => {
  // --------------------------------------------------
  // STATES
  // --------------------------------------------------

  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [filterUsers, setFilterUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');

  const [isLoading, setIsLoading] = useState(true);
  const [isReconnecting, setIsReconnecting] = useState(false);

  const [search, setSearch] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);

  // Only newly captured fingerprint data is held here.
  const [finger1, setFinger1] = useState<FingerprintData | null>(null);
  const [finger2, setFinger2] = useState<FingerprintData | null>(null);
  const [finger3, setFinger3] = useState<FingerprintData | null>(null);

  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false);

  const [drawerMode, setDrawerMode] = useState<'DIAGNOSTIC' | 'FORM'>('FORM');

  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);

  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [activeMenuStudent, setActiveMenuStudent] = useState<Student | null>(null);

  // Batch Selection Modal for PDF/Export Download
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [downloadBatchId, setDownloadBatchId] = useState('');
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  const navigate = useNavigate();
  const { isAdmin, hasPermission } = useAuth();
  const canCreateStudent = hasPermission('studentCreate');
  const canEditStudent = hasPermission('studentEdit');
  const canRegisterBiometric = hasPermission('biometricRegister');
  const canExport = hasPermission('exports');
  const [biometricSummary, setBiometricSummary] = useState<UserBiometricSummary | null>(null);

  // Close desktop action menu on outside click
  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveMenuId(null);
    };
    if (activeMenuId) {
      document.addEventListener('click', handleGlobalClick);
      return () => document.removeEventListener('click', handleGlobalClick);
    }
  }, [activeMenuId]);

  const { id: routeStudentId } = useParams<{ id?: string }>();

  // --------------------------------------------------
  // REACT HOOK FORM
  // --------------------------------------------------

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<StudentFormData>({
    resolver: zodResolver(studentSchema),

    defaultValues: {
      firstName: '',
      lastName: '',
      mobileNumber: '',
      email: '',
      batchId: '',
      status: 'ACTIVE',
    },
  });

  // --------------------------------------------------
  // CLEAR FINGERPRINT STATES
  // --------------------------------------------------

  const clearFingerprintStates = useCallback(() => {
    setFinger1(null);
    setFinger2(null);
    setFinger3(null);
  }, []);

  // --------------------------------------------------
  // ROUTE AND STUDENT DETAILS
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    if (!routeStudentId) {
      setViewingStudent(null);
      return;
    }

    studentService
      .getStudentById(routeStudentId)
      .then((res) => {
        if (!cancelled) {
          setViewingStudent(res);
        }
      })
      .catch(() => {
        if (!cancelled) {
          toast.error('Student not found');
          navigate('/students');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routeStudentId, navigate]);

  // --------------------------------------------------
  // LOAD BATCHES
  // --------------------------------------------------

  const loadBatches = useCallback(async () => {
    try {
      const res = await batchService.getBatches({
        limit: 100,
      });

      setBatches(res.data || []);
    } catch {
      toast.error('Failed to load batches');
    }
  }, []);

  const loadBiometricSummary = useCallback(async () => {
    if (isAdmin) {
      setBiometricSummary(null);
      return;
    }
    try {
      const res = await biometricAuthService.getMySummary();
      setBiometricSummary(res);
    } catch {
      // Silently ignore if biometric quota summary is unavailable
    }
  }, [isAdmin]);

  useEffect(() => {
    loadBatches();
    loadBiometricSummary();
  }, [loadBatches, loadBiometricSummary]);

  // --------------------------------------------------
  // LOAD STUDENTS
  // --------------------------------------------------

  const loadStudents = useCallback(async () => {
    setIsLoading(true);

    try {
      const res = await studentService.getStudents({
        page: currentPage,
        limit: 10,
        search,
        batchId: selectedBatch,
        createdById: isAdmin && selectedUserId ? selectedUserId : undefined,
      });

      setStudents(res.data || []);
      setTotalPages(res.meta?.totalPages || 1);
      setTotalResults(res.meta?.total || 0);
    } catch {
      toast.error('Failed to fetch students from server');
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, search, selectedBatch, selectedUserId, isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      userService
        .getUsers({ limit: 100 })
        .then((res) => setFilterUsers((res?.data || []) as User[]))
        .catch(() => {});
    }
  }, [isAdmin]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // --------------------------------------------------
  // OPEN ADD STUDENT FORM
  // --------------------------------------------------

  const handleOpenAdd = () => {
    reset({
      firstName: '',
      lastName: '',
      mobileNumber: '',
      email: '',
      batchId: batches[0]?.id || '',
      status: 'ACTIVE',
    });

    clearFingerprintStates();

    setEditingStudent(null);
    setDrawerMode('FORM');
    setActiveMenuId(null);
    setIsAddDrawerOpen(true);
  };

  // --------------------------------------------------
  // CLOSE FORM
  // --------------------------------------------------

  const handleCloseForm = () => {
    setIsAddDrawerOpen(false);
    setEditingStudent(null);
    setDrawerMode('FORM');

    clearFingerprintStates();

    reset({
      firstName: '',
      lastName: '',
      mobileNumber: '',
      email: '',
      batchId: '',
      status: 'ACTIVE',
    });
  };

  // --------------------------------------------------
  // RECONNECT MFS100
  // --------------------------------------------------

  const handleReconnect = async () => {
    if (isReconnecting) return;

    setIsReconnecting(true);

    toast.loading(
      'Checking Mantra MFS100 service on port 8003...',
      { id: 'recon-toast' }
    );

    try {
      const status = await mfs100Service.checkDevice();

      if (status.connected && status.status === 'READY') {
        toast.success(
          status.message,
          { id: 'recon-toast' }
        );

        setDrawerMode('FORM');
      } else {
        toast.error(
          status.message || 'MFS100 scanner is not ready.',
          {
            id: 'recon-toast',
            duration: 5000,
          }
        );
      }
    } catch {
      toast.error(
        'Unable to connect to Mantra MFS100 on port 8003.',
        { id: 'recon-toast' }
      );
    } finally {
      setIsReconnecting(false);
    }
  };

  // --------------------------------------------------
  // OPEN EDIT STUDENT
  // --------------------------------------------------

  const handleOpenEdit = (student: Student) => {
    setEditingStudent(student);

    reset({
      firstName: student.firstName,
      lastName: student.lastName,
      mobileNumber: student.mobileNumber,
      email: student.email || '',
      batchId: student.batchId,
      status: student.status,
    });

    /*
     * Do not create fake biometric templates.
     *
     * Existing enrollment status is retained in the database.
     * Only newly scanned fingers are submitted during update.
     */

    clearFingerprintStates();

    setDrawerMode('FORM');
    setIsAddDrawerOpen(true);
    setActiveMenuId(null);
  };

  // --------------------------------------------------
  // COLLECT NEWLY CAPTURED FINGERPRINTS
  // --------------------------------------------------

  const getFingerprintsToSave = async (): Promise<StudentFingerprint[]> => {
    const fingerprints: FingerprintData[] = [
      finger1,
      finger2,
      finger3,
    ].filter(
      (finger): finger is FingerprintData => finger !== null
    );

    const receivedIndexes = new Set<string>();
    const processedList: StudentFingerprint[] = [];

    for (const finger of fingerprints) {
      if (
        !finger.biometricData ||
        typeof finger.biometricData !== 'string' ||
        !finger.biometricData.trim()
      ) {
        throw new Error(
          `${finger.fingerIndex}: Actual biometric template is missing.`
        );
      }

      if (
        !Number.isFinite(finger.qualityScore) ||
        finger.qualityScore < 0 ||
        finger.qualityScore > 100
      ) {
        throw new Error(
          `${finger.fingerIndex}: Invalid fingerprint quality score.`
        );
      }

      if (
        !finger.deviceModel ||
        !finger.deviceModel.trim()
      ) {
        throw new Error(
          `${finger.fingerIndex}: Scanner device information is missing.`
        );
      }

      if (receivedIndexes.has(finger.fingerIndex)) {
        throw new Error(
          `${finger.fingerIndex}: Duplicate fingerprint detected.`
        );
      }

      receivedIndexes.add(finger.fingerIndex);

      // Improve / enhance the raw captured finger into HD white ridges on black background for student list
      let finalPreviewImage = finger.previewImage;
      const sourceImage = finger.originalPreviewImage || finger.previewImage;
      if (sourceImage) {
        try {
          finalPreviewImage = await AIFingerprintEnhancer.enhance(sourceImage);
        } catch (err) {
          console.warn('AI Fingerprint enhancement fallback:', err);
          finalPreviewImage = finger.previewImage;
        }
      }

      processedList.push({
        fingerIndex: finger.fingerIndex,
        biometricData: finger.biometricData,
        qualityScore: finger.qualityScore,
        deviceModel: finger.deviceModel,
        scannedAt: finger.scannedAt,
        previewImage: finalPreviewImage,
      });
    }

    return processedList;
  };

  // --------------------------------------------------
  // SAVE OR UPDATE STUDENT
  // --------------------------------------------------

  const handleFormSubmit = async (data: StudentFormData) => {
    try {
      const fingerprintsToSave = await getFingerprintsToSave();

      if (editingStudent) {
        const updatePayload: UpdateStudentPayload = {
          firstName: data.firstName,
          lastName: data.lastName,
          mobileNumber: data.mobileNumber,
          email: data.email || '',
          batchId: data.batchId,
          status: data.status,
        };

        /*
         * IMPORTANT:
         * Only send fingerprints when new captures exist.
         * Never send an empty array to clear existing enrollment.
         */

        if (fingerprintsToSave.length > 0) {
          updatePayload.fingerprints = fingerprintsToSave;
        }

        await studentService.updateStudent(
          editingStudent.id,
          updatePayload
        );

        toast.success(
          fingerprintsToSave.length > 0
            ? 'Student details and new fingerprint captures updated successfully!'
            : 'Student details updated successfully!'
        );
      } else {
        const createPayload: CreateStudentPayload = {
          firstName: data.firstName,
          lastName: data.lastName,
          mobileNumber: data.mobileNumber,
          email: data.email || '',
          batchId: data.batchId,
          status: data.status,
        };

        if (fingerprintsToSave.length > 0) {
          createPayload.fingerprints = fingerprintsToSave;
        }

        await studentService.createStudent(createPayload);

        toast.success(
          fingerprintsToSave.length > 0
            ? `Student registered with ${fingerprintsToSave.length} actual fingerprint capture(s)!`
            : 'Student registered successfully!'
        );
      }

      handleCloseForm();

      await loadStudents();
      await loadBiometricSummary();
    } catch (err: unknown) {
      const error = err as {
        response?: {
          data?: {
            message?: string;
          };
        };
      };

      toast.error(
        error.response?.data?.message ||
        (err instanceof Error
          ? err.message
          : 'Student operation failed')
      );
    }
  };

  // --------------------------------------------------
  // DELETE STUDENT
  // --------------------------------------------------

  const handleDeleteConfirm = async () => {
    if (!deletingStudent) return;

    try {
      await studentService.deleteStudent(deletingStudent.id);

      toast.success(
        `Student ${deletingStudent.firstName} deleted successfully`
      );

      setDeletingStudent(null);

      await loadStudents();
      await loadBiometricSummary();
    } catch (err: unknown) {
      const error = err as {
        response?: {
          data?: {
            message?: string;
          };
        };
      };

      toast.error(
        error.response?.data?.message ||
        'Failed to delete student'
      );
    }
  };

  // --------------------------------------------------
  // EXPORT / DOWNLOAD PDF & EXCEL WITH BATCH SELECT
  // --------------------------------------------------

  const handleOpenDownloadModal = () => {
    setDownloadBatchId(selectedBatch || '');
    setIsDownloadModalOpen(true);
  };

  const handleDownloadPDF = async () => {
    setIsGeneratingPDF(true);
    try {
      toast.loading('Generating student list PDF...', { id: 'pdf-toast' });

      const res = await studentService.getStudents({
        page: 1,
        limit: 1000,
        batchId: downloadBatchId || undefined,
      });

      const list: Student[] = res.data || [];
      if (list.length === 0) {
        toast.error('No students found for this batch.', { id: 'pdf-toast' });
        return;
      }

      const selectedBatchObj = batches.find((b) => b.id === downloadBatchId);
      const batchLabel = selectedBatchObj ? selectedBatchObj.name : 'All_Batches';

      await pdfExportService.generateStudentListPDF(list, batchLabel);
      setIsDownloadModalOpen(false);
      toast.success('PDF downloaded successfully!', { id: 'pdf-toast' });
    } catch {
      toast.error('Failed to generate PDF. Please try again.', { id: 'pdf-toast' });
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleDownloadExcel = async () => {
    try {
      toast.loading('Generating student list Excel...', { id: 'pdf-toast' });
      await exportService.exportStudents('xlsx', downloadBatchId || undefined);
      setIsDownloadModalOpen(false);
      toast.success('Excel file downloaded successfully!', { id: 'pdf-toast' });
    } catch {
      toast.error('Failed to export Excel file.', { id: 'pdf-toast' });
    }
  };

  const handleViewStudent = (student: Student) => {
    setActiveMenuId(null);
    setActiveMenuStudent(null);
    setViewingStudent(student);
    navigate(`/students/${student.id}`);
  };

  // --------------------------------------------------
  // STUDENT DETAILS VIEW
  // --------------------------------------------------

  if (viewingStudent) {
    return (
      <StudentDetailsView
        student={viewingStudent}
        onBack={() => {
          setViewingStudent(null);
          navigate('/students');
        }}
      />
    );
  }

  // --------------------------------------------------
  // MAIN PAGE
  // --------------------------------------------------

  return (
    <div className="space-y-6">

      {/* STUDENTS TABLE */}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">

        {/* HEADER */}

        <div className="p-4 sm:p-6 pb-4 sm:pb-5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 sm:gap-4 border-b border-slate-100">

          <h2 className="hidden sm:block text-2xl font-bold text-slate-900 tracking-tight">
            Students List
          </h2>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 sm:gap-3.5 w-full lg:w-auto">

            {isAdmin && (
              <select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  setCurrentPage(1);
                }}
                className="hidden sm:block px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 bg-white min-w-[165px]"
              >
                <option value="">All Users</option>
                {filterUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName || `${u.firstName} ${u.lastName}`.trim()} (@{u.username})
                  </option>
                ))}
              </select>
            )}

            {/* BATCH FILTER (visible on tablet/desktop) */}

            <select
              value={selectedBatch}
              onChange={(e) => {
                setSelectedBatch(e.target.value);
                setCurrentPage(1);
              }}
              className="hidden sm:block px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 bg-white min-w-[165px]"
            >
              <option value="">Select Batch</option>

              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.name}
                </option>
              ))}
            </select>

            {/* SEARCH - Full width on mobile as in video frame */}

            <div className="relative w-full sm:w-auto sm:flex-initial sm:min-w-[230px]">

              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search Student"
                className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#5b52f9]/20 focus:border-[#5b52f9]"
              />

              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />

            </div>

            {/* EXPORT - Opens Batch Select Modal first as requested */}

            {canExport && (
              <button
                type="button"
                onClick={handleOpenDownloadModal}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#5b52f9] hover:bg-[#4d44e5] flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>DOWNLOAD</span>
              </button>
            )}

            {/* ADD STUDENT - Full width on mobile stacked below DOWNLOAD as in video */}

            {canCreateStudent && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#5b52f9] hover:bg-[#4d44e5] flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>ADD</span>
              </button>
            )}

          </div>
        </div>

        {/* TABLE CONTENT */}

        {isLoading ? (
          <TableLoadingSkeleton rows={6} cols={7} />
        ) : students.length === 0 ? (
          <EmptyState
            title="No students found"
            description="No student records match your selected criteria."
            actionText={canCreateStudent ? '+ ADD STUDENT' : undefined}
            onAction={canCreateStudent ? handleOpenAdd : undefined}
          />
        ) : (
          <div className="overflow-x-auto -webkit-overflow-scrolling-touch">

            <table className="w-full text-left text-sm whitespace-nowrap">

              <thead>
                <tr className="border-b border-slate-100 text-slate-500 uppercase text-xs font-semibold bg-slate-50/70">

                  <th className="py-3.5 px-4 sm:px-6 min-w-[55px]">S.NO</th>
                  <th className="py-3.5 px-4 sm:px-6 min-w-[150px]">NAME</th>
                  <th className="py-3.5 px-4 sm:px-6 min-w-[125px]">BATCH</th>
                  <th className="py-3.5 px-4 sm:px-6 min-w-[95px]">STATUS</th>
                  <th className="py-3 sm:py-3.5 px-2 text-center min-w-[90px] sm:min-w-[120px] w-[90px] sm:w-[120px]">FINGER 1</th>
                  <th className="py-3 sm:py-3.5 px-2 text-center min-w-[90px] sm:min-w-[120px] w-[90px] sm:w-[120px]">FINGER 2</th>
                  <th className="py-3 sm:py-3.5 px-2 text-center min-w-[90px] sm:min-w-[120px] w-[90px] sm:w-[120px]">FINGER 3</th>
                  <th className="py-3.5 px-4 sm:px-6 text-center min-w-[70px] sm:min-w-[85px]">ACTION</th>

                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">

                {students.map((student, idx) => (

                  <tr
                    key={student.id}
                    className="hover:bg-slate-50/60 transition-colors"
                  >

                    {/* SERIAL NUMBER */}

                    <td className="py-3 px-4 sm:px-6 text-slate-600 font-medium min-w-[55px]">
                      {(currentPage - 1) * 10 + idx + 1}
                    </td>

                    {/* STUDENT NAME */}

                    <td className="py-3 px-4 sm:px-6 min-w-[150px]">

                      <div className="font-semibold text-slate-800">
                        {student.firstName} {student.lastName}
                      </div>

                      <div className="text-xs text-slate-500 mt-0.5">
                        {student.mobileNumber}
                        {isAdmin && student.createdBy?.username ? (
                          <span className="ml-1.5 text-slate-400">
                            · @{student.createdBy.username}
                          </span>
                        ) : null}
                      </div>

                    </td>

                    {/* BATCH */}

                    <td className="py-3 px-4 sm:px-6 text-slate-700 min-w-[125px]">
                      {student.batchName}
                    </td>

                    {/* STATUS */}

                    <td className="py-3 px-4 sm:px-6 min-w-[95px]">
                      <StatusBadge status={student.status} />
                    </td>

                    {/* FINGER 1 */}
                    <td className="py-2.5 px-2 text-center min-w-[90px] sm:min-w-[120px] w-[90px] sm:w-[120px]">
                      <BiometricFingerprintView
                        fingerIndex="FINGER_1"
                        isEnrolled={!!student.finger1?.isEnrolled}
                        qualityScore={student.finger1?.qualityScore ?? 0}
                        previewImage={student.finger1?.previewImage}
                        seed={`${student.id || student.mobileNumber}_FINGER_1`}
                        showQualityBadge={false}
                        size="md"
                        onClick={() => handleViewStudent(student)}
                      />
                    </td>

                    {/* FINGER 2 */}
                    <td className="py-2.5 px-2 text-center min-w-[90px] sm:min-w-[120px] w-[90px] sm:w-[120px]">
                      <BiometricFingerprintView
                        fingerIndex="FINGER_2"
                        isEnrolled={!!student.finger2?.isEnrolled}
                        qualityScore={student.finger2?.qualityScore ?? 0}
                        previewImage={student.finger2?.previewImage}
                        seed={`${student.id || student.mobileNumber}_FINGER_2`}
                        showQualityBadge={false}
                        size="md"
                        onClick={() => handleViewStudent(student)}
                      />
                    </td>

                    {/* FINGER 3 */}
                    <td className="py-2.5 px-2 text-center min-w-[90px] sm:min-w-[120px] w-[90px] sm:w-[120px]">
                      <BiometricFingerprintView
                        fingerIndex="FINGER_3"
                        isEnrolled={!!student.finger3?.isEnrolled}
                        qualityScore={student.finger3?.qualityScore ?? 0}
                        previewImage={student.finger3?.previewImage}
                        seed={`${student.id || student.mobileNumber}_FINGER_3`}
                        showQualityBadge={false}
                        size="md"
                        onClick={() => handleViewStudent(student)}
                      />
                    </td>

                    {/* ACTION MENU */}

                    <td className="py-3 px-4 sm:px-6 text-center relative min-w-[70px] sm:min-w-[85px]">

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (activeMenuStudent?.id === student.id || activeMenuId === student.id) {
                            setActiveMenuStudent(null);
                            setActiveMenuId(null);
                          } else {
                            setActiveMenuStudent(student);
                            setActiveMenuId(student.id);
                          }
                        }}
                        className="p-2 sm:p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 active:bg-slate-200 transition-colors inline-flex items-center justify-center"
                        title="Actions"
                        aria-label="Actions"
                      >
                        <MoreVertical className="w-5 h-5 sm:w-4 sm:h-4" />
                      </button>

                      {/* Desktop Dropdown Menu (hidden on mobile to prevent table overflow clipping) */}
                      {activeMenuId === student.id && (

                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`hidden sm:block absolute right-6 ${
                            idx >= students.length - 2 && students.length > 2
                              ? 'bottom-full mb-1'
                              : 'top-full mt-1'
                          } w-44 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-30 text-left animate-fadeIn`}
                        >

                          {/* VIEW */}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleViewStudent(student);
                            }}
                            className="w-full px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-indigo-500" />
                            <span>View</span>
                          </button>

                          {/* EDIT */}

                          {canEditStudent && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuId(null);
                                setActiveMenuStudent(null);
                                handleOpenEdit(student);
                              }}
                              className="w-full px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                            >
                              <Edit className="w-3.5 h-3.5 text-amber-500" />
                              <span>Edit</span>
                            </button>
                          )}

                          {/* DELETE (Admin Only) */}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuId(null);
                                setActiveMenuStudent(null);
                                setDeletingStudent(student);
                              }}
                              className="w-full px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 border-t border-slate-100 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                              <span>Delete</span>
                            </button>
                          )}

                        </div>

                      )}

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>
        )}

        {/* PAGINATION */}

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalResults={totalResults}
          pageSize={10}
          onPageChange={setCurrentPage}
        />

      </div>

      {/* --------------------------------------------------
          STUDENT REGISTRATION / EDIT DRAWER
      -------------------------------------------------- */}

      <SlideOver
        isOpen={isAddDrawerOpen}
        title={
          editingStudent
            ? 'Edit Student Details'
            : 'Student Registration Form'
        }
        onClose={handleCloseForm}
        width="max-w-3xl lg:max-w-4xl"
      >

        {/* DIAGNOSTIC MODE */}

        {drawerMode === 'DIAGNOSTIC' && !editingStudent ? (

          <div className="space-y-6">

            <div className="flex flex-col items-center text-center pt-2 pb-2">

              <div className="w-16 h-16 rounded-2xl bg-white border border-rose-200 flex items-center justify-center text-rose-500 mb-4">
                <AlertTriangle className="w-9 h-9" />
              </div>

              <h3 className="text-xl font-bold text-slate-900">
                Fingerprint Scanner Facing Issue
              </h3>

              <p className="text-sm font-semibold text-slate-800 mt-1">
                Mantra MFS100 Client Service is not responding
              </p>

              <p className="text-xs text-slate-400 mt-1">
                Follow these troubleshooting instructions.
              </p>

            </div>

            <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-4">

              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  1. Open Services Management
                </h4>

                <p className="text-xs text-slate-600 mt-1">
                  Press Windows + R, type services.msc and press Enter.
                </p>
              </div>

              <div className="border-t pt-3">
                <h4 className="text-xs font-bold text-slate-900">
                  2. Locate MFS100 Client Service
                </h4>

                <p className="text-xs text-slate-600 mt-1">
                  Find the Mantra MFS100 Client Service in the Services window.
                </p>
              </div>

              <div className="border-t pt-3">
                <h4 className="text-xs font-bold text-slate-900">
                  3. Check Service Status
                </h4>

                <p className="text-xs text-slate-600 mt-1">
                  If the service is stopped, start it. If it is already running, check the device connection and service logs.
                </p>
              </div>

              <div className="border-t pt-3">
                <h4 className="text-xs font-bold text-slate-900">
                  4. Official Mantra Support
                </h4>

                <a
                  href="https://www.mantratec.com/download"
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-blue-600 underline"
                >
                  Mantra Downloads
                </a>
              </div>

              <div className="border-t pt-3">
                <h4 className="text-xs font-bold text-slate-900">
                  5. HTTPS on Vercel (SSL Permission)
                </h4>

                <p className="text-xs text-slate-600 mt-1 mb-2">
                  When accessing from HTTPS, Chrome requires one-time permission for Mantra&apos;s local SSL certificate.
                </p>

                <button
                  type="button"
                  onClick={() => mfs100Service.openCertPermissionTab()}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
                >
                  Open MFS100 Certificate Permission Tab
                </button>
              </div>

            </div>

            <div className="pt-4 border-t flex items-center justify-between">

              <button
                type="button"
                onClick={() => setDrawerMode('FORM')}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-brand-primary bg-indigo-50"
              >
                PROCEED TO REGISTRATION
              </button>

              <button
                type="button"
                onClick={handleReconnect}
                disabled={isReconnecting}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-primary flex items-center gap-2 disabled:opacity-50"
              >
                {isReconnecting && (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                )}

                {isReconnecting
                  ? 'RECONNECTING...'
                  : 'RECONNECT'}
              </button>

            </div>

          </div>

        ) : (

          // --------------------------------------------------
          // REGISTRATION FORM
          // --------------------------------------------------

          <form
            onSubmit={handleSubmit(handleFormSubmit)}
            className="space-y-5 relative"
          >
            {/* SUBMISSION PROCESSING OVERLAY MATCHING EXACT VIDEO AT 52s-60s */}
            {isSubmitting && (
              <div className="absolute inset-0 z-40 bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center min-h-[420px]">
                <div className="relative mb-5 flex items-center justify-center">
                  <div className="w-20 h-20 rounded-full border-4 border-indigo-100 border-t-indigo-600 animate-spin" />
                  <FingerprintIcon className="w-9 h-9 text-indigo-600 absolute animate-pulse" />
                </div>
                <h3 className="text-lg font-bold text-slate-800">
                  Fingerprints are improving...
                </h3>
                <p className="text-xs text-slate-400 mt-1 font-mono">
                  AI enhancing biometric ridge definition & framing
                </p>
              </div>
            )}

            {/* TROUBLESHOOTING NAVIGATION */}

            {!editingStudent && (

              <div className="flex items-center justify-between pb-3 border-b border-slate-100">

                <button
                  type="button"
                  onClick={() => setDrawerMode('DIAGNOSTIC')}
                  className="inline-flex items-center text-xs font-semibold text-slate-500"
                >
                  <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                  Scanner Troubleshooting Guide
                </button>

                <span className="text-[11px] font-semibold text-slate-500">
                  MFS100 | Port 8003
                </span>

              </div>

            )}

            {/* PERSONAL INFORMATION */}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              <div>

                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  First Name *
                </label>

                <input
                  type="text"
                  {...register('firstName')}
                  placeholder="Enter First Name"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"
                />

                {errors.firstName && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.firstName.message}
                  </p>
                )}

              </div>

              <div>

                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Last Name *
                </label>

                <input
                  type="text"
                  {...register('lastName')}
                  placeholder="Enter Last Name"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"
                />

                {errors.lastName && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.lastName.message}
                  </p>
                )}

              </div>

            </div>

            {/* CONTACT INFORMATION */}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              <div>

                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Mobile Number *
                </label>

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  {...register('mobileNumber')}
                  placeholder="10-digit mobile number"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-mono"
                />

                {errors.mobileNumber && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.mobileNumber.message}
                  </p>
                )}

              </div>

              <div>

                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>

                <input
                  type="email"
                  {...register('email')}
                  placeholder="student@example.com (optional)"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"
                />

                {errors.email && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.email.message}
                  </p>
                )}

              </div>

            </div>

            {/* BATCH AND STATUS */}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              <div>

                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Select Batch *
                </label>

                <select
                  {...register('batchId')}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">-- Choose Batch --</option>

                  {batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>
                      {batch.name} ({batch.status})
                      {isAdmin && batch.createdBy?.username
                        ? ` · @${batch.createdBy.username}`
                        : ''}
                    </option>
                  ))}

                </select>

                {errors.batchId && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.batchId.message}
                  </p>
                )}

              </div>

              <div>

                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Student Status
                </label>

                <select
                  {...register('status')}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>

              </div>

            </div>

            {/* BIOMETRIC REGISTRATION - EXACT DESIGN MATCHING SCREENSHOT */}
            <div className="pt-6 border-t border-slate-100">
              {(() => {
                const selectedBatchIdForm = watch('batchId');
                const batchAuth = biometricSummary?.batches.find(
                  (b) => b.batchId === selectedBatchIdForm
                );
                const alreadyEnrolledInCurrentBatch = Boolean(
                  editingStudent &&
                    editingStudent.batchId === selectedBatchIdForm &&
                    (editingStudent.finger1?.isEnrolled ||
                      editingStudent.finger2?.isEnrolled ||
                      editingStudent.finger3?.isEnrolled)
                );
                const isBiometricCaptureLocked =
                  isSubmitting ||
                  !canRegisterBiometric ||
                  (!isAdmin &&
                    (!batchAuth ||
                      batchAuth.status !== 'ACTIVE' ||
                      (batchAuth.remainingCandidates <= 0 && !alreadyEnrolledInCurrentBatch)));

                return (
                  <>
                    {!isAdmin && (
                      <div
                        className={`mb-4 rounded-xl border px-4 py-3 text-xs font-medium ${
                          !canRegisterBiometric ||
                          !batchAuth ||
                          batchAuth.status !== 'ACTIVE' ||
                          (batchAuth.remainingCandidates <= 0 && !alreadyEnrolledInCurrentBatch)
                            ? 'bg-amber-50 border-amber-200 text-amber-800'
                            : 'bg-indigo-50 border-indigo-200 text-indigo-800'
                        }`}
                      >
                        {!canRegisterBiometric ? (
                          <span>
                            Biometric registration permission is disabled for your account. Contact Admin.
                          </span>
                        ) : !selectedBatchIdForm ? (
                          <span>
                            Select a batch to view your Admin-approved biometric candidate limit.
                          </span>
                        ) : !batchAuth ? (
                          <span>
                            Admin has not approved biometric registration for this batch yet. Contact Admin to authorize candidates for this batch.
                          </span>
                        ) : batchAuth.status !== 'ACTIVE' ? (
                          <span>
                            Biometric authorization for <strong>{batchAuth.batchName}</strong> is currently <strong>{batchAuth.status}</strong>. Contact Admin.
                          </span>
                        ) : (
                          <span>
                            <strong>{batchAuth.batchName}</strong> Biometric Quota: {batchAuth.registeredCandidates} / {batchAuth.maxCandidates} used · <strong>{batchAuth.remainingCandidates}</strong> remaining
                            {batchAuth.remainingCandidates <= 0 && !alreadyEnrolledInCurrentBatch
                              ? ' (Limit reached — contact Admin to increase limit)'
                              : ''}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4.5 my-2">
                      <FingerprintScanCard
                        label="1. Fingerprint Capture"
                        fingerIndex="FINGER_1"
                        value={finger1}
                        onChange={setFinger1}
                        isReadOnly={isBiometricCaptureLocked}
                      />

                      <FingerprintScanCard
                        label="2. Fingerprint Capture"
                        fingerIndex="FINGER_2"
                        value={finger2}
                        onChange={setFinger2}
                        isReadOnly={isBiometricCaptureLocked}
                      />

                      <FingerprintScanCard
                        label="3. Fingerprint Capture"
                        fingerIndex="FINGER_3"
                        value={finger3}
                        onChange={setFinger3}
                        isReadOnly={isBiometricCaptureLocked}
                      />
                    </div>
                  </>
                );
              })()}

              {/* Exact Warning text matching screenshot */}
              <div className="mt-6 mb-2 text-left">
                <p className="text-xs text-[#f43f5e] font-medium leading-relaxed">
                  <strong className="font-bold">Warning:</strong> This system utilizes student fingerprint data. Unauthorized access, use, or distribution of this sensitive information for personal or illegal purposes is strictly prohibited and may result in severe legal consequences. Ensure compliance with all applicable laws and regulations when handling this data.
                </p>
              </div>
            </div>

            {/* FORM ACTIONS MATCHING SCREENSHOT (RESET & SUBMIT) */}
            <div className="pt-5 flex flex-col sm:flex-row items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  reset({
                    firstName: '',
                    lastName: '',
                    mobileNumber: '',
                    email: '',
                    batchId: batches[0]?.id || '',
                    status: 'ACTIVE',
                  });
                  setFinger1(null);
                  setFinger2(null);
                  setFinger3(null);
                  toast.success('Form reset successfully.');
                }}
                disabled={isSubmitting}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-[#f97316] hover:bg-orange-600 shadow-sm transition-all disabled:opacity-50 text-center"
              >
                RESET
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto px-7 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-[#6366f1] hover:bg-indigo-600 shadow-sm transition-all disabled:opacity-50 text-center"
              >
                {isSubmitting ? 'SUBMITTING...' : 'SUBMIT'}
              </button>
            </div>

          </form>

        )}

      </SlideOver>

      {/* MOBILE ACTION BOTTOM SHEET (View, Edit, Delete for phones - Never clipped by table scroll) */}
      {activeMenuStudent && (
        <div className="sm:hidden fixed inset-0 z-50 flex flex-col justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-fadeIn"
            onClick={() => {
              setActiveMenuStudent(null);
              setActiveMenuId(null);
            }}
          />

          {/* Action Sheet Card */}
          <div className="relative bg-white rounded-t-3xl shadow-2xl p-5 border-t border-slate-200 z-10 animate-slideUp">
            {/* Grab Bar */}
            <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mb-4" />

            {/* Header: Student Name & Batch */}
            <div className="flex items-start justify-between pb-3.5 border-b border-slate-100 mb-4">
              <div>
                <p className="text-base font-bold text-slate-900 leading-tight">
                  {activeMenuStudent.firstName} {activeMenuStudent.lastName}
                </p>
                <p className="text-xs font-mono text-slate-500 mt-1">
                  {activeMenuStudent.mobileNumber} • {activeMenuStudent.batchName}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveMenuStudent(null);
                  setActiveMenuId(null);
                }}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Actions: View, Edit, Delete */}
            <div className="space-y-2.5">
              {/* VIEW */}
              <button
                type="button"
                onClick={() => handleViewStudent(activeMenuStudent)}
                className="w-full py-3.5 px-4 rounded-xl text-sm font-bold text-slate-800 bg-slate-50 active:bg-slate-100 flex items-center gap-3 transition-colors text-left"
              >
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-slate-900">View Student Details</p>
                  <p className="text-xs text-slate-400 font-normal">View verified biometric fingerprints and profile</p>
                </div>
              </button>

              {/* EDIT */}
              {canEditStudent && (
                <button
                  type="button"
                  onClick={() => {
                    const s = activeMenuStudent;
                    setActiveMenuStudent(null);
                    setActiveMenuId(null);
                    handleOpenEdit(s);
                  }}
                  className="w-full py-3.5 px-4 rounded-xl text-sm font-bold text-slate-800 bg-slate-50 active:bg-slate-100 flex items-center gap-3 transition-colors text-left"
                >
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
                    <Edit className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Edit Student</p>
                    <p className="text-xs text-slate-400 font-normal">Update student name, mobile or batch</p>
                  </div>
                </button>
              )}

              {/* DELETE (Admin Only) */}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const s = activeMenuStudent;
                    setActiveMenuStudent(null);
                    setActiveMenuId(null);
                    setDeletingStudent(s);
                  }}
                  className="w-full py-3.5 px-4 rounded-xl text-sm font-bold text-rose-600 bg-rose-50 active:bg-rose-100 flex items-center gap-3 transition-colors text-left"
                >
                  <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                    <Trash2 className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <p className="font-bold text-rose-700">Delete Student</p>
                    <p className="text-xs text-rose-400 font-normal">Permanently remove student record</p>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION */}

      <ConfirmationModal
        isOpen={!!deletingStudent}
        title="Confirm Student Deletion"
        message={`Are you sure you want to delete student '${deletingStudent?.firstName} ${deletingStudent?.lastName}'?`}
        confirmLabel="DELETE"
        isDestructive
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingStudent(null)}
      />

      {/* BATCH SELECT MODAL FOR PDF/EXCEL DOWNLOAD */}
      {isDownloadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity animate-fadeIn"
            onClick={() => !isGeneratingPDF && setIsDownloadModalOpen(false)}
          />

          {/* Dialog Card */}
          <div className="relative bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 z-10 animate-scaleUp">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#5b52f9]">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 leading-tight">
                    Download Students PDF
                  </h3>
                  <p className="text-xs text-slate-500">
                    Select a batch to download official biometric directory
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => !isGeneratingPDF && setIsDownloadModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Batch Select Field */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Select Batch
                </label>
                <select
                  value={downloadBatchId}
                  onChange={(e) => setDownloadBatchId(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#5b52f9]/20 focus:border-[#5b52f9] transition-all"
                >
                  <option value="">All Batches</option>
                  {batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>
                      {batch.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* PDF Preview Notice */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600 space-y-1">
                <p className="font-bold text-slate-800 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                  Official PDF Layout:
                </p>
                <p className="text-slate-500 leading-relaxed">
                  Generates 6 students per A4 page with high-definition vector fingerprints (Fingerprint 1, 2 &amp; 3) matching the official directory format.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 space-y-2">
                {/* PRIMARY: DOWNLOAD PDF */}
                <button
                  type="button"
                  disabled={isGeneratingPDF}
                  onClick={handleDownloadPDF}
                  className="w-full py-3.5 px-4 rounded-xl text-sm font-bold uppercase tracking-wider text-white bg-[#5b52f9] hover:bg-[#4d44e5] active:bg-[#4338ca] shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isGeneratingPDF ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>GENERATING PDF...</span>
                    </>
                  ) : (
                    <>
                      <FileText className="w-4.5 h-4.5" />
                      <span>DOWNLOAD PDF</span>
                    </>
                  )}
                </button>

                {/* SECONDARY: EXCEL EXPORT */}
                <button
                  type="button"
                  disabled={isGeneratingPDF}
                  onClick={handleDownloadExcel}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-700 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Download className="w-4 h-4 text-slate-500" />
                  <span>DOWNLOAD EXCEL (.XLSX)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
