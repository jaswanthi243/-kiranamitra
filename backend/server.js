import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

const seed = {
  products: [
    { id: 1, name: "Tata Salt", category: "Grocery", stock: 45, unit: "packets", purchasePrice: 18, price: 22, expiry: "2027-04-20" },
    { id: 2, name: "Amul Milk", category: "Dairy", stock: 8, unit: "packets", purchasePrice: 25, price: 30, expiry: "2026-12-02" },
    { id: 3, name: "Parle-G", category: "Snacks", stock: 32, unit: "packets", purchasePrice: 5, price: 7, expiry: "2027-05-15" },
    { id: 4, name: "Toor Dal", category: "Grocery", stock: 4, unit: "kg", purchasePrice: 110, price: 135, expiry: "2027-06-10" },
    { id: 5, name: "Coca-Cola", category: "Beverages", stock: 24, unit: "bottles", purchasePrice: 32, price: 40, expiry: "2027-02-10" }
  ],
  customers: [
    { id: 1, name: "Ramesh", phone: "9876543210", balance: 250 },
    { id: 2, name: "Suresh", phone: "9876501234", balance: 120 },
    { id: 3, name: "Lakshmi", phone: "9876512345", balance: 0 }
  ],
  bills: [
    { id: 1001, customer: "Walk-in Customer", items: 3, lines: [], total: 145, payment: "Cash", createdAt: new Date().toISOString() },
    { id: 1002, customer: "Ramesh", items: 2, lines: [], total: 250, payment: "Udhaar", createdAt: new Date().toISOString() },
    { id: 1003, customer: "Lakshmi", items: 4, lines: [], total: 320, payment: "UPI", createdAt: new Date().toISOString() }
  ],
  damages: [],
  stockMovements: [],
  lastAction: null
};

function loadDb() {
  if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}
let db = loadDb();
function save() { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
function nextId(items) { return items.reduce((max, x) => Math.max(max, Number(x.id) || 0), 0) + 1; }
function money(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
function findProduct(name) {
  const q = name.toLowerCase().trim();
  return db.products.find(p => p.name.toLowerCase() === q) ||
    db.products.find(p => p.name.toLowerCase().includes(q) || q.includes(p.name.toLowerCase()));
}
function snapshot(action) { db.lastAction = action; }
function adjustStock(product, delta, reason) {
  const before = product.stock;
  if (before + delta < 0) throw new Error(`Only ${before} ${product.unit} of ${product.name} available.`);
  product.stock = money(before + delta);
  db.stockMovements.push({ id: nextId(db.stockMovements), productId: product.id, product: product.name, delta, reason, at: new Date().toISOString() });
  snapshot({ type: "stock", productId: product.id, before, movementId: db.stockMovements.at(-1).id });
}

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "KiranaMitra API" }));
app.get("/api/products", (_req, res) => res.json(db.products));
app.post("/api/products", (req, res) => {
  const { name, category = "Grocery", stock = 0, unit = "pieces", purchasePrice = 0, price = 0, expiry = "" } = req.body;
  if (!name || Number(stock) < 0 || Number(purchasePrice) < 0 || Number(price) < 0) return res.status(400).json({ error: "Enter a name and valid non-negative quantities/prices." });
  const product = { id: nextId(db.products), name: String(name).trim(), category, stock: Number(stock), unit, purchasePrice: Number(purchasePrice), price: Number(price), expiry };
  db.products.push(product); save(); res.status(201).json(product);
});
app.patch("/api/products/:id", (req, res) => {
  const product = db.products.find(p => p.id === Number(req.params.id));
  if (!product) return res.status(404).json({ error: "Product not found." });
  Object.assign(product, req.body, { id: product.id }); save(); res.json(product);
});
app.delete("/api/products/:id", (req, res) => {
  const oldLength = db.products.length;
  db.products = db.products.filter(p => p.id !== Number(req.params.id));
  if (db.products.length === oldLength) return res.status(404).json({ error: "Product not found." });
  save(); res.json({ success: true });
});

app.get("/api/customers", (_req, res) => res.json(db.customers));
app.post("/api/customers", (req, res) => {
  const { name, phone = "" } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: "Customer name is required." });
  const customer = { id: nextId(db.customers), name: name.trim(), phone, balance: 0 };
  db.customers.push(customer); save(); res.status(201).json(customer);
});
app.get("/api/bills", (_req, res) => res.json(db.bills));

