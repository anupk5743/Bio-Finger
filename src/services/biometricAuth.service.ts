import api from './api';
import {
  BiometricAuthorizationRecord,
  BiometricAuthStatusType,
  UserBiometricSummary,
} from '../types';

export const biometricAuthService = {
  async list(params?: { userId?: string; batchId?: string; status?: string }) {
    const response = await api.get('/biometric-authorizations', { params });
    return response.data.data as BiometricAuthorizationRecord[];
  },

  async assign(data: {
    userId: string;
    batchIds: string[];
    maxCandidates: number;
    status: BiometricAuthStatusType;
  }) {
    const response = await api.post('/biometric-authorizations', data);
    return response.data;
  },

  async update(
    id: string,
    data: { maxCandidates?: number; status?: BiometricAuthStatusType }
  ) {
    const response = await api.put(`/biometric-authorizations/${id}`, data);
    return response.data;
  },

  async updateStatus(id: string, status: BiometricAuthStatusType) {
    const response = await api.patch(`/biometric-authorizations/${id}/status`, {
      status,
    });
    return response.data;
  },

  async getMySummary() {
    const response = await api.get('/biometric-authorizations/my-summary');
    return response.data.data as UserBiometricSummary;
  },
};
