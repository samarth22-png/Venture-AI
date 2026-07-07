/**
 * Specialized SWOT analysis component displaying strengths, weaknesses, opportunities, and threats
 * in a premium 2x2 responsive layout.
 * 
 * @param {Object} swot - Object containing strengths, weaknesses, opportunities, threats arrays
 */
const SWOTCard = ({ swot }) => {
  const { strengths = [], weaknesses = [], opportunities = [], threats = [] } = swot || {};

  const categories = [
    {
      title: "Strengths",
      items: strengths,
      badgeColor: "bg-accent-emerald/10 text-accent-emerald border-accent-emerald/20",
      dotColor: "bg-accent-emerald",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      ),
    },
    {
      title: "Weaknesses",
      items: weaknesses,
      badgeColor: "bg-accent-amber/10 text-accent-amber border-accent-amber/20",
      dotColor: "bg-accent-amber",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      ),
    },
    {
      title: "Opportunities",
      items: opportunities,
      badgeColor: "bg-accent-cyan/10 text-accent-cyan border-accent-cyan/20",
      dotColor: "bg-accent-cyan",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      ),
    },
    {
      title: "Threats",
      items: threats,
      badgeColor: "bg-accent-rose/10 text-accent-rose border-accent-rose/20",
      dotColor: "bg-accent-rose",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20.618 5.984A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016zM12 9v2m0 4h.01" />
        </svg>
      ),
    },
  ];

  return (
    <div className="glass rounded-2xl p-5 md:p-6 border border-surface-700/40 hover:shadow-xl hover:shadow-primary-500/5 transition-all duration-300 animate-scale-in">
      <div className="flex items-center gap-3.5 mb-6 border-b border-surface-800 pb-4">
        <div className="p-2.5 rounded-xl bg-primary-500/10 text-primary-400">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-surface-100 tracking-tight">SWOT Analysis</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {categories.map((cat, idx) => (
          <div 
            key={idx} 
            className="p-4 md:p-5 rounded-xl bg-surface-900/40 border border-surface-800/80 hover:border-surface-700/50 transition-colors"
          >
            <div className="flex items-center gap-2.5 mb-4">
              <span className={`p-1.5 rounded-lg border ${cat.badgeColor}`}>
                {cat.icon}
              </span>
              <h4 className="font-semibold text-surface-100 text-sm tracking-tight">{cat.title}</h4>
            </div>
            
            <ul className="space-y-3">
              {cat.items.length > 0 ? (
                cat.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="flex items-start gap-2.5 text-xs text-surface-300 leading-relaxed group">
                    <span className={`w-1.5 h-1.5 rounded-full ${cat.dotColor} mt-1.5 shrink-0 transition-transform duration-200 group-hover:scale-125`} />
                    <span>{item}</span>
                  </li>
                ))
              ) : (
                <li className="text-xs text-surface-500 italic">No points specified.</li>
              )}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SWOTCard;
