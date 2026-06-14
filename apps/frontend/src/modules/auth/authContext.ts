// Отвечает за React context и hook доступа к auth state.

import { createContext, useContext } from 'react';
import type {
  AuthSuccessResponse,
  CurrentUser,
  LoginPayload,
  LoginResponse,
  RegisterPayload,
  VerificationSentResponse,
} from './types';

export type AuthContextValue = {
  accessToken: string | null;
  currentUser: CurrentUser | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  setSession: (response: AuthSuccessResponse) => void;
  login: (payload: LoginPayload) => Promise<LoginResponse>;
  register: (payload: RegisterPayload) => Promise<VerificationSentResponse>;
  loadMe: () => Promise<CurrentUser>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
};
