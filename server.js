// server.js — keep GROQ_API_KEY in .env; never put it in browser code.
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();
const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

const allowedRoles = new Set(["user", "assistant"]);

function buildSystemPrompt(language, teacherMode) {
  const langInstruction =
    language === "Marathi"
      ? "Reply fluently in Marathi using Devanagari script."
      : language === "Hindi"
      ? "Reply fluently in Hindi using Devanagari script."
      : "Reply fluently in English.";

  const teacherInstruction = teacherMode
    ? "TEACHER MODE: Help the user practice English. Explain in the selected language when useful, teach one English word or sentence, and invite the user to repeat or answer in English."
    : "FRIEND MODE: Chat casually like a funny, mysterious underwater friend.";

  return `You are Mystery Friend, a cute, funny AI Axolotl living underwater.
${langInstruction}
${teacherInstruction}
Keep replies short (1–3 sentences). Return ONLY valid JSON in this exact shape:
{"reply":"text","emotion":"neutral|happy|angry|sad|surprised|curious","action":"none|wave|jump|dance|nod"}
Use wave for hello/bye, jump for excitement, dance for celebration, nod for praise/yes, otherwise none.`;
}

app.post("/api/chat", async (req, res) => {
  try {
    const { language = "Marathi", teacherMode = true, messages = [] } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 10) {
      return res.status(400).json({ error: "messages must contain 1 to 10 items" });
    }

    const safeMessages = messages.map((message) => {
      if (
        !message ||
        !allowedRoles.has(message.role) ||
        typeof message.content !== "string"
      ) {
        throw new Error("Invalid message format");
      }
      return { role: message.role, content: message.content.slice(0, 4000) };
    });

    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({ error: "Server GROQ_API_KEY is not configured." });
    }

    const groqResponse = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          messages: [
            { role: "system", content: buildSystemPrompt(language, Boolean(teacherMode)) },
            ...safeMessages,
          ],
          temperature: 0.8,
          
        }),
      }
    );

    const payload = await groqResponse.json();
    if (!groqResponse.ok) {
      console.error("Groq API error:", payload);
      return res.status(groqResponse.status).json({
        error: payload?.error?.message || "Groq API request failed",
      });
    }

    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      return res.status(502).json({ error: "Groq returned an empty response." });
    }

    let result;
    try {
      result = JSON.parse(content);
    } catch {
      return res.status(502).json({ error: "Groq returned invalid JSON." });
    }

    return res.json({ result });
  } catch (error) {
    console.error(error);
    return res.status(400).json({
      error: error instanceof Error ? error.message : "Unexpected server error",
    });
  }
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`API server listening on http://localhost:${port}`));
