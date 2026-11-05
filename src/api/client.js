import axios from "axios";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { API_BASE_URL } from "../config/env";

const TOKEN_KEY = "anametaiot_token";
const REFRESH_KEY = "anametaiot_refresh_token";

const client = axios.create({ baseURL: API_BASE_URL, timeout: 15000 });

const tokenBackend = Platform.OS === "web"
  ? {
      getItemAsync: async (key) => globalThis.localStorage.getItem(key),
      setItemAsync: async (key, value) => globalThis.localStorage.setItem(key, value),
      deleteItemAsync: async (key) => globalThis.localStorage.removeItem(key),
    }
  : SecureStore;

export const tokenStorage = {
  get: () => tokenBackend.getItemAsync(TOKEN_KEY),
  set: (token) => tokenBackend.setItemAsync(TOKEN_KEY, token),
  clear: () => tokenBackend.deleteItemAsync(TOKEN_KEY),
  getRefresh: () => tokenBackend.getItemAsync(REFRESH_KEY),
  setRefresh: (token) => tokenBackend.setItemAsync(REFRESH_KEY, token),
  clearRefresh: () => tokenBackend.deleteItemAsync(REFRESH_KEY),
};

client.interceptors.request.use(async (config) => {
  const token = await tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// AuthProvider registers this so an unrecoverable auth failure logs the user
// out cleanly, without a circular import between the client and the context.
let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

// A 12-hour access token expiring mid-session is expected and routine — the
// refresh token (30 days) is exactly what "stay signed in" means, so a single
// 401 silently retries once via /auth/refresh before giving up.
let refreshing = null;

client.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    const isAuthRequest = original?.url === "/auth/refresh" || original?.url === "/auth/login";

    if (err?.response?.status !== 401 || original?._retried || isAuthRequest) {
      return Promise.reject(err);
    }

    original._retried = true;
    try {
      if (!refreshing) refreshing = doRefresh();
      const newToken = await refreshing;
      original.headers.Authorization = `Bearer ${newToken}`;
      return client(original);
    } catch (refreshErr) {
      if (onUnauthorized) onUnauthorized();
      return Promise.reject(err);
    } finally {
      refreshing = null;
    }
  }
);

async function doRefresh() {
  const refreshToken = await tokenStorage.getRefresh();
  if (!refreshToken) throw new Error("No refresh token stored.");
  const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, {}, { headers: { Authorization: `Bearer ${refreshToken}` } });
  await tokenStorage.set(data.access_token);
  return data.access_token;
}

export default client;
