import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { getFirebaseAuth, firebaseConfigured } from "@/lib/firebase";
import { ensureProfile, getProfile, logout as authLogout, reloadCurrentUser } from "@/services/auth.service";
import { resolveAdminStatus } from "@/services/admin-claim.service";
import { subscribeToUserProfile } from "@/services/users.service";
import { mapFirebaseError } from "@/services/functions.service";
import type { AppUser } from "@/types";

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: AppUser | null;
  loading: boolean;
  isAdmin: boolean;
  isAdminLoading: boolean;
  isEmailVerified: boolean;
  error: string | null;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshEmailVerification: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminStatus, setAdminStatus] = useState<{ uid: string; isAdmin: boolean } | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ensuredRef = useRef<string | null>(null);

  useEffect(() => {
    if (!firebaseConfigured) {
      setLoading(false);
      setError("Firebase is not configured. Add your project credentials to .env.");
      return;
    }
    let generation = 0;
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(getFirebaseAuth(), (user) => {
      const currentGeneration = ++generation;
      unsubscribeProfile?.();
      unsubscribeProfile = null;
      setFirebaseUser(user);
      setError(null);
      setAdminStatus(null);
      setIsEmailVerified(user?.emailVerified ?? false);

      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setProfile(null);

      const startProfileSubscription = () => {
        if (currentGeneration !== generation) return;
        unsubscribeProfile = subscribeToUserProfile(
          user.uid,
          (nextProfile) => {
            if (currentGeneration !== generation) return;
            setProfile(nextProfile);
            setLoading(false);
            if (nextProfile && !nextProfile.isActive) {
              setError("This account has been deactivated. Please contact the library administrator.");
              void authLogout();
            }
          },
          (profileError) => {
            if (currentGeneration !== generation) return;
            setError(mapFirebaseError(profileError));
            setLoading(false);
          },
        );
      };

      void (async () => {
        try {
          let existing = await getProfile(user.uid);
          if (!existing) {
            if (ensuredRef.current !== user.uid) {
              ensuredRef.current = user.uid;
              try {
                await ensureProfile(user.displayName ?? "Student", "");
              } catch (err) {
                // A profile may have been created concurrently by the registration flow.
                existing = await getProfile(user.uid);
                if (!existing) throw err;
              }
            }
            existing = existing ?? (await getProfile(user.uid));
          }
          if (currentGeneration !== generation) return;
          if (!existing) {
            setError("Your user profile could not be created. Please contact the library administrator.");
            setLoading(false);
            return;
          }
          setProfile(existing);
          setIsEmailVerified(user.emailVerified);
          setLoading(false);
          startProfileSubscription();
        } catch (err) {
          if (currentGeneration !== generation) return;
          setError(mapFirebaseError(err));
          setLoading(false);
        }
      })();
    });

    return () => {
      generation += 1;
      unsubscribeAuth();
      unsubscribeProfile?.();
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!firebaseUser || !profile) {
      setAdminStatus(null);
      return;
    }
    // Reset before the asynchronous claim lookup so ProtectedRoute can show a
    // loading state instead of briefly treating an administrator as forbidden.
    setAdminStatus(null);
    void resolveAdminStatus(profile)
      .then((value) => {
        if (active) setAdminStatus({ uid: firebaseUser.uid, isAdmin: value });
      })
      .catch(() => {
        if (active) setAdminStatus({ uid: firebaseUser.uid, isAdmin: false });
      });
    return () => {
      active = false;
    };
  }, [firebaseUser, profile]);

  const adminEligible = Boolean(firebaseUser && profile?.role === "admin" && profile.isActive);
  const adminClaimResolved = Boolean(adminStatus && firebaseUser && adminStatus.uid === firebaseUser.uid);
  const isAdmin = Boolean(adminEligible && adminClaimResolved && adminStatus?.isAdmin);
  const isAdminLoading = Boolean(adminEligible && !adminClaimResolved);

  const logout = useCallback(async () => {
    await authLogout();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    const next = await getProfile(firebaseUser.uid);
    if (next) setProfile(next);
  }, [firebaseUser]);

  const refreshEmailVerification = useCallback(async () => {
    const user = await reloadCurrentUser();
    if (user) setIsEmailVerified(user.emailVerified);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      profile,
      loading,
      isAdmin,
      isAdminLoading,
      isEmailVerified,
      error,
      logout,
      refreshProfile,
      refreshEmailVerification,
    }),
    [
      firebaseUser,
      profile,
      loading,
      isAdmin,
      isAdminLoading,
      isEmailVerified,
      error,
      logout,
      refreshProfile,
      refreshEmailVerification,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
