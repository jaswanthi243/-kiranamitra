
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  Mic,
  Package,
  CalendarClock,
  Users,
  BarChart3,
  Plus,
  Search,
  Bell,
  Menu,
  X,
  TrendingUp,
  IndianRupee,
  ShoppingBag,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  Undo2,
  CheckCircle2,
  Mic2,
  Volume2,
} from "lucide-react";
import "./App.css";

const navItems = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Voice Billing", icon: Mic },
  { name: "Inventory", icon: Package },
  { name: "Damaged Products", icon: AlertTriangle },
  { name: "Expiry Alerts", icon: CalendarClock },
  { name: "Customers", icon: Users },
  { name: "Reports", icon: BarChart3 },
];

function money(value) {
  return "₹" + Number(value || 0).toLocaleString("en-IN");
}

function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [products, setProducts] = useState([]);
  const [damages, setDamages] = useState([]);
const [damageError, setDamageError] = useState("");
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState("");
  const recorderRef = useRef(null);
  const recognitionRef = useRef(null);
  const [voiceMode, setVoiceMode] = useState("browser");
  const [voiceText, setVoiceText] = useState("");
  const [voiceMessage, setVoiceMessage] = useState(
    "Tap the microphone and try a sample command."
  );
  const [lastChange, setLastChange] = useState(null);
  const [bills, setBills] = useState([]);

  const [productForm, setProductForm] = useState({
    name: "",
    category: "Grocery",
    quantity: "",
    unit: "pieces",
    purchasePrice: "",
    sellingPrice: "",
    expiry: "",
  });

  const [customerForm, setCustomerForm] = useState({
    name: "",
    phone: "",
  });

  const [report, setReport] = useState(null);
  const [expiring, setExpiring] = useState([]);
  const [apiError, setApiError] = useState("");
  async function api(path, method = "GET", body) {
    const res = await fetch(`/api${path}`, {
      method, headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  }
  async function refreshData() {
    try {
      const [p,c,b,e,r] = await Promise.all([
        api("/products"), api("/customers"), api("/bills"),
        api("/expiry/alerts"), api("/reports/monthly")
      ]);
      setProducts(p); setCustomers(c); setBills(b); setExpiring(e); setReport(r);
      setApiError("");
    } catch (e) { setApiError("Could not load backend data: " + e.message); }
  }
  useEffect(() => { refreshData(); }, []);

  const totalStock = products.reduce((sum, p) => sum + Number(p.stock), 0);
  const stockValue = products.reduce(
    (sum, p) => sum + Number(p.stock) * Number(p.purchasePrice),
    0
  );
  const lowStock = products.filter((p) => p.stock <= 10);
  const totalSales = bills.reduce((sum, bill) => sum + bill.total, 0);
  const totalUdhaar = customers.reduce((sum, c) => sum + c.balance, 0);

  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  function updateProductForm(e) {
    setProductForm({ ...productForm, [e.target.name]: e.target.value });
  }

  async function addProduct(e) {
    e.preventDefault();

    const quantity = Number(productForm.quantity);
    const purchasePrice = Number(productForm.purchasePrice);
    const sellingPrice = Number(productForm.sellingPrice);

    if (
      !productForm.name.trim() ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(purchasePrice) ||
      purchasePrice < 0 ||
      !Number.isFinite(sellingPrice) ||
      sellingPrice < 0
    ) {
      alert("Please enter a product name, valid quantity and valid prices.");
      return;
    }

    const newProduct = {
      name: productForm.name.trim(),
      category: productForm.category,
      stock: quantity,
      unit: productForm.unit,
      purchasePrice,
      price: sellingPrice,
      expiry: productForm.expiry,
    };

    try { await api("/products", "POST", newProduct); await refreshData(); }
    catch (e) { alert(e.message); return; }
    setProductForm({
      name: "",
      category: "Grocery",
      quantity: "",
      unit: "pieces",
      purchasePrice: "",
      sellingPrice: "",
      expiry: "",
    });
    setShowAddProduct(false);
  }

  async function addCustomer(e) {
    e.preventDefault();
    try { await api("/customers", "POST", customerForm); await refreshData();
      setCustomerForm({name:"",phone:""}); setShowAddCustomer(false);
    } catch(e) { alert(e.message); }
  }

  async function changeStock(productId, amount) {
    const product = products.find(p => p.id === productId);
    if (!product || product.stock + amount < 0) return alert("Not enough stock.");
    try { await api(`/products/${productId}`, "PATCH", {stock: product.stock + amount});
      setLastChange({productId, previousStock:product.stock}); await refreshData();
    } catch(e) { alert(e.message); }
  }

  async function undoStockChange() {
    if (!lastChange) return;
    try { await api(`/products/${lastChange.productId}`, "PATCH", {stock:lastChange.previousStock});
      setLastChange(null); await refreshData();
    } catch(e) { alert(e.message); }
  }

  async function deleteProduct(productId) {
    if (!window.confirm("Delete this product?")) return;
    try { await api(`/products/${productId}`, "DELETE"); setLastChange(null); await refreshData(); }
    catch(e) { alert(e.message); }
  }

  function speak(text) {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const message = new SpeechSynthesisUtterance(text);
      message.lang = "en-IN";
      window.speechSynthesis.speak(message);
    }
  }

  async function processVoiceCommand(command) {
    setVoiceText(command);
    try { const result = await api("/voice/process", "POST", {transcript:command});
      setVoiceMessage(result.reply); speak(result.reply); setLastChange(null); await refreshData();
    } catch(e) { setVoiceMessage(e.message); speak(e.message); }
  }

  function startListening() {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    if (voiceBusy) return;
    if (voiceMode === "whisper") return startWhisper();
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceMode("whisper");
      setVoiceMessage("Browser recognition unavailable. Press Start speaking to use Whisper.");
      return;
    }
    window.speechSynthesis?.cancel();
    const recognition = new Recognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    let received = false;
    let failed = false;
    recognitionRef.current = recognition;
    setVoiceText("");
    setVoiceLanguage("");
    setListening(true);
    setVoiceMessage("Listening... Speak your command.");
    recognition.onresult = (event) => {
      received = true;
      setVoiceText(event.results[0][0].transcript);
      setVoiceLanguage("en-IN");
      setVoiceMessage("Review the text and confirm your command.");
    };
    recognition.onerror = (event) => {
      failed = true;
      setVoiceMode("whisper");
      setVoiceMessage("Browser recognition: " + event.error + ". Press Start speaking to retry with Whisper.");
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
      if (!received && !failed) setVoiceMessage("No speech detected. Try again or select Whisper.");
    };
    try { recognition.start(); }
    catch (error) {
      recognitionRef.current = null;
      setListening(false);
      setVoiceMode("whisper");
      setVoiceMessage("Browser recognition unavailable. Press Start speaking to retry with Whisper.");
    }
  }

  async function startWhisper() {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
      return;
    }
    if (voiceBusy) return;
    setVoiceBusy(true);
    let stream;
    try {
      window.speechSynthesis?.cancel();
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true }
      });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        recorderRef.current = null;
        setListening(false);
        setVoiceBusy(true);
        setVoiceMessage("Transcribing with Whisper...");
        try {
          const audio = new Blob(chunks, { type: recorder.mimeType });
          const form = new FormData();
          form.append("file", audio, "recording.webm");
          const response = await fetch(`${import.meta.env.VITE_WHISPER_URL || "https://kiranamitra-voice1.onrender.com"}/transcribe`, {
            method: "POST", body: form, signal: AbortSignal.timeout(120000)
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.detail || "Transcription failed");
          setVoiceText(result.text || "");
          setVoiceLanguage(result.language || "");
          setVoiceMessage(result.text ? "Review the text and confirm your command." : "No speech detected. Please try again.");
        } catch (error) {
          setVoiceMessage("Whisper error: " + error.message);
        } finally { setVoiceBusy(false); }
      };
      recorder.start();
      setVoiceText("");
      setVoiceLanguage("");
      setListening(true);
      setVoiceMessage("Recording... Speak, then press Stop recording.");
    } catch (error) {
      stream?.getTracks().forEach(track => track.stop());
      setVoiceMessage("Microphone error: " + error.message);
    } finally { setVoiceBusy(false); }
  }

  async function confirmVoiceCommand() {
    if (!voiceText.trim() || voiceBusy || listening) return;
    setVoiceBusy(true);
    try { await processVoiceCommand(voiceText.trim()); }
    finally { setVoiceBusy(false); }
  }

  async function addDemoBill() {
    const product = products.find(p => p.stock >= 1);
    if (!product) return alert("No stock available.");
    try { await api("/bills", "POST", {customer:"Walk-in Customer", items:[{productId:product.id,quantity:1}],payment:"Cash"});
      setLastChange(null); await refreshData();
    } catch(e) { alert(e.message); }
  }

  function renderOverview() {
    return (
      <>
        <div className="welcome-row">
          <div>
            <p className="eyebrow">{new Date().toLocaleDateString("en-IN", {weekday:"long", day:"numeric", month:"long", year:"numeric"}).toUpperCase()}</p>
            <h1>Good morning, Shopkeeper 👋</h1>
            <p className="muted">
              Here's what's happening in your store today.
            </p>
          </div>
          <button className="primary-btn" onClick={() => setActivePage("Voice Billing")}>
            <Mic size={17} /> Start voice billing
          </button>
        </div>

        <div className="stats-grid">
          <StatCard
            title="Recorded Sales"
            value={money(totalSales)}
            note="From backend bills"
            icon={IndianRupee}
            
            positive
          />
          <StatCard
            title="Total Products"
            value={products.length}
            note={`${totalStock} total units in stock`}
            icon={Package}
            trend="Inventory"
          />
          <StatCard
            title="Stock Purchase Value"
            value={money(stockValue)}
            note="Based on purchase prices"
            icon={ShoppingBag}
            trend="Stock value"
          />
          <StatCard
            title="Pending Udhaar"
            value={money(totalUdhaar)}
            note={`${customers.length} customers`}
            icon={Users}
            trend="Receivables"
          />
        </div>

        <div className="content-grid">
          <section className="panel sales-panel">
            <div className="panel-heading">
              <div>
                <h2>Recent Bills</h2>
                <p className="muted">Latest transactions in your shop</p>
              </div>
              <button className="text-btn" onClick={() => setActivePage("Reports")}>
                View reports <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Bill ID</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th>Amount</th>
                    <th>Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.slice(0, 5).map((bill) => (
                    <tr key={bill.id}>
                      <td className="bill-id">#{String(bill.id).slice(-4)}</td>
                      <td>{bill.customer}</td>
                      <td>{bill.items}</td>
                      <td className="amount">{money(bill.total)}</td>
                      <td>
                        <span className={`status-pill ${bill.payment.toLowerCase()}`}>
                          {bill.payment}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel alerts-panel">
            <div className="panel-heading">
              <div>
                <h2>Stock Alerts</h2>
                <p className="muted">Products that need attention</p>
              </div>
              <span className="alert-count">{lowStock.length}</span>
            </div>

            {lowStock.length === 0 ? (
              <p className="muted">All products have sufficient stock.</p>
            ) : (
              lowStock.map((product) => (
                <div className="alert-item" key={product.id}>
                  <div className="alert-icon">
                    <AlertTriangle size={17} />
                  </div>
                  <div className="alert-info">
                    <strong>{product.name}</strong>
                    <span>{product.stock} {product.unit} remaining</span>
                  </div>
                  <span className="low-label">Low</span>
                </div>
              ))
            )}

            <button className="secondary-btn full-btn" onClick={() => setActivePage("Inventory")}>
              Manage inventory
            </button>
          </section>
        </div>

        <section className="voice-banner">
          <div className="voice-banner-icon"><Mic2 size={25} /></div>
          <div>
            <h2>Your shop, your voice.</h2>
            <p>Manage billing and stock hands-free with KiranaMitra.</p>
          </div>
          <button className="voice-banner-btn" onClick={() => setActivePage("Voice Billing")}>
            Try voice assistant <ArrowUpRight size={16} />
          </button>
        </section>
      </>
    );
  }

  function renderVoiceBilling() {
    return (
      <>
        <PageHeading
          title="Voice Billing"
          subtitle="Talk naturally. KiranaMitra helps manage your shop."
        />

        <section className="voice-workspace panel">
          <div className="voice-orb">
            <div className={`orb-inner ${listening ? "listening" : ""}`}>
              <Mic size={38} />
            </div>
          </div>
          <p className="eyebrow centered">VOICE ASSISTANT</p>
          <h2 className="centered">
            {listening ? "I'm listening..." : "How can I help you?"}
          </h2>
          <p className="muted centered">
            Tap the microphone and speak a command.
          </p>
          <div className="sample-commands">
            <button disabled={listening || voiceBusy} aria-pressed={voiceMode === "browser"} onClick={() => setVoiceMode("browser")}>Browser (Fast){voiceMode === "browser" ? " ✓" : ""}</button>
            <button disabled={listening || voiceBusy} aria-pressed={voiceMode === "whisper"} onClick={() => setVoiceMode("whisper")}>Whisper AI{voiceMode === "whisper" ? " ✓" : ""}</button>
          </div>
          <button
            className={`mic-button ${listening ? "mic-active" : ""}`}
            onClick={startListening}
            disabled={voiceBusy}
          >
            <Mic size={20} /> {listening ? "Stop recording" : voiceBusy ? "Please wait..." : "Start speaking"}
          </button>

          <div className="voice-result">
            <span className="result-label">RECOGNIZED TEXT</span>
            <textarea className="whisper-transcript" value={voiceText}
              onChange={e => setVoiceText(e.target.value)}
              disabled={listening || voiceBusy}
              placeholder="Speak or type your command here..." rows={3} />
            {voiceLanguage && <p className="muted">Detected language: {voiceLanguage}</p>}
            <button className="primary-btn" onClick={confirmVoiceCommand}
              disabled={listening || voiceBusy || !voiceText.trim()}>Confirm command</button>
            <div className="assistant-response">
              <Volume2 size={17} />
              <span>{voiceMessage}</span>
            </div>
          </div>

          <div className="sample-commands">
            <p className="muted">Try these sample commands:</p>
            <button disabled={listening || voiceBusy} onClick={() => { setVoiceText("Show stock"); setVoiceLanguage(""); setVoiceMessage("Review and confirm your command."); }}>“Show stock”</button>
            <button disabled={listening || voiceBusy} onClick={() => { setVoiceText("Show sales"); setVoiceLanguage(""); setVoiceMessage("Review and confirm your command."); }}>“Show sales”</button>
            <button disabled={listening || voiceBusy} onClick={() => { setVoiceText("2 Tata Salt sold"); setVoiceLanguage(""); setVoiceMessage("Review and confirm your command."); }}>“2 Tata Salt sold”</button>
          </div>
        </section>

        <div className="info-note">
          <AlertTriangle size={18} />
          <p>
            Choose browser speech recognition for faster input or hosted Whisper AI as a fallback. Audio may be processed by the selected online service. Review the transcript before confirming. The current command processor mainly supports English commands.
          </p>
        </div>
      </>
    );
  }

  function renderInventory() {
    return (
      <>
        <PageHeading
          title="Inventory Management"
          subtitle="Track products, quantities, purchase costs and selling prices."
          action={
            <button className="primary-btn" onClick={() => setShowAddProduct(true)}>
              <Plus size={17} /> Add product
            </button>
          }
        />

        <div className="inventory-summary">
          <div className="mini-stat">
            <span>Total products</span>
            <strong>{products.length}</strong>
          </div>
          <div className="mini-stat">
            <span>Total quantity</span>
            <strong>{totalStock}</strong>
          </div>
          <div className="mini-stat">
            <span>Purchase stock value</span>
            <strong>{money(stockValue)}</strong>
          </div>
          <div className="mini-stat">
            <span>Low stock items</span>
            <strong className="warning-text">{lowStock.length}</strong>
          </div>
        </div>

        <section className="panel inventory-panel">
          <div className="panel-heading inventory-toolbar">
            <div>
              <h2>All Products</h2>
              <p className="muted">Your current product list</p>
            </div>
            <div className="search-box">
              <Search size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
              />
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Quantity</th>
                  <th>Purchase Price</th>
                  <th>Selling Price</th>
                  <th>Stock Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.name}</strong></td>
                    <td>{p.category}</td>
                    <td>{p.stock} {p.unit}</td>
                    <td>{money(p.purchasePrice)}</td>
                    <td className="amount">{money(p.price)}</td>
                    <td>
                      <span className={`stock-pill ${p.stock <= 10 ? "stock-low" : "stock-good"}`}>
                        {p.stock <= 10 ? "Low stock" : "In stock"}
                      </span>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="small-action"
                          title="Add one unit"
                          onClick={() => changeStock(p.id, 1)}
                        >+</button>
                        <button
                          className="small-action"
                          title="Remove one unit"
                          onClick={() => changeStock(p.id, -1)}
                        >−</button>
                        <button
                          className="small-action delete-action"
                          title="Delete product"
                          onClick={() => deleteProduct(p.id)}
                        ><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredProducts.length === 0 && (
                  <tr><td colSpan="7" className="empty-state">No products found.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {lastChange && (
            <div className="undo-row">
              <span>Stock quantity changed.</span>
              <button className="text-btn" onClick={undoStockChange}>
                <Undo2 size={15} /> Undo last change
              </button>
            </div>
          )}
        </section>
      </>
    );
  }

  function renderExpiry() {
    return (
      <>
        <PageHeading
          title="Expiry Alerts"
          subtitle="Monitor products approaching their expiry dates."
        />
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Products expiring soon</h2>
              <p className="muted">Products within the next 15 days</p>
            </div>
            <span className="alert-count">{expiring.length}</span>
          </div>
          {expiring.length === 0 ? (
            <div className="empty-state large-empty">
              <CheckCircle2 size={30} />
              <h3>No upcoming expiry alerts</h3>
              <p className="muted">No products are expiring in the next 15 days.</p>
            </div>
          ) : (
            expiring.map((p) => (
              <div className="alert-item" key={p.id}>
                <div className="alert-icon"><CalendarClock size={17} /></div>
                <div className="alert-info">
                  <strong>{p.name}</strong>
                  <span>Expires on {p.expiry}</span>
                </div>
                <span className="low-label">{p.daysLeft} days left</span>
              </div>
            ))
          )}
        </section>
        <div className="info-note">
          <CalendarClock size={18} />
          <p>Expiry alerts are retrieved from the backend using the current date.</p>
        </div>
      </>
    );
  }

  function renderCustomers() {
    return (
      <>
        <PageHeading
          title="Customers & Udhaar"
          subtitle="Keep track of customers and their pending balances."
          action={
            <button className="primary-btn" onClick={() => setShowAddCustomer(true)}>
              <Plus size={17} /> Add customer
            </button>
          }
        />

        <div className="inventory-summary">
          <div className="mini-stat">
            <span>Total customers</span>
            <strong>{customers.length}</strong>
          </div>
          <div className="mini-stat">
            <span>Total pending Udhaar</span>
            <strong>{money(totalUdhaar)}</strong>
          </div>
        </div>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Customer List</h2>
              <p className="muted">Customer details and outstanding balances</p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Customer</th><th>Phone</th><th>Pending Udhaar</th><th>Status</th></tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.phone || "—"}</td>
                    <td className="amount">{money(c.balance)}</td>
                    <td>
                      <span className={`status-pill ${c.balance > 0 ? "udhaar" : "cash"}`}>
                        {c.balance > 0 ? "Pending" : "Clear"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }
  async function loadDamages() {
  try {
    const data = await api("/stock/damages");
    setDamages(data);
    setDamageError("");
  } catch (error) {
    setDamageError(error.message);
  }
}

useEffect(() => {
  if (activePage === "Damaged Products") {
    loadDamages();
  }
}, [activePage]);

function renderDamagedProducts() {
  const totalLoss = damages.reduce(
    (sum, d) => sum + Number(d.costLoss), 0
  );

  return (
    <>
      <PageHeading
        title="Damaged Products"
        subtitle="Track damaged stock and financial losses."
      />

      {damageError && <p role="alert">{damageError}</p>}

      <div className="inventory-summary">
        <div className="mini-stat">
          <span>Damage Records</span>
          <strong>{damages.length}</strong>
        </div>

        <div className="mini-stat">
          <span>Total Damage Loss</span>
          <strong style={{ color: "#ef4444" }}>
            {money(totalLoss)}
          </strong>
        </div>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Damage History</h2>
            <p className="muted">
              All recorded damaged products
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Quantity</th>
                <th>Loss</th>
                <th>Reason</th>
                <th>Date</th>
              </tr>
            </thead>

            <tbody>
              {damages.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.product}</strong></td>
                  <td>{d.quantity}</td>
                  <td style={{ color: "#ef4444" }}>
                    {money(d.costLoss)}
                  </td>
                  <td>{d.reason}</td>
                  <td>
                    {new Date(d.at).toLocaleDateString("en-IN")}
                  </td>
                </tr>
              ))}

              {damages.length === 0 && !damageError && (
                <tr>
                  <td colSpan={5}>
                    No damaged products recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

  function renderReports() {
    const estimatedProfit = report?.profit;

    return (
      <>
        <PageHeading
          title="Reports & Analytics"
          subtitle="A quick view of your store's recorded performance."
        />
        <div className="stats-grid">
          <StatCard title="Total Sales" value={money(totalSales)} note="All recorded bills" icon={TrendingUp} />
          <StatCard title="Estimated Profit" value={report ? money(estimatedProfit) : "Unavailable"} note="Backend monthly estimate" icon={IndianRupee} />
          <StatCard title="Stock Value" value={money(stockValue)} note="At purchase price" icon={Package} />
          <StatCard title="Pending Udhaar" value={money(totalUdhaar)} note="Customer balances" icon={Users} />
        </div>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Sales Summary</h2>
              <p className="muted">Recorded transaction breakdown</p>
            </div>
          </div>
          <div className="report-row">
            <span>Number of bills</span><strong>{bills.length}</strong>
          </div>
          <div className="report-row">
            <span>Bill item lines (includes sample counts)</span>
            <strong>{bills.reduce((sum, b) => sum + b.items, 0)}</strong>
          </div>
          <div className="report-row">
            <span>Cash and UPI bills</span>
            <strong>{bills.filter((b) => b.payment !== "Udhaar").length}</strong>
          </div>
          <div className="report-row">
            <span>Udhaar bills</span>
            <strong>{bills.filter((b) => b.payment === "Udhaar").length}</strong>
          </div>
          <button className="primary-btn report-add" onClick={addDemoBill}>
            <Plus size={16} /> Add demo bill
          </button>
        </section>
      </>
    );
  }

  return (
    <div className="app-shell">
      {mobileMenu && <div className="mobile-overlay" onClick={() => setMobileMenu(false)} />}

      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><ShoppingBag size={21} /></div>
          <div>
            <strong>Kirana<span>Mitra</span></strong>
            <small>SMART SHOP ASSISTANT</small>
          </div>
          <button className="mobile-close" onClick={() => setMobileMenu(false)}><X /></button>
        </div>

        <div className="store-switcher">
          <div className="store-avatar">K</div>
          <div><strong>My Kirana Store</strong><small>Retail shop</small></div>
          <span className="online-dot" />
        </div>

        <p className="nav-label">WORKSPACE</p>
        <nav>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.name}
                className={`nav-item ${activePage === item.name ? "nav-active" : ""}`}
                onClick={() => {
                  setActivePage(item.name);
                  setMobileMenu(false);
                }}
              >
                <Icon size={19} />
                <span>{item.name}</span>
                {item.name === "Expiry Alerts" && expiring.length > 0 && (
                  <span className="nav-badge">{expiring.length}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Mic size={17} /></div>
            <strong>Need a hand?</strong>
            <p>Your voice assistant is ready to help.</p>
            <button onClick={() => setActivePage("Voice Billing")}>Try assistant <ArrowUpRight size={14} /></button>
          </div>
          <div className="profile-row">
            <div className="profile-avatar">SK</div>
            <div><strong>Shop Keeper</strong><small>Store Admin</small></div>
            <span className="profile-dots">•••</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="menu-toggle" onClick={() => setMobileMenu(true)}><Menu /></button>
          <div className="breadcrumb">Workspace <span>/</span> <strong>{activePage}</strong></div>
          <div className="topbar-right">
            <span className="topbar-date">{new Date().toLocaleDateString("en-IN", {weekday:"long", day:"numeric", month:"long"})}</span>
            <button className="icon-button notification-button" title="Notifications">
              <Bell size={19} /><i />
            </button>
            <div className="top-avatar">SK</div>
          </div>
        </header>

        <div className="page-content">
          {apiError && <p role="alert">{apiError} <button onClick={refreshData}>Retry</button></p>}
          {activePage === "Overview" && renderOverview()}
          {activePage === "Voice Billing" && renderVoiceBilling()}
          {activePage === "Inventory" && renderInventory()}
          {activePage === "Damaged Products" && renderDamagedProducts()}
          {activePage === "Expiry Alerts" && renderExpiry()}
          {activePage === "Customers" && renderCustomers()}
          {activePage === "Reports" && renderReports()}
        </div>
      </main>

      {showAddProduct && (
        <div className="modal-backdrop" onClick={() => setShowAddProduct(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <h2>Add New Product</h2>
                <p className="muted">Enter product details and pricing.</p>
              </div>
              <button className="icon-button" onClick={() => setShowAddProduct(false)}><X /></button>
            </div>

            <form onSubmit={addProduct}>
              <label>Product name *</label>
              <input name="name" value={productForm.name} onChange={updateProductForm} placeholder="e.g. Basmati Rice" required />

              <label>Category</label>
              <select name="category" value={productForm.category} onChange={updateProductForm}>
                <option>Grocery</option>
                <option>Dairy</option>
                <option>Snacks</option>
                <option>Beverages</option>
                <option>Personal Care</option>
                <option>Household</option>
                <option>Other</option>
              </select>

              <div className="form-two-columns">
                <div>
                  <label>Quantity *</label>
                  <input name="quantity" type="number" min="0.01" step="any" value={productForm.quantity} onChange={updateProductForm} placeholder="e.g. 50" required />
                </div>
                <div>
                  <label>Unit</label>
                  <select name="unit" value={productForm.unit} onChange={updateProductForm}>
                    <option>pieces</option>
                    <option>packets</option>
                    <option>kg</option>
                    <option>grams</option>
                    <option>litres</option>
                    <option>bottles</option>
                    <option>boxes</option>
                    <option>dozens</option>
                  </select>
                </div>
              </div>

              <div className="form-two-columns">
                <div>
                  <label>Purchase price (₹) *</label>
                  <input name="purchasePrice" type="number" min="0" step="0.01" value={productForm.purchasePrice} onChange={updateProductForm} placeholder="e.g. 80" required />
                </div>
                <div>
                  <label>Selling price (₹) *</label>
                  <input name="sellingPrice" type="number" min="0" step="0.01" value={productForm.sellingPrice} onChange={updateProductForm} placeholder="e.g. 100" required />
                </div>
              </div>

              <label>Expiry date (optional)</label>
              <input name="expiry" type="date" value={productForm.expiry} onChange={updateProductForm} />

              <div className="modal-actions">
                <button type="button" className="secondary-btn" onClick={() => setShowAddProduct(false)}>Cancel</button>
                <button type="submit" className="primary-btn"><Plus size={16} /> Save product</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddCustomer && (
        <div className="modal-backdrop" onClick={() => setShowAddCustomer(false)}>
          <div className="modal-card small-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div><h2>Add Customer</h2><p className="muted">Create a customer record.</p></div>
              <button className="icon-button" onClick={() => setShowAddCustomer(false)}><X /></button>
            </div>
            <form onSubmit={addCustomer}>
              <label>Customer name *</label>
              <input value={customerForm.name} onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })} placeholder="Customer name" required />
              <label>Phone number</label>
              <input value={customerForm.phone} onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })} placeholder="Phone number" />
              <div className="modal-actions">
                <button type="button" className="secondary-btn" onClick={() => setShowAddCustomer(false)}>Cancel</button>
                <button type="submit" className="primary-btn"><Plus size={16} /> Save customer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ title, value, note, icon: Icon, trend, positive }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <div className="stat-icon"><Icon size={19} /></div>
      </div>
      <strong className="stat-value">{value}</strong>
      <div className="stat-bottom">
        <span>{note}</span>
        {trend && (
          <span className={`trend ${positive ? "positive" : ""}`}>
            {positive && <ArrowUpRight size={13} />} {trend}
          </span>
        )}
      </div>
    </div>
  );
}

function PageHeading({ title, subtitle, action }) {
  return (
    <div className="welcome-row page-heading">
      <div><h1>{title}</h1><p className="muted">{subtitle}</p></div>
      {action}
    </div>
  );
}

export default App;
