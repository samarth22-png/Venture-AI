import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import {
  calculateStartupReadiness,
  calculateRiskLevel,
  classifyRisks,
  classifyOpportunities,
  generateFounderInsights,
  textToBullets,
  parseBudgetCategoryAllocations,
} from "../utils/analyticsHelper";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import LoadingSpinner from "../components/LoadingSpinner";

const CustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    return (
      <div className="glass px-3 py-2 border border-surface-700/50 rounded-xl shadow-lg text-xs">
        <p className="font-bold text-surface-100">{payload[0].payload.name}</p>
        <p className="text-primary-400 font-semibold mt-0.5">
          {payload[0].value} {payload[0].value === 1 ? "item" : "items"}
        </p>
      </div>
    );
  }
  return null;
};

const PieCustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    return (
      <div className="glass px-3 py-2 border border-surface-700/50 rounded-xl shadow-lg text-xs">
        <p className="font-bold text-surface-100">{payload[0].name}</p>
        <p style={{ color: payload[0].payload.fill }} className="font-semibold mt-0.5">
          {payload[0].value}%
        </p>
      </div>
    );
  }
  return null;
};

const SWOT_COLORS = [
  "#10b981", // emerald – Strengths
  "#f43f5e", // rose    – Weaknesses
  "#06b6d4", // cyan    – Opportunities
  "#f59e0b", // amber   – Threats
];

const BUDGET_COLORS = [
  "#6366f1", // primary  – Product/Dev
  "#06b6d4", // cyan     – Marketing
  "#10b981", // emerald  – Operations
  "#f59e0b", // amber    – Talent
  "#f43f5e", // rose     – Sales
  "#8b5cf6", // violet   – Reserves
];

