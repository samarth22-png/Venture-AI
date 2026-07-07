import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import api from "../services/api";
import { getChatHistory, deleteConversation } from "../services/chatService";
import ChatSidebar from "../components/ChatSidebar";
import MessageBubble from "../components/MessageBubble";
import ChatInput from "../components/ChatInput";
import TypingIndicator from "../components/TypingIndicator";

/**
 * ChatPage acts as the main container for VentureAI's AI Business Advisor chat.
 */
const ChatPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryStartupId = searchParams.get("startupId");

  const [startups, setStartups] = useState([]);
  const [selectedStartupId, setSelectedStartupId] = useState("");
  const [selectedStartup, setSelectedStartup] = useState(null);
  
  const [messages, setMessages] = useState([]);
  const [chatId, setChatId] = useState(null);
  
  const [input, setInput] = useState("");
  const [loadingStartups, setLoadingStartups] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [error, setError] = useState(null);

  const messagesEndRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Clean up any active stream requests on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const scrollToBottom = useCallback(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  // 1. Fetch user startups on mount
  const fetchStartups = useCallback(async () => {
    try {
      setLoadingStartups(true);
      setError(null);
      const { data } = await api.get("/startups");
      if (data.success) {
        setStartups(data.data.startups || []);
      } else {
        setError("Failed to retrieve startup projects.");
      }
    } catch (err) {
      console.error("Error loading startups:", err);
      setError(err.response?.data?.message || "Failed to load projects.");
    } finally {
      setLoadingStartups(false);
    }
  }, []);

  useEffect(() => {
    fetchStartups();
  }, [fetchStartups]);

  // 2. Respond to startup list loaded or query param changes
  useEffect(() => {
    if (startups.length > 0) {
      if (queryStartupId && startups.some((s) => s._id === queryStartupId)) {
        setSelectedStartupId(queryStartupId);
      } else {
        // Fallback to first startup if none selected
        setSelectedStartupId(startups[0]._id);
        setSearchParams({ startupId: startups[0]._id });
      }
    }
  }, [startups, queryStartupId, setSearchParams]);

  // 3. Load active startup details and conversational history
  useEffect(() => {
    let active = true;

    if (selectedStartupId) {
      const startup = startups.find((s) => s._id === selectedStartupId);
      setSelectedStartup(startup || null);

      const loadHistory = async () => {
        try {
          setLoadingHistory(true);
          setError(null);
          const data = await getChatHistory(selectedStartupId);
          if (active) {
            setMessages(data.messages || []);
            setChatId(data.chatId);
          }
        } catch (err) {
          if (active) {
            console.error("Error loading chat history:", err);
            setError(err.response?.data?.message || err.message || "Failed to load conversation history.");
          }
        } finally {
          if (active) {
            setLoadingHistory(false);
          }
        }
      };

      loadHistory();
    } else {
      setSelectedStartup(null);
      setMessages([]);
      setChatId(null);
    }

    return () => {
      active = false;
    };
  }, [selectedStartupId, startups]);

  // 4. Auto-scroll to the bottom of the conversation
  useEffect(() => {
    scrollToBottom();
  }, [messages.length, sendingMessage, scrollToBottom]);

  const handleSendMessage = useCallback(async (customMessage) => {
    const textToSend = customMessage || input;
    if (!textToSend.trim() || !selectedStartupId || sendingMessage) return;

    const userMessageContent = textToSend.trim();
    if (!customMessage) {
      setInput("");
    }
    
    setSendingMessage(true);
    setError(null);

    // 1. Abort any active streams in progress
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    // 2. Push user message state optimistically
    const tempUserMsgId = `user-temp-${Date.now()}`;
    const tempUserMessage = {
      _id: tempUserMsgId,
      role: "user",
      content: userMessageContent,
      timestamp: new Date().toISOString(),
    };

    // 3. Push assistant response placeholder state optimistically
    const tempAssistantMsgId = `assistant-temp-${Date.now()}`;
    const tempAssistantMessage = {
      _id: tempAssistantMsgId,
      role: "assistant",
      content: "",
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMessage, tempAssistantMessage]);

    try {
      // 4. Fetch the Server-Sent Events stream from the backend via POST
      const envUrl = import.meta.env.VITE_API_URL || "";
      const streamUrl = envUrl.endsWith("/api")
        ? `${envUrl}/chats/stream`
        : envUrl
          ? `${envUrl}/api/chats/stream`
          : "/api/chats/stream";

      const response = await fetch(
        streamUrl,
        {
          method: "POST",
          signal: abortController.signal,
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
          },
          body: JSON.stringify({
            startupId: selectedStartupId,
            message: userMessageContent,
          }),
        }
      );

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || "Failed to establish AI advisor stream connection.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let finished = false;
      let accumulatedText = "";
      let buffer = "";

      while (!finished) {
        const { value, done } = await reader.read();
        finished = done;
        if (value) {
          const chunk = decoder.decode(value, { stream: !done });
          buffer += chunk;

          const lines = buffer.split("\n\n");
          buffer = lines.pop(); // Keep any partial lines

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine.startsWith("data: ")) {
              const dataStr = trimmedLine.substring(6).trim();
              if (!dataStr) continue;

              try {
                const parsed = JSON.parse(dataStr);

                if (parsed.error) {
                  throw new Error(parsed.error);
                }

                if (parsed.text) {
                  accumulatedText += parsed.text;
                  setMessages((prev) =>
                    prev.map((msg) =>
                      msg._id === tempAssistantMsgId
                        ? { ...msg, content: accumulatedText }
                        : msg
                    )
                  );
                }

                if (parsed.status === "done") {
                  setChatId(parsed.chatId);
                  // Commit the verified database entries to UI history
                  setMessages((prev) =>
                    prev.map((msg) => {
                      if (msg._id === tempAssistantMsgId) {
                        return {
                          ...msg,
                          _id: parsed.message._id,
                          timestamp: parsed.message.timestamp,
                        };
                      }
                      if (msg._id === tempUserMsgId) {
                        return {
                          ...msg,
                          _id: `user-${Date.now()}`,
                        };
                      }
                      return msg;
                    })
                  );
                }
              } catch (parseErr) {
                console.error("Error parsing stream chunk:", parseErr);
              }
            }
          }
        }
      }
    } catch (err) {
      if (err.name === "AbortError") {
        console.log("Chat stream connection aborted by user action.");
        return;
      }
      console.error("Error streaming message from advisor:", err);
      setError(err.message || "Advisor failed to respond. Please check connection.");
      // Roll back optimistic items
      setMessages((prev) =>
        prev.filter((msg) => msg._id !== tempUserMsgId && msg._id !== tempAssistantMsgId)
      );
    } finally {
      setSendingMessage(false);
    }
  }, [input, selectedStartupId, sendingMessage]);

  const handleExportTranscript = useCallback(() => {
    if (messages.length === 0 || !selectedStartup) return;

    let markdown = `# VentureAI Consultation Log: ${selectedStartup.startupName}\n`;
    markdown += `**Date**: ${new Date().toLocaleDateString()}\n`;
    markdown += `**Industry**: ${selectedStartup.industry}\n`;
    markdown += `**Country**: ${selectedStartup.country}\n`;
    markdown += `**Business Stage**: ${selectedStartup.businessStage}\n`;
    markdown += `**Runway Budget**: $${Number(selectedStartup.budget).toLocaleString()}\n\n`;
    markdown += `--- \n\n`;

    messages.forEach((msg) => {
      const sender = msg.role === "user" ? "Founder" : "AI Startup Advisor";
      const timestamp = msg.timestamp ? new Date(msg.timestamp).toLocaleString() : new Date().toLocaleString();

      let cleanContent = msg.content || "";
      const fIndex = cleanContent.indexOf("[FOLLOWUPS]:");
      if (fIndex !== -1) {
        cleanContent = cleanContent.substring(0, fIndex).trim();
      }

      markdown += `### 💬 ${sender} (${timestamp})\n${cleanContent}\n\n`;
    });

    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `VentureAI_${selectedStartup.startupName.replace(/\s+/g, "_")}_Transcript.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [messages, selectedStartup]);

  const handleDeleteConversation = useCallback(async () => {
    if (!chatId) return;
    if (!window.confirm("Are you sure you want to clear this entire conversation?")) return;

    try {
      setLoadingHistory(true);
      await deleteConversation(chatId);
      setMessages([]);
      setChatId(null);
    } catch (err) {
      console.error("Error resetting conversation:", err);
      alert(err.message || "Failed to reset conversation history.");
    } finally {
      setLoadingHistory(false);
    }
  }, [chatId]);

  const handleSelectStartup = useCallback((startupId) => {
    setSelectedStartupId(startupId);
    setSearchParams({ startupId });
  }, [setSearchParams]);


  return (
    <div className="glass rounded-2xl border border-surface-700/40 overflow-hidden flex flex-col md:flex-row w-full h-[calc(100vh-112px)] lg:h-[calc(100vh-128px)] min-h-[450px] animate-fade-in">
      {/* Sidebar showing all startup selection tabs */}
      <ChatSidebar
        startups={startups}
        selectedStartupId={selectedStartupId}
        onSelectStartup={handleSelectStartup}
        loading={loadingStartups}
      />

      {/* Main chat window workspace */}
      <div className="flex-1 flex flex-col h-full bg-surface-950/20 relative">
        {selectedStartup ? (
          <>
            {/* Topbar header with startup info & reset conversation action */}
            <div className="px-6 py-4 border-b border-surface-700/40 flex items-center justify-between bg-surface-900/20">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-extrabold text-surface-100 truncate max-w-[200px] sm:max-w-sm">
                    {selectedStartup.startupName}
                  </h1>
                  <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-primary-500/10 text-primary-400 border border-primary-500/20 uppercase">
                    {selectedStartup.businessStage}
                  </span>
                </div>
                <p className="text-[11px] text-surface-400 leading-none mt-1">
                  AI consultant chat context is active
                </p>
              </div>

              <div className="flex gap-2">
                {messages.length > 0 && (
                  <button
                    onClick={handleExportTranscript}
                    className="px-3 py-1.5 text-[10px] font-bold text-primary-400 bg-primary-500/10 hover:bg-primary-500/20 border border-primary-500/25 rounded-lg transition-all cursor-pointer"
                    title="Export Chat History as Markdown file"
                  >
                    Export Transcript
                  </button>
                )}
                {chatId && (
                  <button
                    onClick={handleDeleteConversation}
                    className="px-3 py-1.5 text-[10px] font-bold text-accent-rose bg-accent-rose/10 hover:bg-accent-rose/20 border border-accent-rose/25 rounded-lg transition-all cursor-pointer"
                  >
                    Clear History
                  </button>
                )}
              </div>
            </div>

            {/* Error alerts banner */}
            {error && (
              <div className="p-3 bg-accent-rose/15 border-b border-accent-rose/20 text-accent-rose text-xs font-semibold text-center flex items-center justify-center gap-1.5">
                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                {error}
              </div>
            )}

            {/* Message Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {loadingHistory ? (
                <div className="flex flex-col items-center justify-center h-full space-y-3">
                  <div className="w-8 h-8 rounded-full border-2 border-primary-500 border-t-transparent animate-spin" />
                  <span className="text-xs text-surface-400 font-semibold">Loading conversation...</span>
                </div>
              ) : messages.length === 0 ? (
                // Empty Chat state description
                <div className="flex flex-col items-center justify-center h-full text-center max-w-md mx-auto py-12">
                  <div className="w-12 h-12 rounded-2xl bg-primary-500/10 border border-primary-500/25 flex items-center justify-center mb-4 shadow-lg shadow-primary-500/5 text-primary-400">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  </div>
                  <h3 className="text-sm font-bold text-surface-200 mb-1">
                    AI Business Advisor is ready
                  </h3>
                  <p className="text-xs text-surface-400 leading-relaxed">
                    Ask questions about your startup. The advisor already remembers your description, industry target audience, and business report metrics.
                  </p>
                  
                  {/* Preset Quick Prompts */}
                  <div className="grid grid-cols-1 gap-2 w-full mt-6">
                    {[
                      "How should I market this startup?",
                      "What should my MVP include?",
                      "How can I reduce initial costs?",
                      "What pricing strategy should I use?",
                      "What is the biggest risk in this business?",
                      "How can I differentiate from competitors?"
                    ].map((promptText, i) => (
                      <button
                        key={i}
                        onClick={() => setInput(promptText)}
                        className="text-left text-xs p-2.5 rounded-lg bg-surface-900/40 hover:bg-surface-800/40 border border-surface-700/30 text-surface-300 transition-all hover:translate-x-1 cursor-pointer"
                      >
                        💡 &nbsp; {promptText}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg) => (
                    <MessageBubble key={msg._id} message={msg} />
                  ))}
                  {sendingMessage && <TypingIndicator />}
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {/* Contextual Follow-up Questions Action Pills */}
            {!sendingMessage && !loadingHistory && messages.length > 0 && (() => {
              const lastMsg = messages[messages.length - 1];
              if (lastMsg.role === "assistant") {
                const text = lastMsg.content || "";
                const fIndex = text.indexOf("[FOLLOWUPS]:");
                if (fIndex !== -1) {
                  const questions = text.substring(fIndex + 12).split("|").map(q => q.trim()).filter(Boolean);
                  if (questions.length > 0) {
                    return (
                      <div className="px-4 sm:px-6 py-3 flex flex-wrap gap-2 animate-fade-in border-t border-surface-700/20 bg-surface-900/10">
                        {questions.map((question, qIdx) => (
                          <button
                            key={qIdx}
                            onClick={() => handleSendMessage(question)}
                            className="text-[11px] font-medium px-3.5 py-1.5 rounded-full bg-primary-500/10 hover:bg-primary-500/25 border border-primary-500/20 hover:border-primary-500/40 text-primary-300 transition-all cursor-pointer shadow-sm hover:scale-[1.02]"
                          >
                            💡 {question}
                          </button>
                        ))}
                      </div>
                    );
                  }
                }
              }
              return null;
            })()}

            {/* Input form panel */}
            <ChatInput
              value={input}
              onChange={setInput}
              onSubmit={handleSendMessage}
              disabled={loadingHistory || sendingMessage}
            />
          </>
        ) : (
          !loadingStartups && startups.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center max-w-md mx-auto p-6">
              <div className="w-16 h-16 rounded-2xl bg-primary-500/10 border border-primary-500/25 flex items-center justify-center mx-auto text-primary-400 shadow-lg shadow-primary-500/10 mb-4 animate-pulse">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-sm font-bold text-surface-200 mb-2">
                Create a startup analysis before using the AI Business Advisor.
              </h3>
              <p className="text-xs text-surface-400 leading-relaxed mb-6">
                You must have an analyzed startup report to consult the AI advisor.
              </p>
              <Link
                to="/dashboard/projects/new"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs gradient-primary text-surface-950 hover:opacity-90 hover:shadow-lg hover:shadow-primary-500/15 transition-all focus-ring"
              >
                Create Startup Analysis
              </Link>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center max-w-sm mx-auto p-6">
              <svg className="w-12 h-12 text-surface-500 mb-4 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <h3 className="text-sm font-bold text-surface-200 mb-1">Select a Project</h3>
              <p className="text-xs text-surface-400 leading-relaxed">
                Choose a project from the list on the left to start consulting with the AI advisor.
              </p>
            </div>
          )
        )}
      </div>
    </div>
  );
};

export default ChatPage;
