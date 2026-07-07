/**
 * TypingIndicator shows bouncing dots to represent that the advisor is typing.
 */
const TypingIndicator = () => {
  return (
    <div className="flex w-full justify-start mb-4 animate-scale-in">
      <div className="flex gap-3 max-w-[85%] sm:max-w-[75%] flex-row">
        
        {/* Advisor Avatar */}
        <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-md bg-gradient-to-r from-primary-500 to-accent-cyan text-surface-950">
          <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
        </div>

        {/* Bubble container */}
        <div className="flex flex-col">
          <div className="px-4 py-3 rounded-2xl rounded-tl-none border border-primary-500/10 bg-surface-900/60 text-surface-200 shadow-md shadow-primary-500/5">
            <span className="text-[10px] font-bold text-surface-400 uppercase tracking-wider block mb-1">
              AI Startup Advisor
            </span>
            {/* Animated bouncing dots */}
            <div className="flex items-center gap-1.5 py-1">
              <div 
                className="w-2 h-2 rounded-full bg-primary-400 animate-bounce" 
                style={{ animationDelay: "0ms", animationDuration: "1000ms" }} 
              />
              <div 
                className="w-2 h-2 rounded-full bg-primary-400 animate-bounce" 
                style={{ animationDelay: "150ms", animationDuration: "1000ms" }} 
              />
              <div 
                className="w-2 h-2 rounded-full bg-primary-400 animate-bounce" 
                style={{ animationDelay: "300ms", animationDuration: "1000ms" }} 
              />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default TypingIndicator;
