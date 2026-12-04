import type { HealthResponse } from '../types/api';
import type {AuthenticatedUserResponse,ChangePasswordDTO,LoginInput,ResetPasswordDTO,} from '../types/auth';
import type { CreateUserInput, User } from '../types/user';
import { apiRawGet, apiRequest } from './api';

export const authService = {

  async signup(input: CreateUserInput): Promise<User> {

    const res = await apiRequest<User>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        ...input,
        role: 'attendee',
      }),
    });
    if (!res.data) {
      throw new Error('Registration succeeded without user data.');
    }
    return res.data;
  },

  async login(input: LoginInput): Promise<AuthenticatedUserResponse> {

    const identifier = encodeURIComponent(input.identifier.trim());
    const params = new URLSearchParams({ password: input.password });
    const res = await apiRequest<AuthenticatedUserResponse>(
      `/auth/login/${identifier}?${params.toString()}`,
      {
        method: 'POST',
      },
    );
    if (!res.data) {
      throw new Error('Login succeeded without user session data.');
    }
    return res.data;
  },

  async forgotPassword(email: string): Promise<void> {

    const encoded = encodeURIComponent(email.trim());
    await apiRequest<null>(`/auth/forgot-password/${encoded}`, {
      method: 'POST',
    });
  },

  async resetPassword(payload: ResetPasswordDTO): Promise<void> {

    await apiRequest<null>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    
  },

  async changePassword(payload: ChangePasswordDTO): Promise<void> {
    await apiRequest<null>('/auth/password', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async logout(): Promise<void> {
    await apiRequest<null>('/auth/logout', {
      method: 'POST',
    });
  },

  async checkHealth(): Promise<HealthResponse> {
    return apiRawGet<HealthResponse>('/health');
  },
};
