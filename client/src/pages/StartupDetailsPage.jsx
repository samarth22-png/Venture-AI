import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../services/api";
import AnalysisCard from "../components/AnalysisCard";
import SWOTCard from "../components/SWOTCard";

// Custom SVGs for cards (static icons defined outside to avoid re-creation on render)
const icons = {
  summary: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  market: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
    </svg>
  ),
  audience: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
  bizModel: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
    </svg>
  ),
  revenue: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  financial: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 12l3-3 3 3 4-4M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  ),
  competitor: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  ),
  risks: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  ),
  growth: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  ),
};

const StartupDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [startup, setStartup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const fetchStartupDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data } = await api.get(`/startups/${id}`);
      if (data.success) {
        setStartup(data.data.startup);
      } else {
        setError("Failed to retrieve startup details.");
      }
    } catch (err) {
      console.error("Error fetching startup details:", err);
      setError(
        err.response?.data?.message || 
        "Failed to load the analysis report."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchStartupDetails();
  }, [fetchStartupDetails]);

  const handleDelete = useCallback(async () => {
    if (!window.confirm("Are you sure you want to delete this startup analysis permanently?")) return;

    try {
      const { data } = await api.delete(`/startups/${id}`);
      if (data.success) {
        navigate("/dashboard");
      }
    } catch (err) {
      console.error("Error deleting project:", err);
      alert("Failed to delete the startup analysis.");
    }
  }, [id, navigate]);

  const handleRegenerate = useCallback(async () => {
    if (regenerating || !startup) return;
    const confirmed = window.confirm(
      "Regenerate the AI analysis for this startup? This will replace all current analysis data with a fresh Gemini AI report. This cannot be undone."
    );
    if (!confirmed) return;

    try {
      setRegenerating(true);
      const { data } = await api.post(`/startups/${id}/regenerate`);
      if (data.success) {
        setStartup(data.data.startup);
      } else {
        alert("Failed to regenerate analysis. Please try again.");
      }
    } catch (err) {
      console.error("Error regenerating analysis:", err);
      alert(err.response?.data?.message || "Failed to regenerate analysis. Please try again.");
    } finally {
      setRegenerating(false);
    }
  }, [id, regenerating, startup]);

  const handleDownloadPDF = useCallback(async () => {
    if (downloading || !startup) return;
    try {
      setDownloading(true);
      const response = await api.get(`/startups/${id}/report`, {
        responseType: "blob",
      });

      // Get filename from response header or compute fallback
      const contentDisposition = response.headers["content-disposition"];
      let filename = `VentureAI-${startup.startupName.replace(/[^a-zA-Z0-9]/g, "_")}-Report.pdf`;
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1];
        }
      }

      // Trigger download
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error exporting PDF report:", err);
      alert("Failed to download PDF report. Please try again.");
    } finally {
      setDownloading(false);
    }
  }, [id, downloading, startup]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        {/* Banner Skeleton */}
        <div className="glass rounded-2xl p-6 md:p-8 border border-surface-700/40 space-y-4">
          <div className="h-4 bg-surface-800 rounded w-24" />
          <div className="h-8 bg-surface-800 rounded w-1/3" />
          <div className="h-4 bg-surface-800 rounded w-2/3" />
          <div className="flex gap-4 pt-2">
            <div className="h-8 bg-surface-800 rounded w-20" />
            <div className="h-8 bg-surface-800 rounded w-20" />
          </div>
        </div>
        {/* Card Skeletons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 4].map((n) => (
            <div key={n} className="glass rounded-2xl p-6 border border-surface-700/40 h-64" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !startup) {
    return (
      <div className="glass border border-accent-rose/25 rounded-2xl p-10 text-center max-w-lg mx-auto animate-scale-in">
        <div className="w-12 h-12 rounded-full bg-accent-rose/10 flex items-center justify-center mx-auto mb-4 text-accent-rose">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-surface-100 mb-2">Error Loading Analysis</h3>
        <p className="text-surface-400 text-sm mb-6">{error || "Startup project not found."}</p>
        <Link to="/dashboard" className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-700/60 text-sm font-semibold transition-colors">
          Go to Dashboard
        </Link>
      </div>
    );
  }

  const { analysis } = startup;

  return (
    <div className="space-y-6 md:space-y-8 stagger-children">
      
      {/* Navigation Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between animate-fade-in">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-xs font-semibold text-surface-400 hover:text-surface-200 transition-colors self-start"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Dashboard
        </Link>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Link
            to={`/dashboard/advisor?startupId=${id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-surface-950 bg-gradient-to-r from-primary-500 to-accent-cyan rounded-xl hover:opacity-90 transition-all focus-ring shadow-lg shadow-primary-500/10"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            Consult AI Advisor
          </Link>
          <button
            onClick={handleRegenerate}
            disabled={regenerating}
            title="Re-run Gemini AI to generate a fresh analysis report"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-accent-cyan bg-accent-cyan/10 hover:bg-accent-cyan/20 rounded-xl transition-all border border-accent-cyan/20 focus-ring disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {regenerating ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-accent-cyan/30 border-t-accent-cyan rounded-full animate-spin" />
                Regenerating...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Regenerate
              </>
            )}
          </button>
          <button
            onClick={handleDownloadPDF}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-surface-200 bg-surface-800 hover:bg-surface-700/60 rounded-xl transition-all border border-surface-700/50 focus-ring disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {downloading ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-surface-200/30 border-t-surface-200 rounded-full animate-spin" />
                Generating PDF...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download PDF
              </>
            )}
          </button>
          <button
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-accent-rose bg-accent-rose/10 hover:bg-accent-rose/20 rounded-xl transition-all border border-accent-rose/20 focus-ring cursor-pointer"
          >
            Delete Report
          </button>
        </div>
      </div>

      {/* Startup Details Pitch Banner */}
      <div className="glass rounded-2xl p-6 md:p-8 border border-surface-700/40 relative overflow-hidden animate-fade-in">
        <div className="absolute right-0 bottom-0 top-0 w-1/3 bg-gradient-to-l from-primary-500/5 to-transparent pointer-events-none" />
        
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-primary-400 uppercase tracking-wide">
              {startup.industry}
            </span>
            <span className="text-surface-600 font-bold text-xs">•</span>
            <span className="text-xs text-surface-400">📍 {startup.country}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-100 tracking-tight">
            {startup.startupName}
          </h1>

          <p className="text-sm text-surface-300 max-w-4xl leading-relaxed">
            {startup.description}
          </p>

          <div className="flex flex-wrap gap-6 sm:gap-8 pt-4 border-t border-surface-800/80">
            <div>
              <p className="text-xs text-surface-500 font-semibold uppercase tracking-wider mb-1">Business Stage</p>
              <span className="text-sm font-bold text-surface-200">{startup.businessStage}</span>
            </div>
            <div className="border-r border-surface-800/80 h-8 self-center hidden sm:block" />
            <div>
              <p className="text-xs text-surface-500 font-semibold uppercase tracking-wider mb-1">Estimated Budget</p>
              <span className="text-sm font-bold text-accent-cyan">${startup.budget.toLocaleString()}</span>
            </div>
            <div className="border-r border-surface-800/80 h-8 self-center hidden sm:block" />
            <div>
              <p className="text-xs text-surface-500 font-semibold uppercase tracking-wider mb-1">Target Audience</p>
              <span className="text-sm font-bold text-surface-200">{startup.targetAudience}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Analysis Reports Divider */}
      <div className="flex items-center gap-3 animate-fade-in">
        <div className="flex-1 h-px bg-surface-800/80" />
        <h2 className="text-xs font-bold text-surface-400 tracking-widest uppercase px-3">
          AI Venture Analysis Report
        </h2>
        <div className="flex-1 h-px bg-surface-800/80" />
      </div>

      {/* Report Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
        
        {/* Executive Summary (Full Width) */}
        <div className="md:col-span-2">
          <AnalysisCard
            title="Executive Summary"
            icon={icons.summary}
            content={analysis.executiveSummary}
            color="purple"
          />
        </div>

        {/* Market Analysis */}
        <AnalysisCard
          title="Market Analysis"
          icon={icons.market}
          content={analysis.marketAnalysis}
          color="cyan"
        />

        {/* Target Audience Analysis */}
        <AnalysisCard
          title="Target Audience Analysis"
          icon={icons.audience}
          content={analysis.targetAudienceAnalysis}
          color="emerald"
        />

        {/* SWOT Analysis (Full Width) */}
        <div className="md:col-span-2">
          <SWOTCard swot={analysis.swot} />
        </div>

        {/* Business Model */}
        <AnalysisCard
          title="Business Model"
          icon={icons.bizModel}
          content={analysis.businessModel}
          color="indigo"
        />

        {/* Revenue Model */}
        <AnalysisCard
          title="Revenue Model"
          icon={icons.revenue}
          content={analysis.revenueModel}
          color="amber"
        />

        {/* Competitor Analysis */}
        <div className="glass rounded-2xl border border-surface-700/40 overflow-hidden">
          {/* Header */}
          <div className="flex items-center gap-3 px-6 py-4 border-b border-surface-800/60">
            <span className="text-purple-400">{icons.competitor}</span>
            <div>
              <h3 className="text-sm font-bold text-surface-100">Competitor Analysis</h3>
              {analysis.competitors?.length > 0 && (
                <p className="text-[11px] text-surface-400 mt-0.5">{analysis.competitors.length} named competitors identified</p>
              )}
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Named Competitor Cards */}
            {analysis.competitors?.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {analysis.competitors.map((comp, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-4 space-y-2 hover:border-purple-500/40 transition-colors"
                  >
                    {/* Company Name */}
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-500/25 flex items-center justify-center shrink-0">
                        <span className="text-xs font-extrabold text-purple-400">
                          {comp.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <span className="text-sm font-bold text-surface-100 leading-tight">{comp.name}</span>
                    </div>

                    {/* Description */}
                    {comp.description && (
                      <p className="text-[11px] text-surface-400 leading-relaxed">{comp.description}</p>
                    )}

                    {/* Our Advantage */}
                    {comp.differentiator && (
                      <div className="pt-1 border-t border-surface-700/40">
                        <span className="text-[9px] uppercase font-bold text-purple-400 tracking-wider block mb-1">Our Advantage</span>
                        <p className="text-[11px] text-purple-300 leading-relaxed">{comp.differentiator}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Narrative text */}
            {analysis.competitorAnalysis && (
              <div className={analysis.competitors?.length > 0 ? "pt-1 border-t border-surface-800/60" : ""}>
                <p className="text-xs text-surface-300 leading-relaxed whitespace-pre-line">{analysis.competitorAnalysis}</p>
              </div>
            )}
          </div>
        </div>

        {/* Financial Projection */}
        <AnalysisCard
          title="Financial Projection"
          icon={icons.financial}
          content={analysis.financialProjection}
          color="emerald"
        />

        {/* Risks */}
        <AnalysisCard
          title="Risks"
          icon={icons.risks}
          content={analysis.risks}
          color="rose"
        />

        {/* Growth Opportunities */}
        <AnalysisCard
          title="Growth Opportunities"
          icon={icons.growth}
          content={analysis.growthOpportunities}
          color="cyan"
        />

      </div>

    </div>
  );
};

export default StartupDetailsPage;
