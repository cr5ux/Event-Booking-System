import type { Role } from './user';

export interface Credentials {
  user_id: string;
  last_login_at?: string;
  failed_attempts: number;
  locked_until?: string;
  reset_token_expires_at?: string;
  created_at: string;
  updated_at: string;
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface ChangePasswordDTO {
  oldPassword: string;
  newPassword: string;
}

export interface ResetPasswordDTO {
  token: string;
  newPassword: string;
}

export interface AuthenticatedUserResponse {
  userID: string;
  userName: string;
  email: string;
  role: Role;
  organizerID: string;
}

export interface AuthenticationResponseDTO extends AuthenticatedUserResponse {
  access_token: string;
  refresh_token: string;
  access_expires_at: string;
  refresh_expires_at: string;
}
