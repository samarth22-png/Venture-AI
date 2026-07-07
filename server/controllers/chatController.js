const mongoose = require("mongoose");
const chatService = require("../services/chatService");
const Chat = require("../models/Chat");
const Startup = require("../models/Startup");

/**
 * Send a chat message and receive AI consultant advice.
 * POST /api/chats
 */
const sendMessage = async (req, res) => {
  try {
    const { startupId, message } = req.body;

    // 1. Validate required fields
    if (!startupId) {
      return res.status(400).json({
        success: false,
        message: "Startup ID is required.",
        data: null,
      });
    }
    if (!mongoose.Types.ObjectId.isValid(startupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid startup ID format.",
        data: null,
      });
    }
    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message content cannot be empty.",
        data: null,
      });
    }

    const userId = req.user._id;

    // 2. Call service layer to communicate with Gemini and update history
    const result = await chatService.sendMessage(startupId, userId, message.trim());

    res.status(200).json({
      success: true,
      message: "Message processed successfully",
      data: {
        chatId: result.chatId,
        message: result.message,
      },
    });
  } catch (error) {
    console.error("Error in sendMessage controller:", error.message);
    if (error.message === "Startup not found or unauthorized") {
      return res.status(404).json({
        success: false,
        message: error.message,
        data: null,
      });
    }
    res.status(500).json({
      success: false,
      message: error.message || "Failed to process chat message.",
      data: null,
    });
  }
};

/**
 * Get conversation history for a specific startup project.
 * Supports pagination if messages exceed 100.
 * GET /api/chats/startup/:startupId
 */
const getChatHistory = async (req, res) => {
  try {
    const { startupId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 100;

    // 1. Validate startupId
    if (!mongoose.Types.ObjectId.isValid(startupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid startup ID format.",
        data: null,
      });
    }

    // 2. Verify startup exists and belongs to requesting user
    const startup = await Startup.findOne({ _id: startupId, userId: req.user._id }).lean();
    if (!startup) {
      return res.status(404).json({
        success: false,
        message: "Startup project not found or unauthorized.",
        data: null,
      });
    }

    // 3. Find Chat document
    const chat = await Chat.findOne({ startupId, userId: req.user._id }).lean();

    // 4. Handle empty state (no conversation yet)
    if (!chat) {
      return res.status(200).json({
        success: true,
        message: "No conversation history found",
        data: {
          chatId: null,
          messages: [],
          pagination: {
            totalMessages: 0,
            totalPages: 0,
            currentPage: page,
            limit,
          },
        },
      });
    }

    // 5. Paginate messages from the end of the array (latest first)
    const totalMessages = chat.messages.length;
    const totalPages = Math.ceil(totalMessages / limit);

    // Calculate slicing bounds
    const start = Math.max(0, totalMessages - page * limit);
    const end = totalMessages - (page - 1) * limit;
    const paginatedMessages = chat.messages.slice(start, end);

    res.status(200).json({
      success: true,
      message: "Chat history retrieved successfully",
      data: {
        chatId: chat._id,
        messages: paginatedMessages,
        pagination: {
          totalMessages,
          totalPages,
          currentPage: page,
          limit,
        },
      },
    });
  } catch (error) {
    console.error("Error in getChatHistory controller:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to load conversation history.",
      data: null,
    });
  }
};

/**
 * Delete a specific conversation.
 * DELETE /api/chats/:chatId
 */
const deleteConversation = async (req, res) => {
  try {
    const { chatId } = req.params;

    // 1. Validate chatId
    if (!mongoose.Types.ObjectId.isValid(chatId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid chat ID format.",
        data: null,
      });
    }

    // 2. Find and check ownership
    const chat = await Chat.findById(chatId).select("userId").lean();
    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
        data: null,
      });
    }

    if (chat.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to delete this conversation.",
        data: null,
      });
    }

    // 3. Delete the Chat document
    await Chat.findByIdAndDelete(chatId);

    res.status(200).json({
      success: true,
      message: "Conversation deleted successfully.",
      data: null,
    });
  } catch (error) {
    console.error("Error in deleteConversation controller:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to delete conversation.",
      data: null,
    });
  }
};

/**
 * Stream a chat message response via Server-Sent Events (SSE).
 * POST /api/chats/stream
 */
const streamMessage = async (req, res) => {
  try {
    const { startupId, message } = req.body;

    // 1. Validate required fields
    if (!startupId) {
      return res.status(400).json({
        success: false,
        message: "Startup ID is required.",
        data: null,
      });
    }
    if (!mongoose.Types.ObjectId.isValid(startupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid startup ID format.",
        data: null,
      });
    }
    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message content cannot be empty.",
        data: null,
      });
    }

    const userId = req.user._id;

    // 2. Set up SSE Headers to establish persistent stream connection
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "Content-Encoding": "none",
    });

    // Send connection verification chunk
    res.write(`data: ${JSON.stringify({ status: "connected" })}\n\n`);

    // 3. Invoke chatService stream method
    const result = await chatService.streamMessage(
      startupId,
      userId,
      message.trim(),
      (chunk) => {
        // Broadcast each word chunk
        res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
      }
    );

    // Send final completion state metadata
    res.write(
      `data: ${JSON.stringify({
        status: "done",
        chatId: result.chatId,
        message: result.message,
      })}\n\n`
    );
    res.end();
  } catch (error) {
    console.error("Error in streamMessage controller:", error.message);

    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: error.message || "Streaming failed." })}\n\n`);
      res.end();
    } else {
      res.status(500).json({
        success: false,
        message: error.message || "Failed to process chat message stream.",
        data: null,
      });
    }
  }
};

module.exports = {
  sendMessage,
  getChatHistory,
  deleteConversation,
  streamMessage,
};
