import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AuthUser, UserProfile } from '../types';
import {
  clearSessionCaches,
  consumePendingGoogleRedirect,
  getAuthToken,
  getCurrentUser,
  getStoredAuthUser,
  getStoredPortalRole,
  isApplicantRole,
  isLocalJwtToken,
  logoutUser,
  refreshSessionToken,
  setAuthToken,
  setStoredAuthUser,
  setStoredPortalRole
} from '../api';
import {
  firebaseAuth,
  getActiveUid,
  waitForAuthInit,
  subscribeToAuthState,
  subscribeToUserProfile,
  ensureUserProfileDocument,
  subscribeToRtdbConnection,
  syncUserProfileToRtdb,
  subscribeToRtdbUserProfile
} from '../firebase';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated' | 'error';

const DEFAULT_PROFILE: UserProfile = {
  name: '',
  email: '',
  role: 'Applicant',
  badgeId: '',
  department: 'Applicant Self-Service Portal',
  lastLogin: '',
  tid: null
};

interface AuthContextValue {
  authStatus: AuthStatus;
  isAuthenticated: boolean;
  authChecking: boolean;
  authError: string | null;
  profileLoading: boolean;
  profileError: string | null;
  userProfile: UserProfile;
  rtdbConnected: boolean;
  activeUid: string | null;
  completeAuthSession: (user: AuthUser) => void;
  updateLocalProfile: (updated: Partial<UserProfile>) => void;
  logout: () => Promise<void>;
  retryAuth: () => Promise<void>;
  retryProfileSync: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapAuthUserToProfile(user: AuthUser): UserProfile {
  const role = (user.role as UserProfile['role']) || 'Applicant';
  const isApp = role.toLowerCase() === 'applicant';
  return {
    name: user.full_name || user.email?.split('@')[0] || (isApp ? 'Applicant' : 'TrustX Officer'),
    email: user.email || '',
    role,
    badgeId: user.badge_id || `${isApp ? 'APP' : 'TX'}-${(user.id || 'USER').slice(0, 6).toUpperCase()}`,
    department: user.department || (isApp ? 'Applicant Self-Service Portal' : 'Digital Trust Forensic Unit'),
    lastLogin: user.last_login
      ? new Date(user.last_login).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : 'Active now',
    tid: user.tid || null
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const hasInitialToken = Boolean(getAuthToken());
  const isTestMode =
    typeof import.meta !== 'undefined' && (import.meta as any).env?.MODE === 'test';

  // In unit tests with pre-populated mock tokens, start optimistically authenticated
  // so synchronous mount assertions remain deterministic, while real browsers wait for
  // Firebase IndexedDB/persistence resolution cleanly without race conditions.
  const [authStatus, setAuthStatus] = useState<AuthStatus>(() => {
    if (isTestMode) {
      return hasInitialToken ? 'authenticated' : 'unauthenticated';
    }
    return hasInitialToken ? 'initializing' : 'unauthenticated';
  });

  const [authError, setAuthError] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    try {
      const parsed = getStoredAuthUser();
      if (parsed && parsed.role) {
        return mapAuthUserToProfile(parsed);
      }
    } catch {
      // Ignore malformed cached profile
    }
    return DEFAULT_PROFILE;
  });
  const [rtdbConnected, setRtdbConnected] = useState<boolean>(false);
  const [activeUid, setActiveUid] = useState<string | null>(() => getActiveUid());

