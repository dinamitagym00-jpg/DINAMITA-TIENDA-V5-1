import { getDb, fs, getConfig, waNumberMx } from "../assets/js/firebase-esm.js";


const $ = (id) => document.getElementById(id);
let db=null;
let _cfg=null;

function money(n){ return new Intl.NumberFormat('es-MX', {style:'currency', currency:'MXN'}).format(n||0); }

function cartGet(){ try{ return JSON.parse(localStorage.getItem("dp_cart_v1")||"[]"); }catch{ return []; } }
function cartSet(v){ localStorage.setItem("dp_cart_v1", JSON.stringify(v)); }
function cartClear(){ localStorage.removeItem("dp_cart_v1"); }

function waLink(text){
  const num = (_cfg ? waNumberMx(_cfg) : "5581674592");
  const base=`https://wa.me/52${num}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

async function loadOptions(){
  try{
    const z = await fs.getDocs(fs.collection(db,"shippingZones"));
    z.forEach(d=>{
      const o=document.createElement("option");
      o.value=d.id;
      o.textContent=d.data().name;
      $("zone").appendChild(o);
    });
    const c = await fs.getDocs(fs.collection(db,"carriers"));
    c.forEach(d=>{
      const o=document.createElement("option");
      o.value=d.id;
      o.textContent=d.data().name;
      $("carrier").appendChild(o);
    });
  }catch(e){ console.warn(e); }
}

function render(){
  const cart = cartGet();
  const box = $("items");
  box.innerHTML="";
  let total=0;

  if (!cart.length){
    box.innerHTML = `<div class="muted">Tu carrito está vacío.</div>`;
    $("total").textContent = money(0);
    return;
  }

  for (const it of cart){
    const line = (it.price||0) * (it.qty||0);
    total += line;
    const opts = it.options ? Object.entries(it.options).map(([k,v])=>`${k}: ${v}`).join(", ") : "";
    const row=document.createElement("div");
    row.style.display="grid";
    row.style.gridTemplateColumns="64px 1fr auto";
    row.style.gap="10px";
    row.style.padding="10px 0";
    row.style.borderBottom="1px solid rgba(255,255,255,.08)";
    row.innerHTML = `
      <img src="${it.image||"../assets/icons/icon-192.png"}" style="width:64px;height:64px;border-radius:12px;object-fit:cover;background:#0F172A"/>
      <div>
        <div style="font-weight:800">${it.name||""}</div>
        <div class="muted">${opts}</div>
        <div class="muted">x${it.qty} · ${money(it.price)}</div>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px; align-items:flex-end">
        <div style="font-weight:800">${money(line)}</div>
        <button class="btn ghost" data-del="${cart.indexOf(it)}">Quitar</button>
      </div>
    `;
    box.appendChild(row);
  }

  $("total").textContent = money(total);

  box.querySelectorAll("[data-del]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const idx=parseInt(btn.dataset.del,10);
      const cart=cartGet();
      cart.splice(idx,1);
      cartSet(cart);
      render();
    });
  });
}

function buildMessage(orderId, payload){
  const lines=[];
  lines.push("🧨 *Pedido Dinamita Accesorios*");
  lines.push(`Folio: *${orderId}*`);
  lines.push("");
  for (const it of payload.items){
    const opts = it.options ? Object.entries(it.options).map(([k,v])=>`${k}: ${v}`).join(", ") : "";
    lines.push(`• ${it.name} (${opts}) x${it.qty} = ${money((it.price||0)*(it.qty||0))}`);
  }
  lines.push("");
  lines.push(`Total: *${money(payload.total)}*`);
  lines.push(`Entrega: *${payload.delivery === "shipping" ? "Envío" : "Recoger"}*`);
  if (payload.delivery === "shipping"){
    lines.push(`Zona: *${payload.zoneName||payload.zoneId||""}*`);
    lines.push(`Transportadora: *${payload.carrierName||payload.carrierId||""}*`);
    lines.push("Costo envío: *por confirmar*");
    if (payload.address) lines.push(`Dirección: ${payload.address}`);
  }
  lines.push("");
  lines.push(`Nombre: *${payload.customerName}*`);
  lines.push(`Tel: *${payload.customerPhone}*`);
  if (payload.notes) lines.push(`Notas: ${payload.notes}`);
  return lines.join("\n");
}

(async function init(){
  try{ db = await getDb(); _cfg = await getConfig(); }catch(e){ console.warn(e); }
  $("waTop").href = waLink();
  await loadOptions();

  function syncDeliveryUI(){
    const isShip = $("delivery").value === "shipping";
    $("zone").disabled = !isShip;
    $("carrier").disabled = !isShip;
    $("address").disabled = !isShip;
  }
  $("delivery").addEventListener("change", syncDeliveryUI);
  syncDeliveryUI();

  render();

  $("clear").addEventListener("click", ()=>{
    cartClear();
    render();
  });

  $("send").addEventListener("click", async ()=>{
    const cart = cartGet();
    if (!cart.length){ alert("Tu carrito está vacío."); return; }

    const customerName = ($("custName").value||"").trim();
    const customerPhone = ($("custPhone").value||"").trim();
    if (!customerName || !customerPhone){
      alert("Pon nombre y teléfono.");
      return;
    }

    const delivery = $("delivery").value;
    const zoneId = $("zone").value;
    const carrierId = $("carrier").value;
    const address = ($("address").value||"").trim();
    if (delivery==="shipping" && (!zoneId || !carrierId)){
      alert("Selecciona zona y transportadora.");
      return;
    }

    const notes = ($("notes").value||"").trim();
    const total = cart.reduce((s,it)=> s + (it.price||0)*(it.qty||0), 0);

    const payload = {
      items: cart,
      total,
      delivery,
      zoneId: delivery==="shipping" ? zoneId : null,
      carrierId: delivery==="shipping" ? carrierId : null,
      address: delivery==="shipping" ? address : null,
      customerName,
      customerPhone,
      notes,
      status: "nuevo",
      createdAt: Date.now()
    };

    let orderId = "SIN-FOLIO";
    try{
      const ref = await fs.addDoc(fs.collection(db,"orders"), payload);
      orderId = ref.id;
    }catch(e){
      console.warn("No se pudo guardar en Firebase (config?)", e);
    }

    // Resolve names (best effort)
    try{
      if (payload.zoneId){
        const z = await fs.getDoc(fs.doc(db,"shippingZones", payload.zoneId));
        if (z.exists()) payload.zoneName = z.data().name;
      }
      if (payload.carrierId){
        const c = await fs.getDoc(fs.doc(db,"carriers", payload.carrierId));
        if (c.exists()) payload.carrierName = c.data().name;
      }
    }catch(e){}

    const msg = buildMessage(orderId, payload);
    window.open(waLink(msg), "_blank");
  });
})();
