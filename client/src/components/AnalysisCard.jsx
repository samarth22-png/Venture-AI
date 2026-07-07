/**
 * Reusable card to display startup analysis sections.
 * Always renders content as a clean bullet-point list — never as paragraphs.
 *
 * @param {string} title    - Section title
 * @param {ReactNode} icon  - SVG icon
 * @param {string|Array} content - AI-generated text or an array of bullet points
 * @param {string} color    - Theme: purple | cyan | emerald | amber | rose | indigo | primary
 */

/**
 * Converts any AI text string into a clean array of bullet points.
 * Handles: numbered lists, dash/star lists, double-newline paragraphs, and long sentences.
 */
const textToBullets = (text) => {
  if (!text || typeof text !== "string") return [];

  // 1. Split on numbered list items  e.g. "1. Item" or "1) Item"
  // 2. Split on bullet markers        e.g. "- Item" or "* Item" or "• Item"
  // 3. Split on double newlines        e.g. paragraph breaks
  // 4. Split on sentence endings       so long paragraphs become multiple bullets

  const raw = text
    // Normalise line endings
    .replace(/\r\n/g, "\n")
    // Remove markdown bold/italic
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    // Remove markdown headers
    .replace(/^#{1,6}\s+/gm, "")
    // Split on numbered items (1. or 1) at start of line or after newline)
    .replace(/\n\d+[.)]\s+/g, "\n||BULLET||")
    .replace(/^\d+[.)]\s+/g, "||BULLET||")
    // Split on dash/star/bullet markers at start of line
    .replace(/\n[-*•]\s+/g, "\n||BULLET||")
    .replace(/^[-*•]\s+/g, "||BULLET||")
    // Split on double newlines (paragraph breaks)
    .replace(/\n{2,}/g, "\n||BULLET||")
    // Split remaining single newlines
    .replace(/\n/g, " ");

  // Now split by the marker
  let parts = raw.split("||BULLET||");

  // Flatten long chunks by splitting on sentence endings (. ! ?)
  const bullets = [];
  for (const part of parts) {
    const clean = part.trim();
    if (!clean) continue;

    // If the chunk is short enough, keep as-is
    if (clean.length <= 160) {
      bullets.push(clean);
    } else {
      // Split on sentence boundaries
      const sentences = clean.match(/[^.!?]+[.!?]+/g) || [clean];
      sentences.forEach((s) => {
        const sc = s.trim();
        if (sc.length > 8) bullets.push(sc);
      });
    }
  }

  // Remove duplicate empties and deduplicate
  return bullets.filter((b, i, arr) => b && arr.indexOf(b) === i);
};

const AnalysisCard = ({ title, icon, content, color = "primary" }) => {
  const colorClasses = {
    purple: {
      border: "hover:border-purple-500/30 hover:shadow-purple-500/5",
      icon: "bg-purple-500/10 text-purple-400",
      dot: "bg-purple-400",
      accent: "border-t-2 border-t-purple-500/30",
      number: "text-purple-400",
    },
    cyan: {
      border: "hover:border-cyan-500/30 hover:shadow-cyan-500/5",
      icon: "bg-cyan-500/10 text-cyan-400",
      dot: "bg-cyan-400",
      accent: "border-t-2 border-t-cyan-500/30",
      number: "text-cyan-400",
    },
    emerald: {
      border: "hover:border-emerald-500/30 hover:shadow-emerald-500/5",
      icon: "bg-emerald-500/10 text-emerald-400",
      dot: "bg-emerald-400",
      accent: "border-t-2 border-t-emerald-500/30",
      number: "text-emerald-400",
    },
    amber: {
      border: "hover:border-amber-500/30 hover:shadow-amber-500/5",
      icon: "bg-amber-500/10 text-amber-400",
      dot: "bg-amber-400",
      accent: "border-t-2 border-t-amber-500/30",
      number: "text-amber-400",
    },
    rose: {
      border: "hover:border-rose-500/30 hover:shadow-rose-500/5",
      icon: "bg-rose-500/10 text-rose-400",
      dot: "bg-rose-400",
      accent: "border-t-2 border-t-rose-500/30",
      number: "text-rose-400",
    },
    indigo: {
      border: "hover:border-indigo-500/30 hover:shadow-indigo-500/5",
      icon: "bg-indigo-500/10 text-indigo-400",
      dot: "bg-indigo-400",
      accent: "border-t-2 border-t-indigo-500/30",
      number: "text-indigo-400",
    },
    primary: {
      border: "hover:border-primary-500/30 hover:shadow-primary-500/5",
      icon: "bg-primary-500/10 text-primary-400",
      dot: "bg-primary-400",
      accent: "border-t-2 border-t-surface-700/50",
      number: "text-primary-400",
    },
  };

  const theme = colorClasses[color] || colorClasses.primary;

  // Always normalise content to a bullet array
  const bullets = Array.isArray(content)
    ? content.filter(Boolean)
    : textToBullets(content);

  return (
    <div
      className={`glass rounded-2xl border border-surface-700/40 ${theme.border} ${theme.accent} transition-all duration-300 flex flex-col animate-scale-in group overflow-hidden`}
    >
      {/* Card Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-surface-800/70">
        <div
          className={`p-2 rounded-xl shrink-0 transition-transform duration-300 group-hover:scale-110 ${theme.icon}`}
        >
          {icon}
        </div>
        <h3 className="text-sm font-bold text-surface-100 tracking-tight leading-tight">
          {title}
        </h3>
        <span className={`ml-auto text-xs font-semibold tabular-nums ${theme.number}`}>
          {bullets.length} points
        </span>
      </div>

      {/* Bullet List Content */}
      <div className="flex-1 px-6 py-5">
        {bullets.length > 0 ? (
          <ul className="space-y-3">
            {bullets.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3 group/item">
                {/* Bullet dot */}
                <span
                  className={`w-1.5 h-1.5 rounded-full ${theme.dot} mt-[7px] shrink-0 transition-transform duration-200 group-hover/item:scale-150`}
                />
                {/* Bullet text */}
                <span className="text-sm text-surface-300 leading-relaxed">
                  {item}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-surface-500 italic">
            No analysis points available.
          </p>
        )}
      </div>
    </div>
  );
};

export default AnalysisCard;