function createBill({ customer = "Walk-in Customer", items = [], payment = "Cash" }) {
  if (!Array.isArray(items) || !items.length) throw new Error("Add at least one bill item.");
  const lines = items.map(item => {
    const product = db.products.find(p => p.id === Number(item.productId)) || findProduct(item.name || "");
    const quantity = Number(item.quantity);
    if (!product) throw new Error(`Product "${item.name || "unknown"}" was not found.`);
    if (!Number.isFinite(quantity) || quantity <= 0) throw new Error("Each item needs a quantity greater than zero.");
    if (product.stock < quantity) throw new Error(`Only ${product.stock} ${product.unit} of ${product.name} available.`);
    return { productId: product.id, name: product.name, quantity, unit: product.unit, unitPrice: product.price, lineTotal: money(quantity * product.price) };
  });
  // Validate all lines before changing stock.
  lines.forEach(line => {
    const p = db.products.find(x => x.id === line.productId);
    p.stock = money(p.stock - line.quantity);
  });
  const total = money(lines.reduce((sum, line) => sum + line.lineTotal, 0));
  const bill = { id: nextId(db.bills), customer, items: lines.length, lines, total, payment, createdAt: new Date().toISOString() };
  db.bills.unshift(bill);
  if (payment.toLowerCase() === "udhaar" || payment.toLowerCase() === "credit") {
    let c = db.customers.find(x => x.name.toLowerCase() === customer.toLowerCase());
    if (!c) { c = { id: nextId(db.customers), name: customer, phone: "", balance: 0 }; db.customers.push(c); }
    c.balance = money(c.balance + total);
  }
  snapshot({ type: "bill", billId: bill.id, lines: lines.map(x => ({ productId: x.productId, quantity: x.quantity })) });
  save(); return bill;
}
app.post("/api/bills", (req, res) => {
  try { res.status(201).json(createBill(req.body)); }
  catch (e) { res.status(400).json({ error: e.message }); }
});

app.post("/api/stock/damage", (req, res) => {
  const product = db.products.find(p => p.id === Number(req.body.productId)) || findProduct(req.body.name || "");
  const quantity = Number(req.body.quantity);
  if (!product) return res.status(404).json({ error: "Product not found." });
  if (!(quantity > 0) || quantity > product.stock) return res.status(400).json({ error: "Enter a valid damaged quantity within available stock." });
  const before = product.stock;
  product.stock -= quantity;
  const damage = { id: nextId(db.damages), productId: product.id, product: product.name, quantity, costLoss: money(quantity * product.purchasePrice), reason: req.body.reason || "Damaged", at: new Date().toISOString() };
  db.damages.push(damage);
  db.stockMovements.push({ id: nextId(db.stockMovements), productId: product.id, product: product.name, delta: -quantity, reason: "Damage", at: new Date().toISOString() });
  snapshot({ type: "stock", productId: product.id, before, movementId: db.stockMovements.at(-1).id });
  save(); res.status(201).json({ damage, product });
});
app.get("/api/stock/damages", (_req, res) => {
  res.json(db.damages);
});
app.get("/api/expiry/alerts", (_req, res) => {
  const today = new Date(); today.setHours(0,0,0,0);
  const alerts = db.products.filter(p => p.expiry).map(p => {
    const expiry = new Date(`${p.expiry}T00:00:00`);
    const daysLeft = Math.ceil((expiry - today) / 86400000);
    return { ...p, daysLeft };
  }).filter(p => p.daysLeft <= 15 && p.daysLeft >= 0);
  res.json(alerts);
});

app.get("/api/reports/monthly", (req, res) => {
  const now = new Date();
  const month = Number(req.query.month || now.getMonth() + 1);
  const year = Number(req.query.year || now.getFullYear());
  const inMonth = value => { const d = new Date(value); return d.getMonth() + 1 === month && d.getFullYear() === year; };
  const bills = db.bills.filter(b => inMonth(b.createdAt));
  const sales = money(bills.reduce((s, b) => s + b.total, 0));
  const costOfGoods = money(bills.reduce((s, b) => s + (b.lines || []).reduce((t, line) => {
    const p = db.products.find(x => x.id === line.productId);
    return t + line.quantity * (p?.purchasePrice ?? line.unitPrice);
  }, 0), 0));
  const damageLoss = money(db.damages.filter(d => inMonth(d.at)).reduce((s, d) => s + d.costLoss, 0));
  const udhaarOutstanding = money(db.customers.reduce((s, c) => s + c.balance, 0));
  const profit = money(sales - costOfGoods - damageLoss);
  res.json({ month, year, sales, costOfGoods, damageLoss, udhaarOutstanding, profit, bills: bills.length,
    note: "Prototype estimate: udhaar outstanding is shown separately and is not subtracted from profit because it is already included in sales." });
});

