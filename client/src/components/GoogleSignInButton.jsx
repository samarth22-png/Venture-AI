import { GoogleLogin } from "@react-oauth/google";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { GOOGLE_CLIENT_ID } from "../config/google";

const GoogleSignInButton = ({ label = "Continue with Google" }) => {
  const { googleLogin } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const [showMockModal, setShowMockModal] = useState(false);
  const [mockName, setMockName] = useState("Venture Developer");
  const [mockEmail, setMockEmail] = useState("developer@ventureai.com");

  const isMockMode = !GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID === "YOUR_GOOGLE_CLIENT_ID_HERE";

  const handleGoogleSuccess = async (credentialResponse) => {
    setError("");
    try {
      await googleLogin(credentialResponse.credential);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || "Google sign-in failed. Please try again."
      );
    }
  };

  const handleGoogleError = () => {
    setError("Google sign-in was cancelled or failed");
  };

  const handleMockSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const mockPayload = {
        name: mockName,
        email: mockEmail,
        picture: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(mockName)}`,
        mock: true,
      };
      // Base64 encode details to simulate a JWT credential
      const mockCredential = btoa(JSON.stringify(mockPayload));
      await googleLogin(mockCredential);
      setShowMockModal(false);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Mock sign-in failed.");
    }
  };

  if (isMockMode) {
    return (
      <div className="w-full space-y-2">
        {error && (
          <div className="px-3 py-2 rounded-lg bg-accent-rose/10 border border-accent-rose/20 text-accent-rose text-xs text-center animate-scale-in">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowMockModal(true)}
          className="w-full py-2.5 rounded-xl border border-surface-700/60 bg-surface-900/60 hover:bg-surface-800/80 text-surface-200 text-sm font-medium transition-all duration-200 flex items-center justify-center gap-2.5 shadow-md shadow-black/10 cursor-pointer"
        >
          {/* Custom Google Icon SVG */}
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#EA4335"
              d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.113-5.136 4.113-3.21 0-5.812-2.602-5.812-5.812s2.602-5.812 5.812-5.812c1.397 0 2.673.491 3.674 1.309l3.078-3.078C18.855 3.327 15.795 2 12.24 2 6.588 2 2 6.588 2 12.24s4.588 10.24 10.24 10.24c5.795 0 10.24-4.113 10.24-10.24 0-.668-.083-1.32-.239-1.955H12.24z"
            />
          </svg>
          {label}
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-surface-800 border border-surface-700/50 text-surface-400 select-none">
            Mock Mode
          </span>
        </button>

        {showMockModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs animate-fade-in">
            <div className="glass rounded-2xl p-6 w-full max-w-sm border border-surface-700/80 shadow-2xl relative animate-scale-in">
              <button
                type="button"
                onClick={() => setShowMockModal(false)}
                className="absolute top-4 right-4 text-surface-400 hover:text-surface-200 transition-colors cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              <div className="mb-5">
                <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                  <svg className="w-4.5 h-4.5 text-accent-amber" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  Local Developer Mock Login
                </h3>
                <p className="text-xs text-surface-400 mt-1">
                  Using local dev fallback. Enter email & name to simulate a successful Google account verification.
                </p>
              </div>

              <form onSubmit={handleMockSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-surface-300 mb-1">Name</label>
                  <input
                    type="text"
                    required
                    value={mockName}
                    onChange={(e) => setMockName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-800/60 border border-surface-700/60 text-surface-100 placeholder-surface-500 text-xs focus:outline-none focus:border-primary-500/50 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-surface-300 mb-1">Email address</label>
                  <input
                    type="email"
                    required
                    value={mockEmail}
                    onChange={(e) => setMockEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-800/60 border border-surface-700/60 text-surface-100 placeholder-surface-500 text-xs focus:outline-none focus:border-primary-500/50 transition-all"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl gradient-primary text-surface-950 text-xs font-semibold hover:opacity-90 transition-all mt-2 cursor-pointer"
                >
                  Continue in Mock Mode
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-2">
      {error && (
        <div className="px-3 py-2 rounded-lg bg-accent-rose/10 border border-accent-rose/20 text-accent-rose text-xs text-center animate-scale-in">
          {error}
        </div>
      )}

      {/* Google's official button wrapped in our styled container */}
      <div className="flex justify-center google-btn-wrapper">
        <GoogleLogin
          onSuccess={handleGoogleSuccess}
          onError={handleGoogleError}
          useOneTap={false}
          theme={theme === "dark" ? "filled_black" : "outline"}
          shape="pill"
          size="large"
          width="380"
          text={label === "Sign up with Google" ? "signup_with" : "continue_with"}
          logo_alignment="left"
        />
      </div>
    </div>
  );
};

export default GoogleSignInButton;