const AnalyticsPage = () => {
  const [startups, setStartups] = useState([]);
  const [selectedStartupId, setSelectedStartupId] = useState("");
  const [activeStartup, setActiveStartup] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [error, setError] = useState(null);

  // 1. Fetch user startups on load
  useEffect(() => {
    const fetchStartups = async () => {
      try {
        const { data } = await api.get("/startups");
        if (data.success && data.data?.startups) {
          setStartups(data.data.startups);
          if (data.data.startups.length > 0) {
            const queryParams = new URLSearchParams(window.location.search);
            const initialId =
              queryParams.get("startupId") ||
              localStorage.getItem("selectedAnalyticsStartupId") ||
              data.data.startups[0]._id;
            setSelectedStartupId(initialId);
          }
        } else {
          setError("Failed to fetch startup listing.");
        }
      } catch (err) {
        console.error("Error loading startups list:", err);
        setError("Error communicating with servers. Please reload page.");
      } finally {
        setLoadingList(false);
      }
    };
    fetchStartups();
  }, []);

  // 2. Fetch specific startup details with race condition safety
  useEffect(() => {
    if (!selectedStartupId) return;

    let isCurrent = true;
    const fetchStartupDetails = async () => {
      setLoadingDetails(true);
      try {
        localStorage.setItem("selectedAnalyticsStartupId", selectedStartupId);
        const { data } = await api.get(`/startups/${selectedStartupId}`);
        if (isCurrent) {
          if (data.success && data.data?.startup) {
            setActiveStartup(data.data.startup);
          }
        }
      } catch (err) {
        console.error("Error loading active startup details:", err);
      } finally {
        if (isCurrent) {
          setLoadingDetails(false);
        }
      }
    };

    fetchStartupDetails();
    return () => {
      isCurrent = false;
    };
  }, [selectedStartupId]);

  // Derived metrics calculations using useMemo
  const metrics = useMemo(() => {
    if (!activeStartup) return null;

    const readinessScore = calculateStartupReadiness(activeStartup);
    const riskLevel = calculateRiskLevel(activeStartup);
    const opportunitiesCount = activeStartup.analysis?.growthOpportunities?.length || 0;
    const risksCount = activeStartup.analysis?.risks?.length || 0;

    // Charts preparation
    const rawSwot = [
      { name: "Strengths",     value: activeStartup.analysis?.swot?.strengths?.length    || 0 },
      { name: "Weaknesses",    value: activeStartup.analysis?.swot?.weaknesses?.length   || 0 },
      { name: "Opportunities", value: activeStartup.analysis?.swot?.opportunities?.length || 0 },
      { name: "Threats",       value: activeStartup.analysis?.swot?.threats?.length      || 0 },
    ];
    // Ensure donut always renders (floor 0 values to 1 placeholder so slices show)
    const swotTotal = rawSwot.reduce((s, d) => s + d.value, 0);
    const swotData = swotTotal === 0
      ? rawSwot.map((d) => ({ ...d, value: 1, placeholder: true }))
      : rawSwot;

    const riskData = classifyRisks(activeStartup.analysis?.risks);
    const opportunityData = classifyOpportunities(activeStartup.analysis?.growthOpportunities);
    const insights = generateFounderInsights(activeStartup, readinessScore, riskLevel);

    const budgetBullets = textToBullets(activeStartup.analysis?.revenueModel || "");
    const financialBullets = textToBullets(activeStartup.analysis?.financialProjection || "");
    const budgetAllocations = parseBudgetCategoryAllocations(activeStartup);

    return {
      readinessScore,
      riskLevel,
      opportunitiesCount,
      risksCount,
      swotData,
      swotTotal,
      riskData,
      opportunityData,
      insights,
      budgetBullets,
      financialBullets,
      budgetAllocations,
    };
  }, [activeStartup]);

  if (loadingList) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  if (startups.length === 0) {
    return (
      <div className="glass border border-surface-700/40 rounded-2xl p-10 text-center max-w-lg mx-auto animate-scale-in my-12">
        <div className="w-12 h-12 rounded-full bg-primary-500/10 flex items-center justify-center mx-auto mb-4 text-primary-400">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-surface-100 mb-2">Unlock Planning Analytics</h3>
        <p className="text-surface-400 text-sm mb-6">
          Create a startup analysis to visually organize your SWOT, risks, opportunities, and overall readiness dashboard.
        </p>
        <Link
          to="/dashboard/projects/new"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary-500 to-accent-cyan text-surface-950 text-sm font-semibold hover:opacity-90 transition-all focus-ring shadow-lg shadow-primary-500/10"
        >
          Create Startup Analysis
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 md:space-y-8 animate-fade-in pb-12">
      
      {/* Selector & Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-800/80">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-100 tracking-tight">
            Analytics Dashboard
          </h1>
          <p className="text-sm text-surface-400 mt-1">
            Understand your startup's AI-generated planning intelligence.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label htmlFor="startup-select" className="text-xs font-semibold text-surface-400">
            Selected Startup:
          </label>
          <select
            id="startup-select"
            value={selectedStartupId}
            onChange={(e) => setSelectedStartupId(e.target.value)}
            className="px-4 py-2.5 rounded-xl bg-surface-800/60 border border-surface-700/60 text-surface-100 text-sm focus:outline-none focus:border-primary-500/50 transition-all cursor-pointer min-w-[200px]"
          >
            {startups.map((s) => (
              <option key={s._id} value={s._id}>
                {s.startupName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-accent-rose/10 border border-accent-rose/25 text-sm text-accent-rose flex items-start gap-3">
          <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Analytics Notice */}
      <div className="p-3.5 rounded-xl bg-surface-800/20 border border-surface-700/30 text-[11px] text-surface-400 flex items-center gap-2 max-w-4xl">
        <svg className="w-4 h-4 shrink-0 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>
          Planning indicators and charts are derived from your startup profile and AI-generated analysis. Projections and scores are structural estimates, not verified historical performance.
        </span>
      </div>

      {loadingDetails ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <LoadingSpinner />
        </div>
      ) : activeStartup && metrics ? (
        <div className="space-y-6 md:space-y-8 stagger-children">
          
          {/* KPI CARDS GRID */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* Readiness Card */}
            <div className="glass p-5 rounded-2xl border border-surface-700/40 relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">
                Planning Readiness
              </span>
              <div className="flex items-baseline gap-1 mt-2.5">
                <span className="text-3xl font-extrabold text-surface-100">
                  {metrics.readinessScore}
                </span>
                <span className="text-xs text-surface-500 font-medium">/100</span>
              </div>
              <p className="text-[10px] text-surface-400 mt-2">
                Completeness of strategic models
              </p>
            </div>

            {/* Risk Level Card */}
            <div className="glass p-5 rounded-2xl border border-surface-700/40 relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">
                Risk Rating
              </span>
              <div className="mt-2.5">
                <span
                  className={`text-xl font-extrabold px-3 py-1 rounded-lg ${
                    metrics.riskLevel === "High"
                      ? "bg-accent-rose/10 text-accent-rose border border-accent-rose/20"
                      : metrics.riskLevel === "Moderate"
                      ? "bg-accent-amber/10 text-accent-amber border border-accent-amber/20"
                      : "bg-accent-emerald/10 text-accent-emerald border border-accent-emerald/20"
                  }`}
                >
                  {metrics.riskLevel}
                </span>
              </div>
              <p className="text-[10px] text-surface-400 mt-3.5">
                Based on threat & risk signals
              </p>
            </div>

            {/* Risks Card */}
            <div className="glass p-5 rounded-2xl border border-surface-700/40 relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">
                Risks Identified
              </span>
              <div className="flex items-baseline gap-1 mt-2.5">
                <span className="text-3xl font-extrabold text-surface-100">
                  {metrics.risksCount}
                </span>
              </div>
              <p className="text-[10px] text-surface-400 mt-2">
                Detailed vulnerability vectors
              </p>
            </div>

            {/* Opportunities Card */}
            <div className="glass p-5 rounded-2xl border border-surface-700/40 relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">
                Growth Channels
              </span>
              <div className="flex items-baseline gap-1 mt-2.5">
                <span className="text-3xl font-extrabold text-surface-100">
                  {metrics.opportunitiesCount}
                </span>
              </div>
              <p className="text-[10px] text-surface-400 mt-2">
                Identified scaling opportunities
              </p>
            </div>

          </div>

          {/* CHARTS CONTAINER GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* SWOT Balance – Donut Chart */}
            <div className="glass p-6 rounded-2xl border border-surface-700/40 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-surface-100">SWOT Matrix Density</h3>
                <p className="text-[11px] text-surface-400">
                  Balance of internal attributes and market dynamics
                </p>
              </div>
              <div className="w-full">
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={metrics.swotData}
                      cx="50%"
                      cy="48%"
                      innerRadius={65}
                      outerRadius={100}
                      paddingAngle={metrics.swotTotal === 0 ? 0 : 3}
                      dataKey="value"
                      strokeWidth={0}
                    >
                      {metrics.swotData.map((entry, index) => (
                        <Cell
                          key={`swot-${index}`}
                          fill={SWOT_COLORS[index % SWOT_COLORS.length]}
                          opacity={entry.placeholder ? 0.15 : 1}
                        />
                      ))}
                    </Pie>
                    {metrics.swotTotal === 0 ? null : (
                      <Tooltip content={<PieCustomTooltip />} />
                    )}
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                      formatter={(value, entry) => (
                        <span style={{ color: entry.color }}>
                          {value}{metrics.swotTotal > 0 ? ` (${entry.payload.value})` : ""}
                        </span>
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {metrics.swotTotal === 0 && (
                  <p className="text-center text-[11px] text-surface-500 -mt-2">
                    No SWOT data yet — run an analysis to populate this chart.
                  </p>
                )}
              </div>
            </div>

            {/* Risk Category Distribution */}
            <div className="glass p-6 rounded-2xl border border-surface-700/40 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-surface-100">Vulnerability Classification</h3>
                <p className="text-[11px] text-surface-400">
                  Identified risk profiles classified by planning vectors
                </p>
              </div>
              <div className="w-full">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={metrics.riskData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis dataKey="name" stroke="#71717a" fontSize={10} tickLine={false} />
                    <YAxis stroke="#71717a" fontSize={11} tickLine={false} allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                    <Bar dataKey="value" fill="var(--color-accent-rose)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Opportunity Distribution */}
            <div className="glass p-6 rounded-2xl border border-surface-700/40 space-y-4 lg:col-span-2">
              <div>
                <h3 className="text-sm font-bold text-surface-100">Strategic Growth Distribution</h3>
                <p className="text-[11px] text-surface-400">
                  Potential expansion channels organized by focus category
                </p>
              </div>
              <div className="w-full">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={metrics.opportunityData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis dataKey="name" stroke="#71717a" fontSize={11} tickLine={false} />
                    <YAxis stroke="#71717a" fontSize={11} tickLine={false} allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                    <Bar dataKey="value" fill="var(--color-primary-500)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>

          {/* FINANCIAL SUMMARY & BUDGET INFORMATION */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Total Budget Card */}
            <div className="glass p-6 rounded-2xl border border-surface-700/40 space-y-5">
              <div>
                <h3 className="text-sm font-bold text-surface-100">Capital Planning</h3>
                <p className="text-[11px] text-surface-400">
                  Total startup reserves and related budget details
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex items-end justify-between">
                  <div>
                    <span className="text-xs text-surface-500 font-semibold uppercase tracking-wider block">
                      Estimated Launch Budget
                    </span>
                    <span className="text-3xl font-extrabold text-accent-cyan">
                      ${activeStartup.budget.toLocaleString()}
                    </span>
                  </div>
                  <span className="text-[10px] text-surface-500 italic">
                    AI-Estimated Allocation
                  </span>
                </div>

                {/* Budget Allocation Pie Chart */}
                {metrics.budgetAllocations.length > 0 && (
                  <div className="w-full">
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie
                          data={metrics.budgetAllocations}
                          cx="50%"
                          cy="48%"
                          innerRadius={55}
                          outerRadius={85}
                          paddingAngle={3}
                          dataKey="value"
                          strokeWidth={0}
                        >
                          {metrics.budgetAllocations.map((entry, index) => (
                            <Cell
                              key={`budget-${index}`}
                              fill={BUDGET_COLORS[index % BUDGET_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip content={<PieCustomTooltip />} />
                        <Legend
                          iconType="circle"
                          iconSize={8}
                          wrapperStyle={{ fontSize: "10px", paddingTop: "4px" }}
                          formatter={(value, entry) => (
                            <span style={{ color: entry.color }}>
                              {value} ({entry.payload.value}%)
                            </span>
                          )}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {metrics.budgetBullets.length > 0 && (
                  <div className="space-y-2 border-t border-surface-800/80 pt-3.5">
                    <span className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">
                      Budget &amp; Revenue Insights
                    </span>
                    <ul className="space-y-2.5">
                      {metrics.budgetBullets.slice(0, 3).map((bullet, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-accent-cyan mt-[7px] shrink-0" />
                          <span className="text-xs text-surface-300 leading-normal">{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Financial Projections Summary */}
            <div className="glass p-6 rounded-2xl border border-surface-700/40 space-y-5">
              <div>
                <h3 className="text-sm font-bold text-surface-100">Financial Insights</h3>
                <p className="text-[11px] text-surface-400">
                  Qualitative summary of revenue models and planning horizons
                </p>
              </div>

              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-surface-800/30 border border-surface-700/30 text-[10px] text-surface-400 space-y-0.5">
                  <p className="font-bold text-surface-300">Structured Financial Trend Data Unavailable</p>
                  <p>
                    AI financial forecasts are parsed as text descriptions. No time-series numbers are fabricated.
                  </p>
                </div>

                {metrics.financialBullets.length > 0 ? (
                  <ul className="space-y-3 pt-1">
                    {metrics.financialBullets.map((bullet, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-accent-emerald mt-[7px] shrink-0" />
                        <span className="text-xs text-surface-300 leading-relaxed">{bullet}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-surface-500 italic">No financial insights available.</p>
                )}
              </div>
            </div>

          </div>

          {/* FOUNDER PLANNING INSIGHTS */}
          <div className="glass p-6 rounded-2xl border border-surface-700/40 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-surface-100">Planning Insights</h3>
              <p className="text-[11px] text-surface-400">
                Actionable advisory items derived from your database metrics and analysis completeness
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {metrics.insights.map((insight, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-xl border flex items-start gap-3.5 ${
                    insight.type === "danger"
                      ? "bg-accent-rose/10 border-accent-rose/25 text-accent-rose"
                      : insight.type === "warning"
                      ? "bg-accent-amber/10 border-accent-amber/25 text-accent-amber"
                      : insight.type === "success"
                      ? "bg-accent-emerald/10 border-accent-emerald/25 text-accent-emerald"
                      : "bg-primary-500/10 border-primary-500/25 text-primary-400"
                  }`}
                >
                  <div className="shrink-0 mt-0.5">
                    {insight.type === "danger" || insight.type === "warning" ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold leading-none">{insight.title}</p>
                    <p className="text-[11px] opacity-90 leading-relaxed">{insight.message}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      ) : (
        <div className="text-center py-12 text-sm text-surface-400">
          Failed to load startup details. Please refresh the page.
        </div>
      )}

    </div>
  );
};

export default AnalyticsPage;
