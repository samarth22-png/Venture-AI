import { useRef, useEffect } from "react";

/**
 * ChatInput provides a stylish form input for writing queries.
 * 
 * @param {string} value - Current text value
 * @param {function} onChange - Input change callback
 * @param {function} onSubmit - Submit callback
 * @param {boolean} disabled - Disable input while loading
 */
const ChatInput = ({ value, onChange, onSubmit, disabled }) => {
  const textareaRef = useRef(null);

  // Auto-resize height based on content
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [value]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() && !disabled) {
        onSubmit();
      }
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (value.trim() && !disabled) {
      onSubmit();
    }
  };

  return (
    <form onSubmit={handleFormSubmit} className="px-4 py-3 sm:p-4 border-t border-surface-700/40 bg-surface-950">
      <div className="relative flex items-end gap-2 bg-surface-900/50 border border-surface-700/50 rounded-2xl p-2 focus-within:border-primary-500/40 transition-colors">
        
        {/* Input Text Area */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about marketing, pricing, competitors, costs, or launching your MVP..."
          rows={1}
          disabled={disabled}
          className="flex-1 bg-transparent border-0 text-surface-200 placeholder-surface-500 text-sm focus:ring-0 focus:outline-none resize-none py-2 px-2 max-h-40 min-h-[36px]"
        />

        {/* Submit Action Button */}
        <button
          type="submit"
          disabled={!value.trim() || disabled}
          className={`
            p-2 rounded-xl transition-all flex items-center justify-center shrink-0 cursor-pointer
            ${
              value.trim() && !disabled
                ? "gradient-primary text-surface-950 shadow-md shadow-primary-500/10 hover:opacity-90"
                : "bg-surface-800 text-surface-500 cursor-not-allowed border border-surface-700/20"
            }
          `}
        >
          <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </div>
      <p className="text-xs text-surface-500 text-center mt-2 font-medium">
        Press Enter to send. Use Shift + Enter for new lines. AI advice should be verified independently.
      </p>
    </form>
  );
};

export default ChatInput;
