export type RoleType = 'ADMIN' | 'USER';
export type StatusType = 'ACTIVE' | 'INACTIVE';
export type BiometricAuthStatusType = 'ACTIVE' | 'INACTIVE' | 'REVOKED';
export type FingerIndexType = 'FINGER_1' | 'FINGER_2' | 'FINGER_3';

export interface UserPermissions {
  dashboard: boolean;
  studentsView: boolean;
  studentCreate: boolean;
  studentEdit: boolean;
  batchesView: boolean;
  batchCreate: boolean;
  batchEdit: boolean;
  biometricRegister: boolean;
  deviceStatus: boolean;
  exports: boolean;
}

export interface User {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  fullName?: string;
  email: string;
  mobileNumber: string;
  role:
    | {
        id?: string;
        name: RoleType;
        description?: string;
      }
    | RoleType;
  status: StatusType;
  permissions?: UserPermissions;
  validUntil?: string | null;
  createdAt: string;
  updatedAt?: string;
  _count?: {
    createdBatches?: number;
    createdStudents?: number;
    biometricAuthorizations?: number;
  };
}

export interface BiometricAuthorizationRecord {
  id: string;
  userId: string;
  batchId: string;
  maxCandidates: number;
  registeredCandidates: number;
  remainingCandidates: number;
  status: BiometricAuthStatusType;
  approvedById?: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    username: string;
    fullName: string;
    status: StatusType;
  };
  batch: {
    id: string;
    name: string;
    status: StatusType;
    createdById?: string | null;
    createdByUsername?: string | null;
  };
}

export interface BiometricSummaryBatch {
  id: string;
  batchId: string;
  batchName: string;
  createdBy?: {
    id: string;
    username?: string;
    firstName: string;
    lastName: string;
  } | null;
  batchStatus: StatusType;
  maxCandidates: number;
  registeredCandidates: number;
  remainingCandidates: number;
  status: BiometricAuthStatusType;
  updatedAt: string;
}

export interface UserBiometricSummary {
  totalApproved: number;
  totalRegistered: number;
  totalRemaining: number;
  overallStatus: 'ACTIVE' | 'INACTIVE' | 'REVOKED' | 'NONE';
  batches: BiometricSummaryBatch[];
}

export interface Batch {
  id: string;
  name: string;
  status: StatusType;
  validUntil?: string | null;
  createdAt: string;
  updatedAt?: string;
  createdBy?: {
    id: string;
    username?: string;
    firstName: string;
    lastName: string;
    email?: string;
  } | null;
  totalStudents: number;
  activeStudents: number;
  inactiveStudents: number;
}

export interface FingerprintSlot {
  isEnrolled: boolean;
  qualityScore: number;
  createdAt?: string;
  previewImage?: string | null;
}

export interface Student {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  mobileNumber: string;
  email?: string | null;
  status: StatusType;
  batchId: string;
  batchName: string;
  createdBy?: {
    id: string;
    username?: string;
    firstName: string;
    lastName: string;
  } | null;
  createdAt: string;
  updatedAt?: string;
  finger1: FingerprintSlot | null;
  finger2: FingerprintSlot | null;
  finger3: FingerprintSlot | null;
}

export interface DeviceStatus {
  connected: boolean;
  status: 'CONNECTED' | 'DISCONNECTED' | 'SERVICE_NOT_RUNNING' | 'DRIVER_NOT_WORKING' | 'DEVICE_NOT_DETECTED';
  deviceName: string;
  driverInstalled: boolean;
  serviceRunning: boolean;
  message: string;
  port?: number;
  url?: string;
  details?: any;
}

export interface DashboardSummary {
  totalBatches: number;
  batchesCreatedByUsers: number;
  remainingBatches: number;
  totalStudents: number;
  activeStudents: number;
  inactiveStudents: number;
  totalUsers: number;
  totalEnrolledFingers: number;
}
