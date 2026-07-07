import { useState, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import api from "../services/api";

const SettingsPage = () => {
  const { user, updateUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  // Profile Form States
  const [profileName, setProfileName] = useState(user?.name || "");
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Password Form States
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");

    const trimmedName = profileName.trim();
    if (!trimmedName) {
      setProfileError("Name cannot be empty.");
      return;
    }
    if (trimmedName.length < 2 || trimmedName.length > 50) {
      setProfileError("Name must be between 2 and 50 characters.");
      return;
    }

    try {
      setSavingProfile(true);
      const { data } = await api.patch("/auth/profile", { name: trimmedName });
      if (data.success && data.data?.user) {
        updateUser(data.data.user);
        setProfileSuccess("Profile updated successfully.");
      } else {
        setProfileError(data.message || "Failed to update profile.");
      }
    } catch (err) {
      console.error("Profile update error:", err);
      setProfileError(err.response?.data?.message || "An error occurred while updating profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword) {
      setPasswordError("Current password is required.");
      return;
    }
    if (!newPassword) {
      setPasswordError("New password is required.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    try {
      setSavingPassword(true);
      const { data } = await api.patch("/auth/password", { currentPassword, newPassword });
      if (data.success) {
        setPasswordSuccess("Password updated successfully.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setPasswordError(data.message || "Failed to update password.");
      }
    } catch (err) {
      console.error("Password update error:", err);
      setPasswordError(err.response?.data?.message || "An error occurred while updating password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "N/A";

  const isGoogleUser = user?.authProvider === "google";

  return (
    <div className="max-w-4xl mx-auto space-y-6 md:space-y-8 animate-fade-in">
      
      {/* Title Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-100 tracking-tight">
          Settings
        </h1>
        <p className="text-sm text-surface-400 mt-1.5">
          Manage your account preferences, visual settings, and security credentials.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        
        {/* PROFILE SETTINGS CARD */}
        <div className="glass rounded-2xl p-6 border border-surface-700/40 shadow-xl space-y-5 animate-scale-in">
          <div>
            <h2 className="text-lg font-bold text-surface-100">Profile Settings</h2>
            <p className="text-xs text-surface-400 mt-0.5">Update your display information.</p>
          </div>

          {profileError && (
            <div className="p-3.5 rounded-xl bg-accent-rose/10 border border-accent-rose/25 text-xs text-accent-rose flex items-start gap-2.5 animate-scale-in">
              <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{profileError}</span>
            </div>
          )}

          {profileSuccess && (
            <div className="p-3.5 rounded-xl bg-accent-emerald/10 border border-accent-emerald/25 text-xs text-accent-emerald flex items-start gap-2.5 animate-scale-in">
              <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{profileSuccess}</span>
            </div>
          )}

          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="name" className="block text-xs font-semibold text-surface-300">
                Display Name
              </label>
              <input
                id="name"
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                required
                placeholder="Your Name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-800/60 border border-surface-700/60 text-surface-100 placeholder-surface-500 text-sm focus:outline-none focus:border-primary-500/50 focus:ring-1 focus:ring-primary-500/30 transition-all"
              />
            </div>

            <div className="space-y-1.5 opacity-80">
              <label htmlFor="email" className="block text-xs font-semibold text-surface-400">
                Email Address (Read-only)
              </label>
              <input
                id="email"
                type="email"
                value={user?.email || ""}
                readOnly
                disabled
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-900 border border-surface-800 text-surface-400 text-sm cursor-not-allowed select-none focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full h-10 rounded-xl gradient-primary text-surface-950 text-xs font-semibold shadow-md shadow-primary-500/10 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {savingProfile ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-surface-950/30 border-t-surface-950 rounded-full animate-spin" />
                  Saving Changes...
                </>
              ) : (
                "Save Profile"
              )}
            </button>
          </form>
        </div>

        {/* APPEARANCE SETTINGS CARD */}
        <div className="glass rounded-2xl p-6 border border-surface-700/40 shadow-xl space-y-5 animate-scale-in">
          <div>
            <h2 className="text-lg font-bold text-surface-100">Appearance Settings</h2>
            <p className="text-xs text-surface-400 mt-0.5">Customize how VentureAI looks on your device.</p>
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl bg-surface-800/40 border border-surface-700/40">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-surface-200">Interface Theme</p>
              <p className="text-[10px] text-surface-400">Currently: {theme === "dark" ? "Dark Mode" : "Light Mode"}</p>
            </div>
            <button
              onClick={toggleTheme}
              className="px-3.5 py-2 text-xs font-semibold text-surface-200 bg-surface-800 hover:bg-surface-700/60 rounded-xl transition-all border border-surface-700/50 cursor-pointer"
            >
              {theme === "dark" ? "Switch to Light" : "Switch to Dark"}
            </button>
          </div>
        </div>

        {/* SECURITY & PASSWORD CARD */}
        <div className="glass rounded-2xl p-6 border border-surface-700/40 shadow-xl space-y-5 animate-scale-in">
          <div>
            <h2 className="text-lg font-bold text-surface-100">Security Credentials</h2>
            <p className="text-xs text-surface-400 mt-0.5">Maintain your authentication password.</p>
          </div>

          {isGoogleUser ? (
            <div className="p-4 rounded-xl bg-surface-800/40 border border-surface-700/40 text-center space-y-2">
              <svg className="w-8 h-8 text-primary-400 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <p className="text-xs font-semibold text-surface-200">Google Connected Account</p>
              <p className="text-[11px] text-surface-400 leading-relaxed">
                Your account is authenticated via Google. Password updates are managed directly through Google Account security settings.
              </p>
            </div>
          ) : (
            <>
              {passwordError && (
                <div className="p-3.5 rounded-xl bg-accent-rose/10 border border-accent-rose/25 text-xs text-accent-rose flex items-start gap-2.5 animate-scale-in">
                  <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span>{passwordError}</span>
                </div>
              )}

              {passwordSuccess && (
                <div className="p-3.5 rounded-xl bg-accent-emerald/10 border border-accent-emerald/25 text-xs text-accent-emerald flex items-start gap-2.5 animate-scale-in">
                  <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                {/* Current Password */}
                <div className="space-y-1.5">
                  <label htmlFor="currentPass" className="block text-xs font-semibold text-surface-300">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      id="currentPass"
                      type={showCurrentPass ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-surface-800/60 border border-surface-700/60 text-surface-100 placeholder-surface-500 text-sm focus:outline-none focus:border-primary-500/50 focus:ring-1 focus:ring-primary-500/30 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPass(!showCurrentPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-500 hover:text-surface-300 transition-colors"
                    >
                      {showCurrentPass ? (
                        <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L6.11 6.11m3.768 3.768l4.242 4.242m0 0L17.89 17.89M9.88 9.88l8.01 8.01M3 3l18 18" />
                        </svg>
                      ) : (
                        <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {/* New Password */}
                <div className="space-y-1.5">
                  <label htmlFor="newPass" className="block text-xs font-semibold text-surface-300">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="newPass"
                      type={showNewPass ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      placeholder="At least 6 characters"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-surface-800/60 border border-surface-700/60 text-surface-100 placeholder-surface-500 text-sm focus:outline-none focus:border-primary-500/50 focus:ring-1 focus:ring-primary-500/30 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(!showNewPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-500 hover:text-surface-300 transition-colors"
                    >
                      {showNewPass ? (
                        <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L6.11 6.11m3.768 3.768l4.242 4.242m0 0L17.89 17.89M9.88 9.88l8.01 8.01M3 3l18 18" />
                        </svg>
                      ) : (
                        <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div className="space-y-1.5">
                  <label htmlFor="confirmPass" className="block text-xs font-semibold text-surface-300">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      id="confirmPass"
                      type={showConfirmPass ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      placeholder="Repeat new password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-surface-800/60 border border-surface-700/60 text-surface-100 placeholder-surface-500 text-sm focus:outline-none focus:border-primary-500/50 focus:ring-1 focus:ring-primary-500/30 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPass(!showConfirmPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-500 hover:text-surface-300 transition-colors"
                    >
                      {showConfirmPass ? (
                        <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L6.11 6.11m3.768 3.768l4.242 4.242m0 0L17.89 17.89M9.88 9.88l8.01 8.01M3 3l18 18" />
                        </svg>
                      ) : (
                        <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="w-full h-10 rounded-xl gradient-primary text-surface-950 text-xs font-semibold shadow-md shadow-primary-500/10 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {savingPassword ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-surface-950/30 border-t-surface-950 rounded-full animate-spin" />
                      Updating Password...
                    </>
                  ) : (
                    "Update Password"
                  )}
                </button>
              </form>
            </>
          )}
        </div>

        {/* ACCOUNT METADATA & SESSION CARD */}
        <div className="glass rounded-2xl p-6 border border-surface-700/40 shadow-xl space-y-5 animate-scale-in">
          <div>
            <h2 className="text-lg font-bold text-surface-100">Account Details</h2>
            <p className="text-xs text-surface-400 mt-0.5">General account parameters and sessions.</p>
          </div>

          <div className="space-y-3.5">
            <div className="flex justify-between items-center py-2.5 border-b border-surface-800/80">
              <span className="text-xs text-surface-400">Authentication Method</span>
              <span className="text-xs font-bold text-surface-200 capitalize">{user?.authProvider || "Local Credentials"}</span>
            </div>
            <div className="flex justify-between items-center py-2.5 border-b border-surface-800/80">
              <span className="text-xs text-surface-400">Member Since</span>
              <span className="text-xs font-bold text-surface-200">{memberSince}</span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-xs text-surface-400">Account Status</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-emerald">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-emerald animate-pulse" />
                Active Verified
              </span>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full h-10 rounded-xl bg-accent-rose/10 hover:bg-accent-rose/20 text-accent-rose border border-accent-rose/25 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign Out Session
          </button>
        </div>

      </div>

    </div>
  );
};

export default SettingsPage;
