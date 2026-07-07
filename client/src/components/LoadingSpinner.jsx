const LoadingSpinner = () => {
  return (
    <div className="flex flex-col items-center justify-center px-8 py-16 animate-fade-in text-center">
      {/* Outer spinning ring and inner pulsing circle */}
      <div className="relative w-24 h-24 mb-6">
        <div className="absolute inset-0 rounded-full border-4 border-surface-800 border-t-primary-500 animate-spin" />
        <div className="absolute inset-2 rounded-full border-4 border-surface-800 border-b-accent-cyan animate-spin [animation-direction:reverse] [animation-duration:1.5s]" />
        <div className="absolute inset-6 rounded-full bg-primary-500/10 flex items-center justify-center animate-pulse">
          <svg className="w-6 h-6 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
      </div>
      
      {/* Loading Messages */}
      <h3 className="text-xl font-bold text-surface-100 mb-2">Analyzing Startup Pitch</h3>
      <p className="text-surface-400 text-sm max-w-sm leading-relaxed animate-pulse">
        VentureAI is consulting market data and running financial simulations. This may take a few seconds...
      </p>
    </div>
  );
};

export default LoadingSpinner;
