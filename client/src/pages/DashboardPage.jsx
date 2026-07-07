import { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [startups, setStartups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetchStartups();
  }, []);

  const fetchStartups = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/startups");
      if (data.success) {
        setStartups(data.data.startups);
      } else {
        setError("Failed to load startup projects.");
      }
    } catch (err) {
      console.error("Error fetching startups:", err);
      setError("An error occurred while loading projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleDelete = useCallback(async (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this startup analysis?")) return;

    try {
      const { data } = await api.delete(`/startups/${id}`);
      if (data.success) {
        setStartups((prev) => prev.filter((item) => item._id !== id));
      }
    } catch (err) {
      console.error("Error deleting startup:", err);
      alert("Failed to delete the startup analysis.");
    }
  }, []);

  const getGreeting = useCallback(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }, []);

  const filteredStartups = useMemo(() => {
    const searchLower = searchQuery.toLowerCase();
    return startups.filter((startup) =>
      startup.startupName.toLowerCase().includes(searchLower) ||
      startup.description.toLowerCase().includes(searchLower) ||
      startup.industry.toLowerCase().includes(searchLower) ||
      startup.country.toLowerCase().includes(searchLower)
    );
  }, [startups, searchQuery]);

  return (
    <div className="space-y-8 stagger-children">
      
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between animate-fade-in">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-surface-100 leading-tight">
            {getGreeting()},{" "}
            <span className="gradient-text">{user?.name?.split(" ")[0] || "User"}</span> 👋
          </h1>
          <p className="text-surface-400 mt-1 text-sm sm:text-base leading-relaxed">
            Track and build your AI-generated startup reports.
          </p>
        </div>
        <Link
          to="/dashboard/projects/new"
          className="inline-flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl font-semibold text-sm gradient-primary text-surface-950 hover:opacity-90 hover:shadow-lg hover:shadow-primary-500/15 transition-all focus-ring whitespace-nowrap"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Create New Startup
        </Link>
      </div>

      {/* Analytics Mini-Grid */}
      {!loading && startups.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-fade-in">
          <div className="glass rounded-2xl p-5 border border-surface-700/40">
            <p className="text-xs font-medium text-surface-400 uppercase tracking-wide">Total Projects</p>
            <p className="text-2xl font-bold text-surface-100 mt-2">{startups.length}</p>
          </div>
          <div className="glass rounded-2xl p-5 border border-surface-700/40">
            <p className="text-xs font-medium text-surface-400 uppercase tracking-wide">Highest Budget</p>
            <p className="text-2xl font-bold text-accent-cyan mt-2">
              ${Math.max(...startups.map((s) => s.budget || 0), 0).toLocaleString()}
            </p>
          </div>
          <div className="glass rounded-2xl p-5 border border-surface-700/40">
            <p className="text-xs font-medium text-surface-400 uppercase tracking-wide">Last Analysis</p>
            <p className="text-sm font-semibold text-accent-emerald mt-2">
              {startups[0] ? new Date(startups[0].createdAt).toLocaleDateString() : "N/A"}
            </p>
          </div>
        </div>
      )}

      {/* Search Projects */}
      <div className="animate-fade-in">
        <div className="relative">
          <input
            type="text"
            placeholder="Search projects by name, industry, country, or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 h-11 rounded-xl bg-surface-900 border border-surface-800 focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 text-sm text-surface-100 placeholder-surface-500 transition-all"
          />
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-surface-500 pointer-events-none">
            <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </span>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="glass rounded-2xl p-6 border border-surface-700/40 space-y-4 animate-pulse">
              <div className="flex items-center justify-between">
                <div className="h-4 bg-surface-800 rounded w-1/3" />
                <div className="h-5 bg-surface-800 rounded-full w-1/4" />
              </div>
              <div className="space-y-2">
                <div className="h-3 bg-surface-800 rounded w-full" />
                <div className="h-3 bg-surface-800 rounded w-5/6" />
                <div className="h-3 bg-surface-800 rounded w-2/3" />
              </div>
              <div className="h-4 bg-surface-800 rounded w-1/2" />
            </div>
          ))}
        </div>
      )}

      {/* Error Message */}
      {!loading && error && (
        <div className="glass border border-accent-rose/20 rounded-2xl p-5 text-center text-accent-rose animate-scale-in">
          {error}
          <button onClick={fetchStartups} className="block mx-auto mt-3 text-xs font-semibold text-primary-400 hover:underline">
            Try again
          </button>
        </div>
      )}

      {/* Empty State — No Projects */}
      {!loading && !error && startups.length === 0 && (
        <div className="flex min-h-[420px] items-center justify-center animate-scale-in">
          <div className="glass border border-surface-800 rounded-2xl p-8 lg:p-10 text-center w-full max-w-lg">
            <div className="w-16 h-16 rounded-2xl bg-primary-500/10 flex items-center justify-center mx-auto text-primary-400 shadow-lg shadow-primary-500/10 animate-pulse">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="mt-5">
              <h2 className="text-xl font-bold text-surface-100 tracking-tight">No startup projects yet</h2>
              <p className="text-surface-400 text-sm leading-relaxed mt-2 max-w-sm mx-auto">
                Get an instant AI-powered venture review covering target market, SWOT, financials, and revenue opportunities.
              </p>
            </div>
            <Link
              to="/dashboard/projects/new"
              className="mt-6 inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm gradient-primary text-surface-950 hover:opacity-90 hover:shadow-lg hover:shadow-primary-500/15 transition-all focus-ring"
            >
              Create New Startup
            </Link>
          </div>
        </div>
      )}

      {/* Search Empty State */}
      {!loading && !error && startups.length > 0 && filteredStartups.length === 0 && (
        <div className="flex min-h-[200px] items-center justify-center animate-scale-in">
          <div className="glass border border-surface-800 rounded-2xl p-8 text-center w-full max-w-lg">
            <p className="text-surface-400 text-sm leading-relaxed">
              No projects match &apos;{searchQuery}&apos;. Try searching for another keyword.
            </p>
          </div>
        </div>
      )}

      {/* Startups Grid */}
      {!loading && !error && filteredStartups.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-scale-in">
          {filteredStartups.map((startup) => {
            const dateStr = new Date(startup.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            });
            
            return (
              <div
                key={startup._id}
                onClick={() => navigate(`/dashboard/projects/${startup._id}`)}
                className="glass rounded-2xl p-6 border border-surface-700/40 hover:border-surface-500/50 hover:shadow-xl hover:shadow-primary-500/5 transition-all duration-300 flex flex-col justify-between cursor-pointer group relative overflow-hidden"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <span className="text-xs font-semibold text-primary-400 tracking-wider uppercase">
                      {startup.industry}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                        startup.businessStage === "Idea"
                          ? "bg-purple-500/10 text-purple-400 border-purple-500/20"
                          : startup.businessStage === "MVP"
                          ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
                          : "bg-accent-emerald/10 text-accent-emerald border-accent-emerald/20"
                      }`}
                    >
                      {startup.businessStage}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-base font-bold text-surface-100 group-hover:text-primary-400 transition-colors mb-2 leading-snug">
                    {startup.startupName}
                  </h3>
                  <p className="text-xs text-surface-400 line-clamp-3 leading-relaxed">
                    {startup.description}
                  </p>
                </div>

                {/* Footer Details */}
                <div className="pt-4 border-t border-surface-800/80 flex items-center justify-between text-xs text-surface-500">
                  <div className="flex items-center gap-2">
                    <span>📍 {startup.country}</span>
                    <span>•</span>
                    <span>💵 ${startup.budget.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>{dateStr}</span>
                    <button
                      onClick={(e) => handleDelete(startup._id, e)}
                      className="p-1 rounded text-surface-500 hover:text-accent-rose hover:bg-accent-rose/10 transition-colors"
                      title="Delete Project"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};

export default DashboardPage;
