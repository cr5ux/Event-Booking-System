import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { AuthContext } from '../hooks/authContext';
import { authService } from '../services/auth';
import type { AuthenticatedUserResponse, LoginInput } from '../types/auth';

const SESSION_STORAGE_KEY = 'ebs_authenticated_user';

function readStoredUser(): AuthenticatedUserResponse | null {

  try {

    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;

    return JSON.parse(raw) as AuthenticatedUserResponse;

  } catch {

    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {

  const [user, setUser] = useState<AuthenticatedUserResponse | null>(readStoredUser);

  const clearSession = useCallback( () => {

    setUser(null);
    try {

      localStorage.removeItem(SESSION_STORAGE_KEY);

    } catch {
      // Ignore storage failures in restricted contexts
    }

  }, []);

  const login = useCallback( async (input: LoginInput) => {
    
    const authenticated = await authService.login(input);
    
    setUser(authenticated);
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(authenticated));
    } catch {
      // Ignore storage failures in restricted contexts
    }
    return authenticated;
  }, []);


  const logout = useCallback(async () => {

    try {
      await authService.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        login,
        logout,
        clearSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
