import { useState, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import StartupForm from "../components/StartupForm";
import LoadingSpinner from "../components/LoadingSpinner";
import api from "../services/api";

const CreateStartupPage = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleStartupSubmit = useCallback(async (formData) => {
    setIsLoading(true);
    setError(null);
    try {
      const { data } = await api.post("/startups", formData);
      if (data.success && data.data?.startup) {
        // Redirect to details page
        navigate(`/dashboard/projects/${data.data.startup._id}`);
      } else {
        setError(data.message || "Failed to analyze startup. Please try again.");
        setIsLoading(false);
      }
    } catch (err) {
      console.error("Analysis generation error:", err);
      setError(
        err.response?.data?.message || 
        "An unexpected error occurred while analyzing the startup idea."
      );
      setIsLoading(false);
    }
  }, [navigate]);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      
      {/* Back button */}
      <div className="animate-fade-in">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-xs font-semibold text-surface-400 hover:text-surface-200 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Dashboard
        </Link>
      </div>

      <div className="glass rounded-2xl p-6 md:p-8 border border-surface-700/40 shadow-xl relative overflow-hidden">
        {isLoading ? (
          <div className="py-12">
            <LoadingSpinner />
          </div>
        ) : (
          <div className="space-y-6 animate-scale-in">
            {/* Header */}
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-surface-100 leading-tight">
                Analyze a New <span className="gradient-text">Startup Idea</span>
              </h1>
              <p className="text-sm text-surface-400 mt-2 leading-relaxed max-w-2xl">
                Fill in the basic metrics about your business concept. Our VC-grade AI analysis engine will evaluate the market size, formulate competitive strategy, and outline SWOT items.
              </p>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-4 rounded-xl bg-accent-rose/10 border border-accent-rose/25 text-sm text-accent-rose flex items-start gap-3">
                <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            {/* Form */}
            <StartupForm onSubmit={handleStartupSubmit} isLoading={isLoading} />
          </div>
        )}
      </div>

    </div>
  );
};

export default CreateStartupPage;
