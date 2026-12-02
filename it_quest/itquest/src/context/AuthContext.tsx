import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import api from "../services/api";

export interface User {
  id: string;
  name: string;
  email: string;
  role?: string;
  avatar?: string;
  avatarInitials?: string;
  specialization?: string;
  total_xp?: number;
  xp?: number;
  level?: number;
  [key: string]: any;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (
    email: string,
    password: string,
  ) => Promise<{ success: boolean; user?: User; message?: string }>;
  loginWithGoogle: (
    credential: string,
  ) => Promise<{ success: boolean; user?: User; message?: string }>;
  register: (data: any) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  updateUser: (updatedData: Partial<User>) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      // If access token expired, api interceptor will use the HTTP-only refresh cookie.
      if (!localStorage.getItem("token")) {
        const refreshed = await api.post("/auth/refresh");
        if (refreshed.data?.accessToken)
          localStorage.setItem("token", refreshed.data.accessToken);
      }
      const res = await api.get("/auth/me");
      setUser(res.data?.user || res.data?.data || null);
    } catch {
      localStorage.removeItem("token");
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();

    const handleExpired = () => {
      localStorage.removeItem("token");
      setUser(null);
    };
    window.addEventListener("auth:session-expired", handleExpired);
    return () =>
      window.removeEventListener("auth:session-expired", handleExpired);
  }, [refreshUser]);

  const updateUser = useCallback((updatedData: Partial<User>) => {
    setUser((previous) => (previous ? { ...previous, ...updatedData } : null));
  }, []);

  useEffect(() => {
    const handleUserStatsUpdate = (event: Event) => {
      const xpGained = Number((event as CustomEvent).detail?.xpGained || 0);
      setUser((previous) => {
        if (!previous) return null;
        const updatedXp =
          Number(previous.total_xp || previous.xp || 0) + xpGained;
        return { ...previous, total_xp: updatedXp, xp: updatedXp };
      });
    };
    window.addEventListener("user:stats-updated", handleUserStatsUpdate);
    return () =>
      window.removeEventListener("user:stats-updated", handleUserStatsUpdate);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await api.post("/auth/login", { email, password });
      const accessToken = res.data?.accessToken;
      const userData = res.data?.user;
      if (!accessToken || !userData) {
        return {
          success: false,
          message: res.data?.message || "Invalid login response.",
        };
      }
      localStorage.setItem("token", accessToken);
      setUser(userData);
      return { success: true, user: userData };
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || "Failed to login.",
      };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loginWithGoogle = useCallback(async (credential: string) => {
    setIsLoading(true);
    try {
      const res = await api.post("/auth/google", { credential });
      const accessToken = res.data?.accessToken;
      const userData = res.data?.user;

      if (!res.data?.success || !accessToken || !userData) {
        return {
          success: false,
          message: res.data?.message || "PTC Google sign-in failed.",
        };
      }

      localStorage.setItem("token", accessToken);
      setUser(userData);
      return { success: true, user: userData };
    } catch (error: any) {
      return {
        success: false,
        message:
          error.response?.data?.message ||
          "Only @paterostechnologicalcollege.edu.ph accounts are allowed.",
      };
    } finally {
      setIsLoading(false);
    }
  }, []);
  const register = useCallback(async (data: any) => {
    setIsLoading(true);

    try {
      const res = await api.post("/auth/register", data);

      // Kapag WALANG success field o false ang success
      if (!res.data || res.data.success === false) {
        return {
          success: false,
          message: res.data?.message || "Registration failed.",
        };
      }

      // Kapag SUCCESSFUL: HUWAG i-login agad (para mag-OTP verify muna)
      localStorage.removeItem("token");
      setUser(null);

      return {
        success: true,
        message: res.data?.message || "Registration successful!",
      };
    } catch (error: any) {
      console.error("Register Error:", error);
      return {
        success: false,
        message: error.response?.data?.message || "Failed to register.",
      };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      localStorage.removeItem("token");
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        loginWithGoogle,
        register,
        logout,
        updateUser,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
