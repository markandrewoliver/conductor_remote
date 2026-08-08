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
import { ConductorClient } from "../api/conductor";
import type { Me, ScheduledMessage, UserProfile } from "../types";
import {
  clearProfile,
  loadProfile,
  loadSchedules,
  saveProfile,
  saveSchedules,
} from "../lib/storage";

interface AppContextValue {
  profile: UserProfile | null;
  me: Me | null;
  client: ConductorClient | null;
  schedules: ScheduledMessage[];
  signIn: (profile: UserProfile, me: Me) => void;
  signOut: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  addSchedule: (s: ScheduledMessage) => void;
  updateSchedule: (id: string, patch: Partial<ScheduledMessage>) => void;
  removeSchedule: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(() =>
    loadProfile(),
  );
  const [me, setMe] = useState<Me | null>(null);
  const [schedules, setSchedules] = useState<ScheduledMessage[]>(() =>
    loadSchedules(),
  );

  // Rebuild the API client whenever the relevant profile fields change.
  const client = useMemo(() => {
    if (!profile) return null;
    return new ConductorClient({
      apiKey: profile.apiKey,
      proxyPrefix: profile.proxyPrefix,
    });
  }, [profile]);

  // Persist schedules whenever they change.
  useEffect(() => {
    saveSchedules(schedules);
  }, [schedules]);

  const signIn = useCallback((p: UserProfile, m: Me) => {
    saveProfile(p);
    setProfile(p);
    setMe(m);
  }, []);

  const signOut = useCallback(() => {
    clearProfile();
    setProfile(null);
    setMe(null);
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      saveProfile(next);
      return next;
    });
  }, []);

  const addSchedule = useCallback((s: ScheduledMessage) => {
    setSchedules((prev) => [...prev, s]);
  }, []);

  const updateSchedule = useCallback(
    (id: string, patch: Partial<ScheduledMessage>) => {
      setSchedules((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      );
    },
    [],
  );

  const removeSchedule = useCallback((id: string) => {
    setSchedules((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const value: AppContextValue = {
    profile,
    me,
    client,
    schedules,
    signIn,
    signOut,
    updateProfile,
    addSchedule,
    updateSchedule,
    removeSchedule,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within an AppProvider");
  return ctx;
}

// Convenience: a hook that returns a stable ref to the current client so async
// loops (polling, scheduler) always call the latest instance.
export function useClientRef() {
  const { client } = useApp();
  const ref = useRef(client);
  useEffect(() => {
    ref.current = client;
  }, [client]);
  return ref;
}