function parseQuantity(text) {
  const t = text.toLowerCase();
  const m = t.match(/(\d+(?:\.\d+)?)\s*(kg|kilo|kilos|g|gm|gram|grams|packet|packets|pkt|pav|pavu|dabba|bottle|bottles|litre|liter|l)?/i);
  if (!m) return null;
  let quantity = Number(m[1]), unit = (m[2] || "").toLowerCase();
  if (["g","gm","gram","grams"].includes(unit)) quantity /= 1000;
  if (["pav","pavu"].includes(unit)) quantity *= 0.25;
  if (["kilo","kilos"].includes(unit)) unit = "kg";
  return { quantity, spokenUnit: unit };
}

function normalizeVoiceCommand(transcript) {
  let text = String(transcript || "")
    .trim()
    .toLowerCase()
    .replace(/[.?!।]+$/, "");

  const commands = {
    "స్టాక్ చూపించు": "show stock",
    "స్టాక్ చూపించండి": "show stock",
    "stock chupinchu": "show stock",
    "స్టాక్ ఎంత ఉంది": "show stock",
    "స్టాక్ ఎంత ఉంది": "show stock",
    "stock choo pinchu": "show stock",
"stock choopinchu": "show stock",
"stock chupinchu": "show stock",
"stock chu pinchu": "show stock",
"stock choopinchandi": "show stock",

    "అమ్మకాలు చూపించు": "show sales",
    "సేల్స్ చూపించు": "show sales",
    "sales chupinchu": "show sales",

    "లాభం చూపించు": "show profit",
    "లాభం ఎంత": "show profit",
    "ఈ నెల లాభం ఎంత": "show profit",
    "ee month profit entha": "show profit",

    "स्टॉक दिखाओ": "show stock",
    "stock dikhao": "show stock",
    "स्टॉक कितना है": "show stock",

    "बिक्री दिखाओ": "show sales",
    "सेल्स दिखाओ": "show sales",
    "sales dikhao": "show sales",

    "मुनाफा दिखाओ": "show profit",
    "मुनाफा कितना है": "show profit",
    "is mahine kitna profit hua": "show profit"
  };

  return commands[text] || text;
}

