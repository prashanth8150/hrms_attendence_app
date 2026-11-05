import { createContext, useContext, useEffect, useState, useCallback } from "react";
import client, { tokenStorage, setUnauthorizedHandler } from "../api/client";
import { registerForPushNotifications, unregisterPushToken } from "../utils/notifications";

const AuthContext = createContext(null);

// Every role except Contract Employee clocks in/out (matches ROLES_WITH_CLOCK_IN_OUT on the backend).
const NO_CLOCK_IN_OUT = "contract_employee";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [roleLabel, setRoleLabel] = useState("");
  const [booting, setBooting] = useState(true);
  const [error, setError] = useState("");
  const [pushToken, setPushToken] = useState(null);

  const loadMe = useCallback(async () => {
    const { data } = await client.get("/auth/me");
    setUser(data.user);
    setRoleLabel(data.role_label);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await unregisterPushToken(pushToken);
    await tokenStorage.clear();
    await tokenStorage.clearRefresh();
    setUser(null);
    setRoleLabel("");
    setPushToken(null);
  }, [pushToken]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setError("Your session expired — please sign in again.");
      logout();
    });
  }, [logout]);

  useEffect(() => {
    (async () => {
      const token = await tokenStorage.get();
      if (token) {
        try {
          await loadMe();
          registerForPushNotifications().then(setPushToken);
        } catch {
          await tokenStorage.clear();
          await tokenStorage.clearRefresh();
        }
      }
      setBooting(false);
    })();
  }, [loadMe]);

  const login = async (email, password) => {
    setError("");
    try {
      const { data } = await client.post("/auth/login", { email, password });
      await tokenStorage.set(data.access_token);
      await tokenStorage.setRefresh(data.refresh_token);
      setUser(data.user);
      setRoleLabel(data.role_label);
      registerForPushNotifications().then(setPushToken);
      return true;
    } catch (err) {
      const status = err?.response?.status;
      const backendMessage = err?.response?.data?.message;

      if (status === 401) {
        setError("Invalid email or password.");
      } else if (!err?.response || err?.code === "ERR_NETWORK" || err?.message === "Network Error") {
        setError("Could not sign in. Check your connection and try again.");
      } else {
        setError(backendMessage || "Could not sign in. Please try again.");
      }

      return false;
    }
  };

  const canClockInOut = user ? user.role !== NO_CLOCK_IN_OUT : false;
  const isApprover = user ? ["manager", "hr_operations", "super_admin"].includes(user.role) : false;
  const isCalendarManager = isApprover;

  return (
    <AuthContext.Provider value={{ user, roleLabel, booting, error, login, logout, canClockInOut, isApprover, isCalendarManager, refresh: loadMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
