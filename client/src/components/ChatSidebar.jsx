import { Link } from "react-router-dom";

/**
 * ChatSidebar lists all available startup projects for the advisor chat.
 * 
 * @param {Array} startups - List of startups
 * @param {string} selectedStartupId - ID of currently active startup
 * @param {function} onSelectStartup - Callback when a startup is clicked
 * @param {boolean} loading - Loading indicator
 */
const ChatSidebar = ({ startups = [], selectedStartupId, onSelectStartup, loading }) => {
  return (
    <aside className="w-full md:w-80 border-b md:border-b-0 md:border-r border-surface-700/40 flex flex-col h-full bg-surface-900/40 backdrop-blur-xl">
      {/* Header */}
      <div className="px-4 py-3 sm:py-4 border-b border-surface-700/40 flex items-center justify-between">
        <h2 className="text-sm font-bold text-surface-200 uppercase tracking-wider">My Projects</h2>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-800 text-surface-400">
          {startups.length}
        </span>
      </div>

      {/* Projects List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5 max-h-56 sm:max-h-72 md:max-h-none">
        {loading ? (
          // Skeletons
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="glass rounded-xl p-3.5 border border-surface-700/20 space-y-2 animate-pulse">
              <div className="h-4 bg-surface-800 rounded w-2/3" />
              <div className="h-3 bg-surface-800 rounded w-1/2" />
            </div>
          ))
        ) : startups.length === 0 ? (
          // Empty State
          <div className="text-center py-8 px-4">
            <p className="text-xs text-surface-400 mb-4">No startup projects analyzed yet.</p>
            <Link
              to="/dashboard/projects/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-surface-950 bg-gradient-to-r from-primary-500 to-accent-cyan rounded-lg hover:opacity-90 transition-opacity"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Create Project
            </Link>
          </div>
        ) : (
          startups.map((startup) => {
            const isActive = startup._id === selectedStartupId;
            return (
              <button
                key={startup._id}
                onClick={() => onSelectStartup(startup._id)}
                className={`
                  w-full text-left p-3.5 rounded-xl border transition-all duration-200 flex flex-col gap-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500/20 cursor-pointer
                  ${
                    isActive
                      ? "bg-primary-500/10 border-primary-500/30 shadow-md shadow-primary-500/5"
                      : "border-transparent hover:bg-surface-800/40 hover:border-surface-700/30 bg-surface-900/30"
                  }
                `}
              >
                <div className="flex items-center justify-between w-full">
                  <span className={`text-xs font-bold truncate ${isActive ? "text-primary-400" : "text-surface-200"}`}>
                    {startup.startupName}
                  </span>
                  <span className="text-[10px] font-semibold text-accent-cyan">
                    📍 {startup.country}
                  </span>
                </div>
                
                <p className="text-[11px] text-surface-400 line-clamp-1 leading-relaxed">
                  {startup.description}
                </p>

                <div className="flex items-center gap-1.5 mt-1">
                  <span className="px-2 py-0.5 rounded text-[9px] font-semibold bg-surface-800 border border-surface-700/40 text-surface-300">
                    {startup.industry}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[9px] font-semibold bg-surface-800 border border-surface-700/40 text-surface-400">
                    {startup.businessStage}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
};

export default ChatSidebar;
