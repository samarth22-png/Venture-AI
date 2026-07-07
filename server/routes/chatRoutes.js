const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const {
  sendMessage,
  getChatHistory,
  deleteConversation,
  streamMessage,
} = require("../controllers/chatController");

// Secure all endpoints in this router with JWT auth verification
router.use(protect);

// POST /api/chats/stream - Stream advisor response via SSE
router.post("/stream", streamMessage);

// POST /api/chats - Send a message and get response
router.post("/", sendMessage);

// GET /api/chats/startup/:startupId - Load chat log for a startup
router.get("/startup/:startupId", getChatHistory);

// DELETE /api/chats/:chatId - Reset conversation history
router.delete("/:chatId", deleteConversation);

module.exports = router;
