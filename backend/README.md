# KiranaMitra backend

Node.js + Express REST API for the supplied React/Vite frontend.

## Requirements
- Node.js 18 or newer (Node 20 LTS recommended)
- npm

## Start the backend
Open a terminal in the `backend` directory:

```bash
npm install
cp .env.example .env
npm run dev
```

On Windows Command Prompt, use `copy .env.example .env` instead of `cp`.
The API runs at `http://localhost:5000`. Check `http://localhost:5000/api/health`.

The JSON database is created automatically at `backend/data/db.json`. Back it up before deleting or editing it. To reset demo data, stop the server and delete `data/db.json`; it will be recreated on next start.

## API routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET, POST | `/api/products` | List/create products |
| PATCH, DELETE | `/api/products/:id` | Update/delete product |
| GET, POST | `/api/customers` | List/create customers |
| GET | `/api/bills` | List bills |
| POST | `/api/bills` | Create a bill and reduce stock |
| POST | `/api/stock/damage` | Record damaged stock and cost loss |
| GET | `/api/stock/reorder` | Low-stock reorder list |
| GET | `/api/expiry/alerts` | Products expiring in 15 days |
| GET | `/api/reports/monthly` | Monthly sales, costs, damage and profit estimate |
| POST | `/api/voice/process` | Process a browser-generated speech transcript |
| POST | `/api/undo` | Undo the last supported stock/bill action |

### Example requests

Create a bill:
```json
{
  "customer": "Ramesh",
  "payment": "Udhaar",
  "items": [
    { "name": "Toor Dal", "quantity": 2 },
    { "name": "Amul Milk", "quantity": 1 }
  ]
}
```

Process voice transcript:
```json
{ "transcript": "2 Tata Salt sold" }
```

Record damaged stock:
```json
{ "name": "Amul Milk", "quantity": 2, "reason": "Packets leaked" }
```

## Connect the existing React frontend

The current uploaded frontend still uses local React state and demo records. Starting this API does not automatically connect it. Add a small API helper in `frontend/src/api.js`:

```js
const API = "http://localhost:5000/api";

export async function apiGet(path) {
  const response = await fetch(`${API}${path}`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "API request failed");
  return data;
}

export async function apiPost(path, body) {
  const response = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "API request failed");
  return data;
}
```

For example, inside the existing `startListening()` recognition `onresult` callback, replace the local-only `processVoiceCommand(command)` call with:

```js
const result = await apiPost("/voice/process", { transcript: command });
setVoiceText(command);
setVoiceMessage(result.reply);
speak(result.reply);

// Refresh inventory after a voice command:
const latestProducts = await apiGet("/products");
setProducts(latestProducts);
```

Because `onresult` is an event callback, declare it `async` before using `await`. Import `apiGet` and `apiPost` from `./api`. Also load products/customers/bills from the API when the React app starts, and replace local add/edit/bill handlers with the matching API calls. Do not keep both local and API writes for the same operation.

## Important prototype limitations

- The `/api/voice/process` endpoint receives text; it does not perform speech-to-text itself. Your existing browser Speech Recognition produces the transcript.
- The included command parser is a starter parser for a few English/product-name patterns. It is not reliable Telugu/Hindi-English code-switching NLP and does not separate overlapping customers' voices.
- For the real KiranaMitra use case, integrate a multilingual speech service, ask for confirmation when product/quantity is uncertain, and only commit a bill after the shopkeeper confirms it.
- Monthly profit is an estimate. The API shows outstanding udhaar separately and calculates profit from recorded sales, cost of goods sold and damaged stock. It does not subtract all outstanding credit from profit, because credit sales are already part of sales. A production accounting model should distinguish cash received, credit sales, credit collections, expenses, stock batches and expiry losses.
- JSON-file storage is suitable for a local demo only. Use a database such as PostgreSQL for multiple shops, concurrent users, backups and production deployment.