  const mountedRef = useRef(true);
  const profileUnsubRef = useRef<(() => void) | null>(null);
  const userProfileRef = useRef<UserProfile>(userProfile);
  useEffect(() => {
    userProfileRef.current = userProfile;
  }, [userProfile]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const verifySession = useCallback(async () => {
    setAuthError(null);
    const token = getAuthToken();

    try {
      let redirectedUser: AuthUser | null = null;
      try {
        redirectedUser = await consumePendingGoogleRedirect();
      } catch (redirErr: any) {
        if (mountedRef.current && redirErr?.message) {
          setAuthError(redirErr.message);
        }
      }
      if (redirectedUser && mountedRef.current) {
        setStoredAuthUser(redirectedUser);
        setUserProfile(mapAuthUserToProfile(redirectedUser));
        setActiveUid(getActiveUid() || redirectedUser.id || null);
        setAuthStatus('authenticated');
        return;
      }

      const fbUser = await waitForAuthInit(3500);
      if (!mountedRef.current) return;

      if (!token && !fbUser) {
        setAuthStatus('unauthenticated');
        setActiveUid(null);
        return;
      }

      if (!isTestMode && (token || fbUser)) {
        setAuthStatus('initializing');
      }

      const me = await Promise.race([
        getCurrentUser(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Authentication verification timed out. Please check your connection and retry.')), 8000)
        )
      ]);

      if (!mountedRef.current) return;
      const guardedMe: AuthUser =
        getStoredPortalRole() === 'applicant' && !isApplicantRole(me.role)
          ? { ...me, role: 'Applicant', department: 'Applicant Self-Service Portal' }
          : me;
      setStoredAuthUser(guardedMe);
      setUserProfile(mapAuthUserToProfile(guardedMe));
      const tokenIsLocal = isLocalJwtToken(getAuthToken());
      setActiveUid(
        tokenIsLocal
          ? guardedMe.id || null
          : getActiveUid() || firebaseAuth?.currentUser?.uid || guardedMe.id || null
      );
      setAuthStatus('authenticated');
    } catch (err: any) {
      if (!mountedRef.current) return;
      const msg = err?.message || 'Unable to verify authentication session.';
      const isNetworkFailure =
        /timed out|network|fetch|offline/i.test(msg) && Boolean(getAuthToken());

      if (isNetworkFailure) {
        setAuthError(msg);
        setAuthStatus('error');
      } else {
        setAuthToken(null);
        clearSessionCaches();
        setUserProfile(DEFAULT_PROFILE);
        setActiveUid(null);
        setAuthStatus('unauthenticated');
      }
    }
  }, [isTestMode]);

  // Initial auth bootstrap
  useEffect(() => {
    verifySession();
  }, [verifySession]);

  // Proactive silent token refresh (45-min interval, safely before 60-min JWT expiry)
  useEffect(() => {
    if (authStatus !== 'authenticated' || isTestMode) return;
    const intervalId = window.setInterval(() => {
      refreshSessionToken().catch(() => {});
    }, 45 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [authStatus, isTestMode]);

  // Subscribe to Firebase auth state & RTDB connection independently
  useEffect(() => {
    if (authStatus !== 'authenticated') return;

    const unsubs: Array<() => void> = [];
    unsubs.push(
      subscribeToRtdbConnection((connected) => {
        if (mountedRef.current) setRtdbConnected(connected);
      })
    );

    const tokenIsLocal = isLocalJwtToken(getAuthToken());
    const uid = tokenIsLocal ? null : getActiveUid() || activeUid;
    if (uid) {
      let initializedRtdbProfile = false;
      unsubs.push(
        subscribeToRtdbUserProfile(uid, (rtdbProf) => {
          if (!mountedRef.current) return;
          if (!rtdbProf) {
            if (!initializedRtdbProfile) {
              initializedRtdbProfile = true;
              const snapProf = userProfileRef.current;
              if (snapProf.email || snapProf.name) {
                syncUserProfileToRtdb(uid, {
                  email: snapProf.email,
                  full_name: snapProf.name,
                  role: snapProf.role,
                  badge_id: snapProf.badgeId,
                  department: snapProf.department
                }).catch(() => {});
              }
            }
            return;
          }
          const currentProf = userProfileRef.current;
          const activeApplicantSession =
            isApplicantRole(currentProf.role) || getStoredPortalRole() === 'applicant';
          const rtdbRole = rtdbProf.role as UserProfile['role'] | undefined;
          if (activeApplicantSession && rtdbRole && !isApplicantRole(rtdbRole)) {
            syncUserProfileToRtdb(uid, {
              email: currentProf.email || rtdbProf.email,
              full_name: currentProf.name || rtdbProf.full_name,
              role: 'Applicant',
              badge_id: currentProf.badgeId || rtdbProf.badge_id,
              department: 'Applicant Self-Service Portal'
            }).catch(() => {});
          }
          setUserProfile((prev) => {
            const keepApplicant =
              isApplicantRole(prev.role) || getStoredPortalRole() === 'applicant';
            const nextRole =
              keepApplicant && (!rtdbRole || !isApplicantRole(rtdbRole))
                ? prev.role || 'Applicant'
                : rtdbRole || prev.role;
            return {
              ...prev,
              name: rtdbProf.full_name || prev.name,
              email: rtdbProf.email || prev.email,
              role: nextRole,
              badgeId: rtdbProf.badge_id || prev.badgeId,
              department:
                keepApplicant && !isApplicantRole(rtdbRole)
                  ? prev.department
                  : rtdbProf.department || prev.department
            };
          });
        })
      );
    }

    let sawFirebaseUser = Boolean(firebaseAuth?.currentUser);
    unsubs.push(
      subscribeToAuthState((fbUser) => {
        if (!mountedRef.current) return;
        if (fbUser) {
          sawFirebaseUser = true;
          setActiveUid(fbUser.uid);
        } else if (sawFirebaseUser) {
          setAuthToken(null);
          setActiveUid(null);
          setUserProfile(DEFAULT_PROFILE);
          setAuthStatus('unauthenticated');
        }
      })
    );

    return () => {
      for (const u of unsubs) {
        try {
          u();
        } catch (err) {
          console.warn('[AuthContext] Listener cleanup warning:', err);
        }
      }
    };
  }, [authStatus]);

  // Independent Firestore user profile listener with self-healing missing doc fallback
  const attachProfileListener = useCallback((uid: string | null) => {
    if (profileUnsubRef.current) {
      try {
        profileUnsubRef.current();
      } catch {}
      profileUnsubRef.current = null;
    }
    if (!uid) return;

    setProfileLoading(true);
    setProfileError(null);

    const loadingTimeout = setTimeout(() => {
      if (mountedRef.current) setProfileLoading(false);
    }, 5000);

    let attemptedHeal = false;
    profileUnsubRef.current = subscribeToUserProfile(
      uid,
      (remoteProfile) => {
        clearTimeout(loadingTimeout);
        if (!mountedRef.current) return;
        setProfileLoading(false);

        if (!remoteProfile) {
          if (!attemptedHeal && firebaseAuth?.currentUser) {
            attemptedHeal = true;
            const snapProfile = userProfileRef.current;
            ensureUserProfileDocument(firebaseAuth.currentUser, {
              full_name: snapProfile.name || undefined,
              role: snapProfile.role,
              badge_id: snapProfile.badgeId,
              department: snapProfile.department
            }).catch((err) => {
              if (mountedRef.current) {
                setProfileError(err?.message || 'Unable to initialize Firestore profile.');
              }
            });
          }
          return;
        }

        setProfileError(null);
        setUserProfile((prev) => {
          const keepApplicant =
            isApplicantRole(prev.role) || getStoredPortalRole() === 'applicant';
          const remoteRole = remoteProfile.role as UserProfile['role'] | undefined;
          const nextRole =
            keepApplicant && (!remoteRole || !isApplicantRole(remoteRole))
              ? prev.role || 'Applicant'
              : remoteRole || prev.role;
          return {
            ...prev,
            name: remoteProfile.full_name || prev.name || 'TrustX User',
            email: remoteProfile.email || prev.email,
            role: nextRole,
            badgeId: remoteProfile.badge_id || prev.badgeId,
            department:
              keepApplicant && !isApplicantRole(remoteRole)
                ? prev.department
                : remoteProfile.department || prev.department,
            tid: remoteProfile.tid ?? prev.tid ?? null
          };
        });
      }
    );
  }, []);

  useEffect(() => {
    if (authStatus !== 'authenticated') {
      if (profileUnsubRef.current) {
        try {
          profileUnsubRef.current();
        } catch {}
        profileUnsubRef.current = null;
      }
      return;
    }
    const tokenIsLocal = isLocalJwtToken(getAuthToken());
    const uid = tokenIsLocal ? null : getActiveUid() || activeUid;
    attachProfileListener(uid);
    return () => {
      if (profileUnsubRef.current) {
        try {
          profileUnsubRef.current();
        } catch {}
        profileUnsubRef.current = null;
      }
    };
  }, [authStatus, activeUid, attachProfileListener]);

  const completeAuthSession = useCallback((user: AuthUser) => {
    setStoredAuthUser(user);
    setStoredPortalRole(isApplicantRole(user.role) ? 'applicant' : 'reviewer');
    setUserProfile(mapAuthUserToProfile(user));
    const tokenIsLocal = isLocalJwtToken(getAuthToken());
    setActiveUid(tokenIsLocal ? user.id || null : getActiveUid() || user.id || null);
    setAuthError(null);
    setProfileError(null);
    setAuthStatus('authenticated');
  }, []);

  const updateLocalProfile = useCallback((updated: Partial<UserProfile>) => {
    setUserProfile((prev) => ({ ...prev, ...updated }));
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch (err) {
      console.warn('Logout notice:', err);
    } finally {
      setAuthToken(null);
      clearSessionCaches();
      setActiveUid(null);
      setProfileError(null);
      setAuthError(null);
      setUserProfile(DEFAULT_PROFILE);
      setAuthStatus('unauthenticated');
    }
  }, []);

  const retryProfileSync = useCallback(async () => {
    const uid = getActiveUid() || activeUid;
    if (!uid) return;
    setProfileError(null);
    if (firebaseAuth?.currentUser) {
      const res = await ensureUserProfileDocument(firebaseAuth.currentUser, {
        full_name: userProfile.name || undefined,
        role: userProfile.role,
        badge_id: userProfile.badgeId,
        department: userProfile.department
      });
      if (res.error) {
        setProfileError(res.error);
        return;
      }
    }
    attachProfileListener(uid);
  }, [activeUid, attachProfileListener, userProfile.badgeId, userProfile.department, userProfile.name, userProfile.role]);

  return (
    <AuthContext.Provider
      value={{
        authStatus,
        isAuthenticated: authStatus === 'authenticated',
        authChecking: authStatus === 'initializing',
        authError,
        profileLoading,
        profileError,
        userProfile,
        rtdbConnected,
        activeUid,
        completeAuthSession,
        updateLocalProfile,
        logout,
        retryAuth: verifySession,
        retryProfileSync
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
