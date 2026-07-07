import { useMemo } from "react";

/**
 * MessageBubble renders individual chat message details.
 * Supports basic inline styling for bold formatting and lists.
 * 
 * @param {Object} message - The message details
 */
const MessageBubble = ({ message }) => {
  const isUser = message.role === "user";
  const dateObj = message.timestamp ? new Date(message.timestamp) : new Date();
  
  const formattedTime = dateObj.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  // Basic inline formatting function to render markdown bold (**text**), inline code (`code`), and bullet points (-) cleanly
  const renderFormattedContent = (text) => {
    if (!text) return "";

    // Parse out follow-up questions block so they don't render inside the speech bubble text
    const followUpIndex = text.indexOf("[FOLLOWUPS]:");
    let cleanText = text;
    if (followUpIndex !== -1) {
      cleanText = text.substring(0, followUpIndex).trim();
    }

    return cleanText.split("\n").map((line, index) => {
      let trimmed = line.trim();

      // Check for bullet points
      const isBullet =
        trimmed.startsWith("- ") ||
        trimmed.startsWith("* ") ||
        /^\d+\.\s+/.test(trimmed);

      // Strip raw bullet indicators for display in a standard HTML list item
      let cleanLine = line;
      if (isBullet) {
        const trimmedStart = line.trimStart();
        if (trimmedStart.startsWith("- ") || trimmedStart.startsWith("* ")) {
          cleanLine = trimmedStart.substring(2);
        } else {
          cleanLine = trimmedStart.replace(/^\d+\.\s+/, "");
        }
      }

      // Parse inline backticks (`code`) and nested bolding (**text**)
      const codeParts = cleanLine.split(/(`.*?`)/g);
      const parsedLine = codeParts.map((part, i) => {
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={i}
              className="bg-surface-850 px-1.5 py-0.5 rounded text-xs font-mono text-primary-300 border border-surface-700/60"
            >
              {part.slice(1, -1)}
            </code>
          );
        }

        // Parse double-asterisk bold tags inside non-code segments
        const boldParts = part.split(/(\*\*.*?\*\*)/g);
        return boldParts.map((boldPart, j) => {
          if (boldPart.startsWith("**") && boldPart.endsWith("**")) {
            return (
              <strong key={j} className="font-extrabold text-white">
                {boldPart.slice(2, -2)}
              </strong>
            );
          }
          return boldPart;
        });
      });

      if (isBullet) {
        return (
          <li key={index} className="ml-4 list-disc mb-1.5 leading-relaxed text-surface-200 text-xs sm:text-sm">
            {parsedLine}
          </li>
        );
      }

      return (
        <p key={index} className="mb-2 leading-relaxed text-surface-200 text-xs sm:text-sm">
          {parsedLine}
        </p>
      );
    });
  };

  return (
    <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"} animate-scale-in`}>
      <div className={`flex gap-3 max-w-[85%] sm:max-w-[75%] ${isUser ? "flex-row-reverse" : "flex-row"}`}>
        
        {/* Avatar/Icon */}
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-md ${
          isUser 
            ? "bg-surface-800 text-surface-400" 
            : "gradient-primary text-surface-950"
        }`}>
          {isUser ? (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          ) : (
            <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          )}
        </div>

        {/* Bubble bubble */}
        <div className="flex flex-col">
          <div className={`px-4 py-3 rounded-2xl border transition-all ${
            isUser
              ? "bg-surface-800/40 border-surface-700/30 text-surface-200 rounded-tr-none"
              : "bg-surface-900/60 border-primary-500/10 text-surface-200 rounded-tl-none shadow-md shadow-primary-500/5"
          }`}>
            {/* Sender Label */}
            <span className="text-[10px] font-bold text-surface-400 uppercase tracking-wider block mb-1">
              {isUser ? "You" : "AI Startup Advisor"}
            </span>

            {/* Rendered content */}
            <div className="space-y-0.5">
              {renderFormattedContent(message.content)}
            </div>
          </div>
          
          {/* Timestamp details */}
          <span className={`text-[9px] text-surface-500 mt-1 font-medium ${isUser ? "text-right" : "text-left"}`}>
            {formattedTime}
          </span>
        </div>

      </div>
    </div>
  );
};

export default MessageBubble;