function processVoice(command) {
  const text = String(command || "").trim();
  const lower = text.toLowerCase();
  if (!text) throw new Error("No speech transcript received.");

  if (/profit|loss|entha|kitna.*kam|mahine.*hisab/.test(lower)) {
    const now = new Date(); const month = now.getMonth()+1; const year = now.getFullYear();
    const bills = db.bills.filter(b => { const d = new Date(b.createdAt); return d.getMonth()+1===month && d.getFullYear()===year; });
    const sales = money(bills.reduce((s,b)=>s+b.total,0));
    const cogs = money(bills.reduce((s,b)=>s+(b.lines||[]).reduce((t,l)=>t+l.quantity*(db.products.find(p=>p.id===l.productId)?.purchasePrice ?? l.unitPrice),0),0));
    const damageLoss = money(db.damages.filter(d => { const x=new Date(d.at); return x.getMonth()+1===month && x.getFullYear()===year; }).reduce((s,d)=>s+d.costLoss,0));
    const profit = money(sales-cogs-damageLoss);
    return { intent:"profit_loss", data:{ sales, costOfGoods:cogs, damageLoss, udhaarOutstanding:db.customers.reduce((s,c)=>s+c.balance,0), profit }, reply:`This month's estimated profit is ₹${profit}. Sales ₹${sales}, damaged stock loss ₹${damageLoss}.` };
  }
  if (/show stock|stock.*entha|inventory|stock status/.test(lower)) {
    const count = db.products.reduce((s,p)=>s+p.stock,0);
    return { intent:"stock_summary", data:{ products:db.products.length,totalUnits:count }, reply:`You have ${db.products.length} products and ${count} total units in stock.` };
  }
  if (/show sales|total sales/.test(lower)) {
    const total = db.bills.reduce((s,b)=>s+b.total,0);
    return { intent:"sales_summary", data:{ sales:money(total) }, reply:`Recorded sales are ₹${money(total)}.` };
  }
  const damageMatch = lower.match(/(\d+(?:\.\d+)?)\s+(.+?)\s+(?:leaked|damaged|spoilt|spoiled|broken)/i);
  if (damageMatch) {
    const quantity = Number(damageMatch[1]);
    const product = findProduct(damageMatch[2].replace(/\b(packets?|kg|kilo|dabba)\b/g,"").trim()) || findProduct(damageMatch[2]);
    if (!product) throw new Error("I could not identify the damaged product. Please repeat the product name.");
    if (quantity > product.stock) throw new Error(`Only ${product.stock} ${product.unit} are in stock. Please confirm the quantity.`);
    const before = product.stock; product.stock -= quantity;
    const damage = { id:nextId(db.damages),productId:product.id,product:product.name,quantity,costLoss:money(quantity*product.purchasePrice),reason:"Voice reported damage",at:new Date().toISOString() };
    db.damages.push(damage); snapshot({type:"stock",productId:product.id,before});
    save(); return { intent:"damage",data:{damage,product},reply:`Recorded ${quantity} damaged ${product.name}.` };
  }
  const soldMatch = lower.match(/(\d+(?:\.\d+)?)\s+(.+?)\s+(?:sold|sell|add bill)/i);
  if (soldMatch) {
    const quantity = Number(soldMatch[1]);
    const product = findProduct(soldMatch[2]);
    if (!product) throw new Error("Product not found. Please check the product name.");
    const bill = createBill({ customer:"Walk-in Customer",items:[{productId:product.id,quantity}],payment:"Cash" });
    return { intent:"bill_created",data:{bill},reply:`Bill created for ₹${bill.total}.` };
  }
  const outMatch = lower.match(/(.+?)\s+(?:out of stock|finished|over| అయిపోయింది)/i);
  if (outMatch) {
    const product = findProduct(outMatch[1].replace(/\b(atta|dabba)\b/g,"").trim()) || findProduct(outMatch[1]);
    if (!product) throw new Error("I could not identify that product.");
    const before = product.stock; product.stock = 0; snapshot({type:"stock",productId:product.id,before}); save();
    return {intent:"stock_depleted",data:{product},reply:`Marked ${product.name} as out of stock.`};
  }
  return { intent:"needs_clarification", data:{ transcript:text }, reply:"I heard you, but I need one detail. Please repeat the product and quantity clearly." };
}
app.post("/api/voice/process", (req,res) => {
  try {const result = processVoice(
  normalizeVoiceCommand(req.body.transcript)
);  res.json(result); }
  catch(e) { res.status(400).json({error:e.message,needsClarification:true}); }
});
app.post("/api/undo", (_req,res) => {
  const action = db.lastAction;
  if (!action) return res.status(400).json({error:"There is no action to undo."});
  if (action.type === "stock") {
    const product = db.products.find(p=>p.id===action.productId);
    if (product) product.stock = action.before;
    if (action.movementId) db.stockMovements = db.stockMovements.filter(m=>m.id!==action.movementId);
  } else if (action.type === "bill") {
    const index=db.bills.findIndex(b=>b.id===action.billId);
    if(index>=0) {
      const bill=db.bills[index];
      bill.lines.forEach(line=>{ const p=db.products.find(x=>x.id===line.productId); if(p)p.stock+=line.quantity; });
      if(bill.payment.toLowerCase()==="udhaar") { const c=db.customers.find(x=>x.name.toLowerCase()===bill.customer.toLowerCase()); if(c)c.balance=Math.max(0,c.balance-bill.total); }
      db.bills.splice(index,1);
    }
  }
  db.lastAction=null; save(); res.json({success:true,message:"Last action undone."});
});

app.use((err,_req,res,_next)=>{ console.error(err); res.status(500).json({error:"Internal server error."}); });
const PORT=process.env.PORT || 5000;
app.listen(PORT,()=>console.log(`KiranaMitra API running at http://localhost:${PORT}`));
