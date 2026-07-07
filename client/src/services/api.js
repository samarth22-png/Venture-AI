import axios from "axios";

const getBaseURL = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (!envUrl) return "/api";
  return envUrl.endsWith("/api") ? envUrl : `${envUrl}/api`;
};

const api = axios.create({
  baseURL: getBaseURL(),
  withCredentials: true,
  timeout: 120000, // 120 second timeout — accommodates real Gemini AI analysis (20-40s)
  headers: {
    "Content-Type": "application/json",
  },
});

// Response interceptor: auto-redirect on 401 (session expired)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Check if it's the initial auth status check - we shouldn't force redirect
      const isCheckMe = error.config?.url?.endsWith("/auth/me");

      // Only redirect if not already on an auth page and not doing initial auth check
      const isAuthPage =
        window.location.pathname === "/login" ||
        window.location.pathname === "/signup";
      if (!isAuthPage && !isCheckMe) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;
