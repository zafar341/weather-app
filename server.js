const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

function loadEnv(filePath = path.join(__dirname, ".env")) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
}

loadEnv();

const port = Number(process.env.PORT) || 4173;
const publicDir = __dirname;
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

async function readJson(request) {
  let body = "";
  for await (const chunk of request) body += chunk;
  return JSON.parse(body || "{}");
}

async function geminiAdvice(weather) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY sozlanmagan");
  }

  const prompt = `Quyidagi o‘zbek shahar ob-havo maʼlumotiga qisqa, foydali va xavfsiz tavsiyalar bering.
Shahar: ${weather.city || "nomaʼlum"}
Harorat: ${weather.temperature}°C
Holat: ${weather.condition}
Namlik: ${weather.humidity}%
Shamol: ${weather.wind} km/h
His qilinadi: ${weather.feelsLike}°C
Quyidagi JSON formatida javob bering: {"title":"...", "advice":"...", "clothing":"...", "activity":"..."}`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.6, maxOutputTokens: 350 },
      }),
    }
  );

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Gemini API xatosi: ${response.status} ${detail}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.map(part => part.text).join("") || "";
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Gemini javobi JSON formatida emas");
  return JSON.parse(jsonMatch[0]);
}

const server = http.createServer(async (request, response) => {
  if (request.url === "/api/health") {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY) }));
    return;
  }

  if (request.url === "/api/gemini" && request.method === "POST") {
    try {
      const weather = await readJson(request);
      const advice = await geminiAdvice(weather);
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(advice));
    } catch (error) {
      console.error(error);
      response.writeHead(500, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: error.message }));
    }
    return;
  }

  const pathname = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
  const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = path.resolve(publicDir, relativePath);
  if (!filePath.startsWith(publicDir + path.sep) && filePath !== path.join(publicDir, "index.html")) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500);
      response.end(error.code === "ENOENT" ? "Not found" : "Server error");
      return;
    }
    response.writeHead(200, { "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream" });
    response.end(content);
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Weather app listening on port ${port}`);
});
