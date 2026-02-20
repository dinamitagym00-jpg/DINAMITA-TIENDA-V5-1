import { getDb, fs, getConfig, waNumberMx } from "../assets/js/firebase-esm.js";

const $ = (id) => document.getElementById(id);
let db=null;
let _cfg=null;

function money(n){ return new Intl.NumberFormat('es-MX', {style:'currency', currency:'MXN'}).format(n||0); }

function cartGet(){ try{ return JSON.parse(localStorage.getItem("dp_cart_v1")||"[]"); }catch{ return []; } }
function cartSet(v){ localStorage.setItem("dp_cart_v1", JSON.stringify(v)); }
function cartDot(){ const dot=$("cartDot"); if(dot) dot.classList.toggle("on", cartGet().length>0); }

function waLink(){
  const num = (_cfg ? waNumberMx(_cfg) : "5581674592");
  return `https://wa.me/52${num}`;
}

function getId(){ return new URLSearchParams(location.search).get("id"); }

function buildVariantSelectors(p){
  const box=$("variantBox");
  box.innerHTML="";
  const optionNames = p.variantOptionNames || []; // ["Color","Talla",...]
  const variants = p.variants || [];
  const state = { selected: {} };

  // If no variants, return simple
  if (!optionNames.length || !variants.length){
    return { state, getSelectedVariant: ()=> null };
  }

  for (const name of optionNames){
    const sel=document.createElement("select");
    sel.className="select";
    sel.dataset.opt=name;
    // unique values for this option
    const values=[...new Set(variants.map(v=> (v.options||{})[name]).filter(Boolean))];
    sel.innerHTML = `<option value="">${name}</option>` + values.map(v=>`<option value="${v}">${v}</option>`).join("");
    sel.addEventListener("change", ()=>{
      state.selected[name]=sel.value;
      update();
    });
    box.appendChild(sel);
  }

  function match(){
    return variants.find(v=>{
      for (const name of optionNames){
        const chosen = state.selected[name];
        if (!chosen) return false;
        if ((v.options||{})[name] !== chosen) return false;
      }
      return true;
    }) || null;
  }

  function update(){
    const v = match();
    if (v){
      const price = (typeof v.priceOverride === "number") ? v.priceOverride : p.price;
      $("price").textContent = money(price);
      $("stock").textContent = (typeof v.stock === "number") ? `Stock: ${v.stock}` : "";
      $("add").disabled = (typeof v.stock === "number" && v.stock <= 0);
    }else{
      $("price").textContent = money(p.price);
      $("stock").textContent = "";
      $("add").disabled = true;
    }
  }

  // default: pick first combination
  const first = variants[0];
  for (const name of optionNames){
    state.selected[name]=(first.options||{})[name]||"";
    const sel = box.querySelector(`select[data-opt="${CSS.escape(name)}"]`);
    if (sel) sel.value = state.selected[name];
  }
  update();

  return { state, getSelectedVariant: match };
}

(async function init(){
  try{ db = await getDb(); _cfg = await getConfig(); }catch(e){ console.warn(e); }
  $("waTop").href = waLink();
  cartDot();

  const id=getId();
  if (!id){ $("name").textContent="Producto no encontrado"; return; }

  try{
    const ref = fs.doc(db, "products", id);
    const snap = await fs.getDoc(ref);
    if (!snap.exists()){ $("name").textContent="Producto no encontrado"; return; }
    const p = snap.data();
    $("name").textContent = p.name || "";
    $("brand").textContent = p.brand || "";
    $("desc").textContent = p.description || "";
    $("price").textContent = money(p.price);
    const img = (p.images && p.images[0]) ? p.images[0] : "../assets/icons/icon-192.png";
    $("img").src = img;

    const vUI = buildVariantSelectors(p);

    $("add").addEventListener("click", ()=>{
      const qty = Math.max(1, parseInt($("qty").value||"1",10));
      const variant = vUI.getSelectedVariant();
      const price = variant && typeof variant.priceOverride === "number" ? variant.priceOverride : p.price;
      const item = {
        productId: id,
        name: p.name,
        brand: p.brand || "",
        price,
        qty,
        options: variant ? variant.options : {},
        image: img
      };
      const cart = cartGet();
      // merge same product+options
      const key = JSON.stringify({id, opt:item.options, price});
      const idx = cart.findIndex(x=> JSON.stringify({id:x.productId, opt:x.options, price:x.price}) === key);
      if (idx>=0) cart[idx].qty += qty; else cart.push(item);
      cartSet(cart);
      cartDot();
      alert("Agregado al carrito ✅");
    });

  }catch(e){
    console.warn(e);
    $("name").textContent="Configura Firebase para ver productos.";
  }
})();
