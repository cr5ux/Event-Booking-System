import { createContext } from 'react';
import type { AuthenticatedUserResponse, LoginInput } from '../types/auth';

export interface AuthContextValue {
  user: AuthenticatedUserResponse | null;
  isAuthenticated: boolean;
  login: (input: LoginInput) => Promise<AuthenticatedUserResponse>;
  logout: () => Promise<void>;
  clearSession: () => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
