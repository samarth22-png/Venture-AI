import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Custom markdown component renderers styled for the VentureAI dark design system.
 * Each renderer maps a markdown element to a styled React element.
 */
const markdownComponents = {
  // Headings
  h1: ({ children }) => (
    <h1 className="text-base font-extrabold text-surface-100 mt-3 mb-1.5 tracking-tight">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-sm font-bold text-surface-100 mt-3 mb-1 tracking-tight border-b border-surface-700/50 pb-1">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-xs font-bold text-primary-300 uppercase tracking-wider mt-2.5 mb-1">
      {children}
    </h3>
  ),

  // Paragraphs
  p: ({ children }) => (
    <p className="text-xs sm:text-sm text-surface-200 leading-relaxed mb-2 last:mb-0">
      {children}
    </p>
  ),

  // Bold & Italic
  strong: ({ children }) => (
    <strong className="font-extrabold text-white">{children}</strong>
  ),
  em: ({ children }) => (
    <em className="italic text-surface-300">{children}</em>
  ),

  // Lists
  ul: ({ children }) => (
    <ul className="space-y-1 mb-2 pl-1">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="space-y-1 mb-2 pl-1 list-decimal list-inside">{children}</ol>
  ),
  li: ({ children }) => (
    <li className="flex gap-2 text-xs sm:text-sm text-surface-200 leading-relaxed">
      <span className="text-primary-400 shrink-0 mt-0.5">▸</span>
      <span>{children}</span>
    </li>
  ),

  // Inline vs block code — react-markdown v10 no longer passes `inline` prop.
  // Detect block code by checking if the parent element is a <pre>.
  code: ({ node, className, children, ...props }) => {
    const isBlock = node?.tagName === "code" && node?.position?.start?.line !== node?.position?.end?.line;
    const language = className?.replace("language-", "") || "";

    // Heuristic: if className has a language tag, it came from a fenced block
    if (className || isBlock) {
      return (
        <div className="my-2 rounded-xl overflow-hidden border border-surface-700/40">
          <div className="flex items-center justify-between bg-surface-800/80 px-3 py-1.5 border-b border-surface-700/40">
            <span className="text-[9px] font-bold text-surface-400 uppercase tracking-widest">
              {language || "code"}
            </span>
            <div className="flex gap-1">
              <div className="w-2 h-2 rounded-full bg-accent-rose/50" />
              <div className="w-2 h-2 rounded-full bg-amber-400/50" />
              <div className="w-2 h-2 rounded-full bg-accent-cyan/50" />
            </div>
          </div>
          <pre className="bg-surface-900/80 p-3 overflow-x-auto">
            <code className="text-[11px] font-mono text-surface-200 leading-relaxed">
              {children}
            </code>
          </pre>
        </div>
      );
    }

    // Inline code
    return (
      <code
        className="bg-surface-800 border border-surface-700/60 px-1.5 py-0.5 rounded text-[11px] font-mono text-primary-300"
        {...props}
      >
        {children}
      </code>
    );
  },


  // Block quote
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-primary-500/50 pl-3 my-2 text-surface-300 italic text-xs sm:text-sm">
      {children}
    </blockquote>
  ),

  // Horizontal rule
  hr: () => <hr className="border-surface-700/50 my-3" />,

  // Tables (GFM)
  table: ({ children }) => (
    <div className="overflow-x-auto my-2 rounded-xl border border-surface-700/40">
      <table className="w-full text-xs">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-surface-800/60 border-b border-surface-700/40">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-surface-800/60">{children}</tbody>
  ),
  tr: ({ children }) => <tr className="hover:bg-surface-800/30 transition-colors">{children}</tr>,
  th: ({ children }) => (
    <th className="px-3 py-2 text-left text-[10px] font-bold text-surface-300 uppercase tracking-wider">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3 py-2 text-surface-300">{children}</td>
  ),

  // Links
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary-400 hover:text-primary-300 underline underline-offset-2 transition-colors"
    >
      {children}
    </a>
  ),
};

/**
 * Strips the [FOLLOWUPS]: block from message content before rendering.
 */
const stripFollowUps = (text) => {
  if (!text) return "";
  const idx = text.indexOf("[FOLLOWUPS]:");
  return idx !== -1 ? text.substring(0, idx).trim() : text;
};

/**
 * MessageBubble renders an individual chat message with full GFM markdown support.
 *
 * @param {Object} message - The message object with role, content, and timestamp
 */
const MessageBubble = ({ message }) => {
  const isUser = message.role === "user";
  const dateObj = message.timestamp ? new Date(message.timestamp) : new Date();

  const formattedTime = dateObj.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const cleanContent = stripFollowUps(message.content);

  return (
    <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"} animate-scale-in`}>
      <div className={`flex gap-3 max-w-[85%] sm:max-w-[75%] ${isUser ? "flex-row-reverse" : "flex-row"}`}>

        {/* Avatar */}
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-md ${
            isUser
              ? "bg-surface-800 text-surface-400"
              : "gradient-primary text-surface-950"
          }`}
        >
          {isUser ? (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          )}
        </div>

        {/* Bubble */}
        <div className="flex flex-col">
          <div
            className={`px-4 py-3 rounded-2xl border transition-all ${
              isUser
                ? "bg-surface-800/40 border-surface-700/30 text-surface-200 rounded-tr-none"
                : "bg-surface-900/60 border-primary-500/10 text-surface-200 rounded-tl-none shadow-md shadow-primary-500/5"
            }`}
          >
            {/* Sender label */}
            <span className="text-[10px] font-bold text-surface-400 uppercase tracking-wider block mb-1.5">
              {isUser ? "You" : "AI Startup Advisor"}
            </span>

            {/* Rendered markdown content */}
            <div className="prose-sm">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={markdownComponents}
              >
                {cleanContent}
              </ReactMarkdown>
            </div>
          </div>

          {/* Timestamp */}
          <span className={`text-[9px] text-surface-500 mt-1 font-medium ${isUser ? "text-right" : "text-left"}`}>
            {formattedTime}
          </span>
        </div>

      </div>
    </div>
  );
};

export default MessageBubble;
