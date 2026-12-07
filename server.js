// Radar Shopee - servidor (Node 18+, sem dependências)
// Uso: SHOPEE_APP_ID=xxx SHOPEE_SECRET=yyy node server.js
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const APP_ID = process.env.SHOPEE_APP_ID;
const SECRET = process.env.SHOPEE_SECRET;
const PORT = process.env.PORT || 3000;
const ACCESS_KEY = process.env.ACCESS_KEY; // senha opcional para só você usar
const ENDPOINT = "https://open-api.affiliate.shopee.com.br/graphql";

if (!APP_ID || !SECRET) {
  console.error("Defina SHOPEE_APP_ID e SHOPEE_SECRET nas variáveis de ambiente.");
  process.exit(1);
}

async function shopee(query) {
  const payload = JSON.stringify({ query });
  const ts = Math.floor(Date.now() / 1000);
  const sig = crypto.createHash("sha256").update(APP_ID + ts + payload + SECRET).digest("hex");
  const r = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `SHA256 Credential=${APP_ID}, Timestamp=${ts}, Signature=${sig}`,
    },
    body: payload,
  });
  return r.json();
}

// sort: 1 relevância, 2 mais vendidos, 3 maior preço, 4 menor preço, 5 maior comissão
async function products({ keyword, sort, page }) {
  const q = `{ productOfferV2(keyword: ${JSON.stringify(keyword || "")}, sortType: ${sort}, page: ${page}, limit: 30) {
    nodes { itemId productName commissionRate commission price sales imageUrl shopName ratingStar productLink offerLink }
    pageInfo { page hasNextPage }
  } }`;
  const j = await shopee(q);
  if (j.errors) throw new Error(j.errors[0].message);
  return j.data.productOfferV2;
}

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript" };

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/api/products") {
    if (ACCESS_KEY && u.searchParams.get("k") !== ACCESS_KEY) {
      res.writeHead(401, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Senha incorreta", auth: true }));
    }
    try {
      const sort = Math.min(5, Math.max(1, parseInt(u.searchParams.get("sort")) || 2));
      const page = Math.max(1, parseInt(u.searchParams.get("page")) || 1);
      const data = await products({ keyword: u.searchParams.get("keyword"), sort, page });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    } catch (e) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }
  const file = path.join(__dirname, "index.html");
  res.writeHead(200, { "Content-Type": types[".html"] });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log("Radar Shopee em http://localhost:" + PORT));
