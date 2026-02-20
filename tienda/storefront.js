import { getDb, fs, ensureSeedData, getConfig, waNumberMx } from "../assets/js/firebase-esm.js";


const $ = (id) => document.getElementById(id);
let db=null;
let _cfg=null;


function money(n){ return new Intl.NumberFormat('es-MX', {style:'currency', currency:'MXN'}).format(n||0); }

function cartGet(){
  try{ return JSON.parse(localStorage.getItem("dp_cart_v1")||"[]"); }catch{ return []; }
}
function cartDot(){
  const dot = $("cartDot");
  if (!dot) return;
  dot.classList.toggle("on", cartGet().length>0);
}

function waLink(){
  const num = ( _cfg ? waNumberMx(_cfg) : "5581674592" );
  return `https://wa.me/52${num}`;
}

(async function init(){
  // Seed (safe). If config is not set, Firebase will throw; that's ok until user sets config.
  try{ db = await getDb(); await ensureSeedData(); _cfg = await getConfig(); }catch(e){ console.warn("Seed skipped:", e); }

  $("waTop").href = waLink();
  cartDot();

  // Load categories
  const catSel = $("cat");
  try{
    const catsSnap = await fs.getDocs(fs.collection(db, "categories"));
    catsSnap.forEach(d=>{
      const c=d.data();
      if (!c.active) return;
      const opt=document.createElement("option");
      opt.value=d.id;
      opt.textContent=c.name;
      catSel.appendChild(opt);
    });
  }catch(e){ console.warn(e); }

  const grid=$("grid");
  const qEl=$("q");

  async function load(){
    grid.innerHTML="";
    $("sub").textContent="Cargando...";
    const qtxt=(qEl.value||"").trim().toLowerCase();
    const cat = catSel.value || "";

    try{
      let qs = fs.collection(db, "products");
      const all = await fs.getDocs(qs);
      let items=[];
      all.forEach(docSnap=>{
        const p={ id: docSnap.id, ...docSnap.data() };
        if (p.active === false) return;
        if (cat && p.categoryId !== cat) return;
        const blob = `${p.name||""} ${p.brand||""} ${(p.tags||[]).join(" ")}`.toLowerCase();
        if (qtxt && !blob.includes(qtxt)) return;
        items.push(p);
      });

      $("sub").textContent=`${items.length} producto(s)`;
      items.sort((a,b)=> (b.topSeller?1:0) - (a.topSeller?1:0));

      for (const p of items){
        const card=document.createElement("div");
        card.className="card";
        const img = (p.images && p.images[0]) ? p.images[0] : "../assets/icons/icon-192.png";
        card.innerHTML = `
          <a href="./producto.html?id=${encodeURIComponent(p.id)}">
            <img class="thumb" src="${img}" alt="">
            <div class="p">
              <div class="muted">${p.brand||""}</div>
              <div style="font-weight:800; margin-top:2px">${p.name||""}</div>
              <div class="row" style="margin-top:8px">
                <div class="price">${money(p.price)}</div>
                <div class="muted">${p.topSeller ? "🔥 Top" : ""}</div>
              </div>
            </div>
          </a>
        `;
        grid.appendChild(card);
      }
    }catch(e){
      $("sub").textContent="Configura Firebase para ver productos.";
      grid.innerHTML = `<div class="card"><div class="p"><b>Falta configurar Firebase.</b><div class="muted" style="margin-top:6px">Abre el panel y pega tu firebaseConfig en <code>assets/js/firebase-config.js</code>.</div></div></div>`;
      console.warn(e);
    }
  }

  qEl.addEventListener("input", ()=> load());
  catSel.addEventListener("change", ()=> load());
  load();
})();
