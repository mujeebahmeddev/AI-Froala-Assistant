// server.js
// Express backend for local dev (keep .env private)
// Tweak model and system message in the routerBody below.

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

const HF_TOKEN = process.env.HUGGING_FACE_TOKEN;
if (!HF_TOKEN)
  console.warn("⚠️ Missing HUGGING_FACE_TOKEN in .env (add your token)");

/**
 * Tweak points:
 * - Change model: edit routerBody.model
 * - Change assistant persona and length: edit routerBody.messages[0].content (system message)
 * - If model does not support router, fallback directUrl will be used (gpt2 shown as reliable fallback)
 */

function extractFromData(data, text) {
  try {
    if (!data && typeof text === "string") return text;
    let g = null;
    g = g || data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text;
    g = g || data?.generated_text;
    if (!g && Array.isArray(data?.generations))
      g = data.generations[0]?.text || data.generations[0]?.generated_text;
    if (!g && Array.isArray(data?.outputs))
      g = data.outputs[0]?.generated_text || data.outputs[0]?.text;
    if (!g && Array.isArray(data) && data[0])
      g =
        data[0].generated_text ||
        data[0].text ||
        (typeof data[0] === "string" ? data[0] : null);
    if (!g && typeof text === "string") g = text;
    return g || null;
  } catch (e) {
    return null;
  }
}

app.post("/generate", async (req, res) => {
  try {
    const { prompt } = req.body || {};
    if (!prompt || !String(prompt).trim())
      return res.status(400).json({ error: "Prompt required" });

    const routerUrl = "https://router.huggingface.co/v1/chat/completions";

    // -------------------- TWEAK THIS (model + "system" message) --------------------
    const routerBody = {
      model: "deepseek-ai/DeepSeek-V3-0324", // <-- change the model name here if needed
      messages: [
        // system message controls tone, verbosity, and persona of the assistant
        {
          role: "system",
          content:
            "You are a restrained writing assistant. Produce concise, neutral prose in 2-3 sentences. Do not introduce yourself or refer to being an AI.",
        },
        { role: "user", content: prompt },
      ],
      max_tokens: 220,
    };
    // ------------------------------------------------------------------------------

    // Call router (chat/completions)
    const routerResp = await fetch(routerUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${HF_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(routerBody),
    });

    const routerText = await routerResp.text();
    let routerData = null;
    try {
      routerData = JSON.parse(routerText);
    } catch (e) {
      routerData = null;
    }

    let generated = extractFromData(routerData, routerText);

    // Fallback: direct model inference on a public model (gpt2)
    if (!generated) {
      const directUrl = "https://api-inference.huggingface.co/models/gpt2"; // fallback model
      const directResp = await fetch(directUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${HF_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ inputs: prompt }),
      });
      const directText = await directResp.text();
      let directData = null;
      try {
        directData = JSON.parse(directText);
      } catch (e) {
        directData = null;
      }
      generated = extractFromData(directData, directText);
    }

    if (!generated)
      return res.status(502).json({ error: "No generative field from HF" });

    generated = String(generated).trim();
    return res.json({ generatedText: generated });
  } catch (err) {
    console.error("Generate error", err);
    return res.status(500).json({ error: err.message || String(err) });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () =>
  console.log(`✅ Server running at http://127.0.0.1:${port}`)
);
