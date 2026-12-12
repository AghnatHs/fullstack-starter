import type { AuthenticatedUser, LoginInput, PermissionKey } from '@starter/shared/auth';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { login, logout, refreshSession, subscribeToSession } from './api';

type AuthStatus = 'anonymous' | 'authenticated' | 'checking';

type AuthContextValue = {
  readonly login: (input: LoginInput) => Promise<void>;
  readonly logout: () => Promise<void>;
  readonly status: AuthStatus;
  readonly user: AuthenticatedUser | null;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { readonly children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('checking');
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubscribe = subscribeToSession((session) => {
      if (session) {
        setUser(session.user);
        setStatus('authenticated');
      } else {
        setUser(null);
        setStatus('anonymous');
      }
    });
    void refreshSession();
    return unsubscribe;
  }, []);

  const signIn = useCallback(
    async (input: LoginInput) => {
      const session = await login(input);
      queryClient.clear();
      setUser(session.user);
      setStatus('authenticated');
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    await logout();
    queryClient.clear();
    setUser(null);
    setStatus('anonymous');
  }, [queryClient]);

  const value = useMemo(
    () => ({ login: signIn, logout: signOut, status, user }),
    [signIn, signOut, status, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
}

export function usePermission(permission: PermissionKey): boolean {
  const { user } = useAuth();
  return user?.permissions.includes(permission) ?? false;
}
