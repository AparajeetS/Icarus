/*
 * Icarus Study Mode gateway.
 *
 * Deploy as a Vercel serverless function (or adapt to any Node serverless
 * runtime). Provider credentials stay in environment variables; the browser
 * only knows this gateway URL.
 */
const MAX_IMAGE_CHARS = 3_800_000;
const MAX_CHUNKS = 80;
const MAX_CHUNK_CHARS = 1_500;

function allowedOrigin(req) {
  const configured = process.env.ALLOWED_ORIGIN;
  if (!configured) return "*";
  const origin = req.headers.origin || "";
  return origin === configured ? origin : configured;
}

function send(res, status, body) {
  res.status(status).json(body);
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Server is missing ${name}.`);
  return value;
}

function endpoint(base, path) {
  return `${base.replace(/\/$/, "")}${path}`;
}

async function postJson(url, headers, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || data?.message || `Provider request failed (${response.status}).`;
    throw new Error(message);
  }
  return data;
}

function completionText(data) {
  const content = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text ?? data?.output_text;
  if (Array.isArray(content)) return content.map(part => part?.text || "").join("");
  return String(content || "");
}

function cleanOcr(text) {
  return String(text)
    .replace(/<\|det\|>[^<]*<\|\/det\|>/g, "")
    .replace(/<\|[^|]+\|>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function ocr(image) {
  if (typeof image !== "string" || !image.startsWith("data:image/") || image.length > MAX_IMAGE_CHARS) {
    throw new Error("The page image is missing or too large. Use a smaller PDF or split it into fewer pages.");
  }
  const base = requireEnv("OCR_BASE_URL"); // e.g. https://your-managed-gpu-endpoint/v1
  const apiKey = requireEnv("OCR_API_KEY");
  const data = await postJson(endpoint(base, "/chat/completions"), { authorization: `Bearer ${apiKey}` }, {
    model: process.env.OCR_MODEL || "Unlimited-OCR",
    messages: [{
      role: "user",
      content: [
        { type: "text", text: "<image>document parsing." },
        { type: "image_url", image_url: { url: image } }
      ]
    }],
    temperature: 0,
    stream: false,
    // These are the settings required by Unlimited-OCR's documented SGLang API.
    images_config: { image_mode: "gundam" },
    custom_params: { ngram_size: 35, window_size: 128 }
  });
  const text = cleanOcr(completionText(data));
  if (!text) throw new Error("The OCR provider returned no readable text.");
  return text;
}

function compactChunks(chunks) {
  if (!Array.isArray(chunks)) return [];
  return chunks.slice(0, MAX_CHUNKS).map(chunk => ({
    id: String(chunk?.id || ""),
    page: Number(chunk?.page || 1),
    text: String(chunk?.text || "").replace(/\s+/g, " ").trim().slice(0, MAX_CHUNK_CHARS)
  })).filter(chunk => chunk.id && chunk.text.length >= 40);
}

function parseCardJson(text) {
  const cleaned = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("The card model returned invalid JSON.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

function validateCards(cards, chunks) {
  const sources = new Map(chunks.map(chunk => [chunk.id, chunk]));
  if (!Array.isArray(cards)) return [];
  return cards.slice(0, 30).map((card, index) => {
    const source = sources.get(String(card?.sourceId || ""));
    if (!source) return null;
    const question = String(card?.question || "").trim();
    const answer = String(card?.answer || "").trim();
    if (!question || !answer) return null;
    const requestedQuote = String(card?.sourceQuote || "").replace(/\s+/g, " ").trim();
    const normalizedSource = source.text.replace(/\s+/g, " ");
    // Never let a generated citation masquerade as a source quotation. If the
    // model's proposed quote cannot be found in the retained source text, show
    // the start of the actual source chunk instead.
    const sourceQuote = requestedQuote && normalizedSource.includes(requestedQuote)
      ? requestedQuote
      : normalizedSource.slice(0, 900);
    return {
      id: `card-${index + 1}`,
      question,
      answer,
      sourceId: source.id,
      sourceQuote
    };
  }).filter(Boolean);
}

async function flashcards(title, submittedChunks) {
  const chunks = compactChunks(submittedChunks);
  if (!chunks.length) throw new Error("No readable source chunks were supplied.");
  const base = requireEnv("STUDY_LLM_BASE_URL"); // e.g. https://api.openai.com/v1
  const apiKey = requireEnv("STUDY_LLM_API_KEY");
  const source = chunks.map(chunk => `[${chunk.id} | page ${chunk.page}]\n${chunk.text}`).join("\n\n");
  const prompt = `Create 10–20 high-quality active-recall flashcards from the study material below.\n\nRules:\n- Cover definitions, relationships, mechanisms, derivations, and important exceptions.\n- Do not ask about information outside the source.\n- Each card must cite exactly one sourceId from the bracketed source labels.\n- sourceQuote must be a short verbatim supporting passage from that same source chunk.\n- Keep answers concise but complete.\n- Return JSON only, exactly: {"cards":[{"question":"...","answer":"...","sourceId":"p1-c1","sourceQuote":"..."}]}.\n\nDocument title: ${String(title || "Study material").slice(0, 180)}\n\nSOURCE:\n${source}`;
  const data = await postJson(endpoint(base, "/chat/completions"), { authorization: `Bearer ${apiKey}` }, {
    model: process.env.STUDY_LLM_MODEL || "gpt-5-mini",
    messages: [
      { role: "system", content: "You generate accurate source-grounded study flashcards. Output valid JSON only." },
      { role: "user", content: prompt }
    ],
    temperature: 0.2,
    response_format: { type: "json_object" }
  });
  const parsed = parseCardJson(completionText(data));
  const cards = validateCards(parsed.cards, chunks);
  if (!cards.length) throw new Error("The card model did not return cards with valid source links.");
  return cards;
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", allowedOrigin(req));
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return send(res, 405, { error: "Use POST." });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    if (body.action === "ocr") return send(res, 200, { text: await ocr(body.image) });
    if (body.action === "flashcards") return send(res, 200, { cards: await flashcards(body.title, body.chunks) });
    return send(res, 400, { error: "Unknown study action." });
  } catch (error) {
    console.error("Icarus study gateway error", error);
    return send(res, 500, { error: error.message || "Study service failed." });
  }
};
