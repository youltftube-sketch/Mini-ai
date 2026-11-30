
import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import OpenAI from "openai";

const app = express();
const PORT = process.env.PORT || 3000;
const MODEL = process.env.OPENAI_MODEL || "gpt-5.5";

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "32kb" }));
app.use(express.static("public"));

const limiter = rateLimit({
  windowMs: 60000,
  limit: 20
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    configured: Boolean(process.env.OPENAI_API_KEY),
    model: MODEL
  });
});

app.post("/api/chat", limiter, async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({
        error: "API Key belum dipasang."
      });
    }

    const messages = req.body?.messages;

    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20) {
      return res.status(400).json({
        error: "Format pesan tidak valid."
      });
    }

    const safeMessages = [];

    for (const message of messages) {
      if (
        !message ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" ||
        !message.content.trim() ||
        message.content.length > 6000
      ) {
        return res.status(400).json({
          error: "Isi pesan tidak valid."
        });
      }

      safeMessages.push({
        role: message.role,
        content: message.content.trim()
      });
    }

    if (safeMessages[safeMessages.length - 1].role !== "user") {
      return res.status(400).json({
        error: "Pesan terakhir harus dari pengguna."
      });
    }

    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const response = await client.responses.create({
      model: MODEL,
      instructions: "Kamu adalah Mini AI, asisten yang ramah, pintar, dan membantu. Jawab sesuai bahasa pengguna.",
      input: safeMessages
    });

    res.json({
      reply: response.output_text || "Maaf, tidak ada jawaban."
    });

  } catch (error) {
    console.error("AI Error:", error.message);

    res.status(error.status || 500).json({
      error: error.status === 401
        ? "API Key tidak valid."
        : error.status === 429
        ? "Batas penggunaan API tercapai."
        : "Terjadi kesalahan pada server AI."
    });
  }
});

app.listen(PORT, () => {
  console.log("Mini AI aktif di port " + PORT);
});
