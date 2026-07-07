import api from "./api";

/**
 * Fetch conversational history for a specific startup.
 * @param {string} startupId 
 * @returns {Promise<Object>} The API response data containing messages and chatId
 */
export const getChatHistory = async (startupId) => {
  const { data } = await api.get(`/chats/startup/${startupId}`);
  if (data.success) {
    return data.data;
  }
  throw new Error(data.message || "Failed to retrieve chat history.");
};

/**
 * Send a message and get the AI advisor's response (non-streaming).
 * @param {string} startupId 
 * @param {string} message 
 * @returns {Promise<Object>} The API response data containing chatId and the advisor's message
 */
export const sendChatMessage = async (startupId, message) => {
  const { data } = await api.post("/chats", { startupId, message });
  if (data.success) {
    return data.data;
  }
  throw new Error(data.message || "Failed to send chat message.");
};

/**
 * Reset and clear conversation history for a specific chat.
 * @param {string} chatId 
 * @returns {Promise<void>} Resolves if successful, throws error otherwise
 */
export const deleteConversation = async (chatId) => {
  const { data } = await api.delete(`/chats/${chatId}`);
  if (!data.success) {
    throw new Error(data.message || "Failed to delete conversation.");
  }
};
