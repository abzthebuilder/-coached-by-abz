// A stand-in for Open Food Facts so tests are repeatable (the real one rate-limits searches),
// and for the Claude API's /v1/messages so food photo tests don't need a real key.
// Start: node tests/e2e/off-stub.mjs 4010   then run the app with OFF_BASE_URL=http://localhost:4010
// and ANTHROPIC_BASE_URL=http://localhost:4010 ANTHROPIC_API_KEY=test-key
import http from "node:http";

// What the stub "sees" in a photo. The note the client types steers it, so tests can try each case.
const per100 = (kcal, protein, carbs, fat, fibre, sugar, saturatedFat, salt) => ({ kcal, protein, carbs, fat, fibre, sugar, saturatedFat, salt });
function claudeAnswer(note) {
  if (/not food/i.test(note)) return { isFood: false, items: [], note: "That looks like a shoe." };
  return {
    isFood: true,
    items: [
      { name: "Oats", matchKey: "oats", amount: 50, unit: "g", confidence: "high", per100: per100(380, 13, 58, 7, 10, 1.2, 1.3, 0.02) },
      { name: "Semi-skimmed milk", matchKey: "milk-semi", amount: 200, unit: "ml", confidence: "medium", per100: per100(47, 3.5, 4.8, 1.7, 0, 4.8, 1.1, 0.1) },
      { name: "Honey drizzle", matchKey: null, amount: 15, unit: "g", confidence: "low", per100: per100(320, 0.4, 80, 0, 0.2, 80, 0, 0.01) },
    ],
    note: /oil/i.test(note) ? "I added the oil you mentioned." : null,
  };
}
let lastClaude = null;

/** Width and height from a JPEG's frame header. */
function jpegSize(buf) {
  let i = 2;
  while (i + 9 < buf.length && buf[i] === 0xff) {
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

function readBody(req) {
  return new Promise((ok) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")));
  });
}

async function claude(req, res) {
  const body = JSON.parse(await readBody(req));
  const content = body.messages?.[0]?.content ?? [];
  const image = content.find((b) => b.type === "image");
  const note = (content.find((b) => b.type === "text")?.text ?? "").match(/<note>([\s\S]*)<\/note>/)?.[1] ?? "";
  lastClaude = {
    apiKey: req.headers["x-api-key"] ?? req.headers.authorization?.replace(/^Bearer /, "") ?? null,
    betas: String(req.headers["anthropic-beta"] ?? "").split(",").filter(Boolean),
    model: body.model,
    fallbacks: body.fallbacks ?? null,
    effort: body.output_config?.effort ?? null,
    format: body.output_config?.format?.type ?? null,
    systemCached: body.system?.[0]?.cache_control?.type === "ephemeral",
    systemListsOats: /\noats: Porridge oats/.test(body.system?.[0]?.text ?? ""),
    mediaType: image?.source?.media_type ?? null,
    imageIsJpeg: (image?.source?.data ?? "").startsWith("/9j/"),
    imageSize: jpegSize(Buffer.from(image?.source?.data ?? "", "base64")),
    note,
  };
  res.writeHead(/fail/i.test(note) ? 529 : 200, { "Content-Type": "application/json" });
  if (/fail/i.test(note)) return res.end(JSON.stringify({ type: "error", error: { type: "overloaded_error", message: "Overloaded" } }));
  res.end(
    JSON.stringify({
      id: "msg_stub",
      type: "message",
      role: "assistant",
      model: body.model,
      content: [{ type: "text", text: JSON.stringify(claudeAnswer(note)) }],
      stop_reason: "end_turn",
      stop_sequence: null,
      usage: { input_tokens: 1500, output_tokens: 400, cache_read_input_tokens: 1200, cache_creation_input_tokens: 0 },
    }),
  );
}

export const PRODUCTS = {
  "5000000000012": {
    code: "5000000000012",
    product_name: "Greek Style Yogurt",
    brands: "Testbrand",
    quantity: "500 g",
    serving_quantity: 150,
    serving_size: "1 pot (150 g)",
    nutriments: { "energy-kcal_100g": 60, proteins_100g: 10, carbohydrates_100g: 4, fat_100g: 0.5 },
  },
  "5000000000036": {
    code: "5000000000036",
    product_name: "Busy Day Oat Bar",
    brands: ["xx:oatco"],
    quantity: "45 g",
    serving_quantity: 45,
    serving_size: "1 bar (45 g)",
    nutriments: { "energy-kcal_100g": 400, proteins_100g: 10, carbohydrates_100g: 60, fat_100g: 12 },
  },
  "5000000000029": {
    code: "5000000000029",
    product_name: "Chocolate Protein Bar",
    brands: "Barbrand",
    quantity: "60 g",
    serving_quantity: 60,
    serving_size: "1 bar (60 g)",
    nutriments: { "energy-kcal_100g": 350, proteins_100g: 30, carbohydrates_100g: 35, fat_100g: 9 },
  },
};

const port = Number(process.argv[2] || 4010);
http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    const json = (code, body) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (req.method === "POST" && url.pathname === "/v1/messages") return claude(req, res);
    if (url.pathname === "/__last-claude") return json(200, lastClaude ?? {});
    if (url.pathname === "/cgi/search.pl") {
      const q = (url.searchParams.get("search_terms") || "").toLowerCase();
      if (q.includes("busy")) {
        res.writeHead(503, { "Content-Type": "text/html" });
        return res.end("<html>Page temporarily unavailable</html>");
      }
      const products = Object.values(PRODUCTS).filter((p) => `${p.product_name} ${p.brands}`.toLowerCase().includes(q.split(" ")[0]));
      return json(200, { count: products.length, products });
    }
    if (url.pathname === "/search") {
      const q = (url.searchParams.get("q") || "").toLowerCase().split(" ")[0];
      const hits = Object.values(PRODUCTS).filter((p) => p.product_name.toLowerCase().includes(q));
      return json(200, { hits, count: hits.length });
    }
    const m = url.pathname.match(/^\/api\/v2\/product\/(\d+)$/);
    if (m) return PRODUCTS[m[1]] ? json(200, { status: 1, product: PRODUCTS[m[1]] }) : json(404, { status: 0, status_verbose: "product not found" });
    json(404, {});
  })
  .listen(port, () => console.log(`OFF stub on ${port}`));
