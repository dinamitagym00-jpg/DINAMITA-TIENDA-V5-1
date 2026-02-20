(function(){
  const $ = (id) => document.getElementById(id);

  let db=null;
  let fs=null;
  let ensureSeedData=null;

  async function loadFirebase(){
    const mod = await import("../../assets/js/firebase-esm.js");
    fs = mod.fs;
    ensureSeedData = mod.ensureSeedData;
    db = await mod.getDb();
    return { db, fs };
  }



let variantsDraft = []; // for current product
function money(n){ return new Intl.NumberFormat('es-MX', {style:'currency', currency:'MXN'}).format(n||0); }

function setStatus(msg){
  const el = $("paginaStatus");
  if (el) el.textContent = msg || "";
}

function showTab(name){
  document.querySelectorAll(".dp-tab").forEach(el => el.style.display = "none");
  const tab = document.getElementById(`tab-${name}`);
  if (tab) tab.style.display = "block";
}

function hookTabs(){
  document.querySelectorAll("[data-tab]").forEach(btn=>{
    btn.addEventListener("click", ()=> showTab(btn.dataset.tab));
  });
}

function renderVariants(){
  const box = $("v_list");
  box.innerHTML = "";
  if (!variantsDraft.length){
    box.innerHTML = '<div class="dp-muted">Sin variantes (agrega abajo).</div>';
    return;
  }
  variantsDraft.forEach((v, idx)=>{
    const div=document.createElement("div");
    div.className="dp-item";
    const opts = Object.entries(v.options||{}).map(([k,val])=>`${k}: ${val}`).join(" · ");
    div.innerHTML = `
      <div class="row">
        <div>
          <div class="title">${opts || "Variante"}</div>
          <div class="dp-muted">Stock: ${v.stock ?? ""} ${typeof v.priceOverride==="number" ? " · Precio: "+money(v.priceOverride) : ""} ${v.sku ? " · SKU: "+v.sku : ""}</div>
        </div>
        <button class="dp-btn dp-btnGhost" data-del="${idx}">Eliminar</button>
      </div>
    `;
    box.appendChild(div);
  });
  box.querySelectorAll("[data-del]").forEach(b=>{
    b.addEventListener("click", ()=>{
      const i=parseInt(b.dataset.del,10);
      variantsDraft.splice(i,1);
      renderVariants();
    });
  });
}

async function loadCategoriesIntoSelect(){
  const sel = $("p_category");
  sel.innerHTML = "";
  const opt0=document.createElement("option"); opt0.value=""; opt0.textContent="Categoría";
  sel.appendChild(opt0);

  const snap = await fs.getDocs(fs.collection(db,"categories"));
  snap.forEach(d=>{
    const c=d.data();
    if (c.active === false) return;
    const o=document.createElement("option");
    o.value=d.id;
    o.textContent=c.name;
    sel.appendChild(o);
  });
}

async function listCategories(){
  const box = $("c_list");
  box.innerHTML = "";
  const snap = await fs.getDocs(fs.collection(db,"categories"));
  snap.forEach(d=>{
    const c=d.data();
    const div=document.createElement("div");
    div.className="dp-item";
    div.innerHTML = `
      <div class="row">
        <div>
          <div class="title">${c.name || d.id}</div>
          <div class="dp-muted">Activa: ${c.active !== false ? "Sí" : "No"}</div>
        </div>
        <div class="row" style="gap:8px">
          <button class="dp-btn dp-btnGhost" data-toggle="${d.id}">${c.active !== false ? "Desactivar" : "Activar"}</button>
        </div>
      </div>
    `;
    box.appendChild(div);
  });

  box.querySelectorAll("[data-toggle]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      const id=btn.dataset.toggle;
      const ref = fs.doc(db,"categories",id);
      const s = await fs.getDoc(ref);
      if (!s.exists()) return;
      const cur = s.data().active !== false;
      await fs.updateDoc(ref, { active: !cur });
      await listCategories();
      await loadCategoriesIntoSelect();
    });
  });
}

async function addCategory(){
  const name = ($("c_name").value||"").trim();
  if (!name) return alert("Pon nombre.");
  const active = $("c_active").checked;
  // create id slug
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40) || ("cat-"+Date.now());
  await fs.setDoc(fs.doc(db,"categories",id), { name, active, createdAt: Date.now() });
  $("c_name").value = "";
  await listCategories();
  await loadCategoriesIntoSelect();
}

async function listBanners(){
  const box = $("b_list");
  box.innerHTML="";
  const snap = await fs.getDocs(fs.collection(db,"banners"));
  snap.forEach(d=>{
    const b=d.data();
    const div=document.createElement("div");
    div.className="dp-item";
    div.innerHTML = `
      <div class="row">
        <div>
          <div class="title">${b.title||"Banner"}</div>
          <div class="dp-muted">${b.subtitle||""}</div>
          <div class="dp-muted">Activo: ${b.active!==false?"Sí":"No"}</div>
        </div>
        <div class="row" style="gap:8px">
          <button class="dp-btn dp-btnGhost" data-toggle="${d.id}">${b.active!==false?"Desactivar":"Activar"}</button>
          <button class="dp-btn dp-btnGhost" data-del="${d.id}">Eliminar</button>
        </div>
      </div>
    `;
    box.appendChild(div);
  });

  box.querySelectorAll("[data-toggle]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      const id=btn.dataset.toggle;
      const ref=fs.doc(db,"banners",id);
      const s=await fs.getDoc(ref);
      if (!s.exists()) return;
      const cur = s.data().active!==false;
      await fs.updateDoc(ref, { active: !cur });
      await listBanners();
    });
  });

  box.querySelectorAll("[data-del]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      const id=btn.dataset.del;
      if (!confirm("Eliminar banner?")) return;
      // no delete in helper; use setDoc to mark deleted
      await fs.updateDoc(fs.doc(db,"banners",id), { deleted:true, active:false });
      await listBanners();
    });
  });
}

async function addBanner(){
  const title=($("b_title").value||"").trim();
  if (!title) return alert("Pon título.");
  const subtitle=($("b_sub").value||"").trim();
  const imageUrl=($("b_img").value||"").trim();
  const link=($("b_link").value||"").trim();
  const active=$("b_active").checked;
  await fs.addDoc(fs.collection(db,"banners"), { title, subtitle, imageUrl, link, active, createdAt: Date.now() });
  $("b_title").value=""; $("b_sub").value=""; $("b_img").value=""; $("b_link").value="";
  await listBanners();
}

async function listShipping(){
  const zbox=$("z_list"); const tbox=$("t_list");
  zbox.innerHTML=""; tbox.innerHTML="";
  const z=await fs.getDocs(fs.collection(db,"shippingZones"));
  z.forEach(d=>{
    const it=d.data();
    const div=document.createElement("div");
    div.className="dp-item";
    div.innerHTML=`<div class="row"><div><div class="title">${it.name||d.id}</div><div class="dp-muted">Activa: ${it.active!==false?"Sí":"No"}</div></div>
      <button class="dp-btn dp-btnGhost" data-z="${d.id}">${it.active!==false?"Desactivar":"Activar"}</button></div>`;
    zbox.appendChild(div);
  });
  zbox.querySelectorAll("[data-z]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      const id=btn.dataset.z;
      const ref=fs.doc(db,"shippingZones",id);
      const s=await fs.getDoc(ref); if(!s.exists()) return;
      const cur=s.data().active!==false;
      await fs.updateDoc(ref,{active:!cur});
      await listShipping();
    });
  });

  const t=await fs.getDocs(fs.collection(db,"carriers"));
  t.forEach(d=>{
    const it=d.data();
    const div=document.createElement("div");
    div.className="dp-item";
    div.innerHTML=`<div class="row"><div><div class="title">${it.name||d.id}</div><div class="dp-muted">Activa: ${it.active!==false?"Sí":"No"}</div></div>
      <button class="dp-btn dp-btnGhost" data-t="${d.id}">${it.active!==false?"Desactivar":"Activar"}</button></div>`;
    tbox.appendChild(div);
  });
  tbox.querySelectorAll("[data-t]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      const id=btn.dataset.t;
      const ref=fs.doc(db,"carriers",id);
      const s=await fs.getDoc(ref); if(!s.exists()) return;
      const cur=s.data().active!==false;
      await fs.updateDoc(ref,{active:!cur});
      await listShipping();
    });
  });
}

async function listProducts(){
  const box=$("p_list");
  const q=($("p_search").value||"").trim().toLowerCase();
  box.innerHTML="";
  const snap = await fs.getDocs(fs.collection(db,"products"));
  const items=[];
  snap.forEach(d=>{
    const p=d.data();
    if (p.deleted) return;
    const blob = `${p.name||""} ${p.brand||""}`.toLowerCase();
    if (q && !blob.includes(q)) return;
    items.push({id:d.id, ...p});
  });
  items.sort((a,b)=> (b.createdAt||0) - (a.createdAt||0));

  if (!items.length){
    box.innerHTML = '<div class="dp-muted">Sin productos.</div>';
    return;
  }

  for (const p of items){
    const div=document.createElement("div");
    div.className="dp-item";
    div.innerHTML = `
      <div class="row">
        <div>
          <div class="title">${p.name||p.id}</div>
          <div class="dp-muted">${p.brand||""} · ${money(p.price)} · Activo: ${p.active!==false?"Sí":"No"} ${p.topSeller?" · 🔥 Top":""}</div>
        </div>
        <div class="row" style="gap:8px">
          <button class="dp-btn dp-btnGhost" data-edit="${p.id}">Editar</button>
          <button class="dp-btn dp-btnGhost" data-toggle="${p.id}">${p.active!==false?"Desactivar":"Activar"}</button>
        </div>
      </div>
    `;
    box.appendChild(div);
  }

  box.querySelectorAll("[data-edit]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      const id=btn.dataset.edit;
      await loadProductToForm(id);
      showTab("productos");
    });
  });

  box.querySelectorAll("[data-toggle]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      const id=btn.dataset.toggle;
      const ref=fs.doc(db,"products",id);
      const s=await fs.getDoc(ref); if(!s.exists()) return;
      const cur=s.data().active!==false;
      await fs.updateDoc(ref,{active:!cur});
      await listProducts();
    });
  });
}

async function loadProductToForm(id){
  const ref=fs.doc(db,"products",id);
  const s=await fs.getDoc(ref);
  if (!s.exists()) return;
  const p=s.data();
  $("p_id").value=id;
  $("p_name").value=p.name||"";
  $("p_brand").value=p.brand||"";
  $("p_category").value=p.categoryId||"";
  $("p_price").value=p.price ?? "";
  $("p_cost").value=p.cost ?? "";
  $("p_desc").value=p.description||"";
  $("p_images").value=(p.images||[]).join(", ");
  $("p_tags").value=(p.tags||[]).join(", ");
  $("p_active").checked = p.active !== false;
  $("p_top").checked = !!p.topSeller;

  variantsDraft = (p.variants||[]).map(v=>({
    options: v.options||{},
    sku: v.sku||"",
    priceOverride: typeof v.priceOverride==="number" ? v.priceOverride : null,
    stock: typeof v.stock==="number" ? v.stock : 0
  }));
  const names=p.variantOptionNames||[];
  $("v_opt1").value=names[0]||"";
  $("v_opt2").value=names[1]||"";
  renderVariants();
}

function clearProductForm(){
  ["p_id","p_name","p_brand","p_price","p_cost","p_desc","p_images","p_tags","v_opt1","v_opt2","v_value1","v_value2","v_sku","v_price","v_stock"].forEach(id=>{
    const el=$(id); if(el) el.value="";
  });
  $("p_active").checked=true;
  $("p_top").checked=false;
  variantsDraft=[];
  renderVariants();
}

async function saveProduct(){
  const id = ($("p_id").value||"").trim();
  const name = ($("p_name").value||"").trim();
  if (!name) return alert("Pon nombre.");
  const brand = ($("p_brand").value||"").trim();
  const categoryId = ($("p_category").value||"").trim();
  const price = parseFloat($("p_price").value||"0");
  const costStr = ($("p_cost").value||"").trim();
  const cost = costStr ? parseFloat(costStr) : null;
  const description = ($("p_desc").value||"").trim();
  const images = ($("p_images").value||"").split(",").map(s=>s.trim()).filter(Boolean);
  const tags = ($("p_tags").value||"").split(",").map(s=>s.trim()).filter(Boolean);
  const active = $("p_active").checked;
  const topSeller = $("p_top").checked;

  const opt1 = ($("v_opt1").value||"").trim();
  const opt2 = ($("v_opt2").value||"").trim();
  const variantOptionNames = [opt1, opt2].filter(Boolean);

  // Clean variants: only those that match option names (if any)
  const variants = variantsDraft.map(v=>{
    const options={};
    for (const k of variantOptionNames){
      if (v.options && v.options[k]) options[k]=v.options[k];
    }
    return {
      options,
      sku: v.sku || "",
      stock: Number.isFinite(v.stock) ? v.stock : 0,
      ...(typeof v.priceOverride==="number" ? { priceOverride: v.priceOverride } : {})
    };
  }).filter(v=> variantOptionNames.length ? Object.keys(v.options).length === variantOptionNames.length : true);

  const payload = {
    name, brand, categoryId,
    price: Number.isFinite(price)?price:0,
    ...(cost!==null && Number.isFinite(cost) ? {cost} : {}),
    description,
    images, tags,
    active, topSeller,
    variantOptionNames,
    variants,
    updatedAt: Date.now(),
    ...(id ? {} : { createdAt: Date.now() })
  };

  if (id){
    await fs.setDoc(fs.doc(db,"products",id), payload, { merge: true });
  }else{
    const ref = await fs.addDoc(fs.collection(db,"products"), payload);
    $("p_id").value = ref.id;
  }

  setStatus("Producto guardado ✅");
  await listProducts();
}

function addVariant(){
  const opt1 = ($("v_opt1").value||"").trim();
  const opt2 = ($("v_opt2").value||"").trim();
  const name1 = opt1 || "Opción 1";
  const name2 = opt2 || "Opción 2";

  const val1 = ($("v_value1").value||"").trim();
  const val2 = ($("v_value2").value||"").trim();
  if (!val1) return alert("Pon valor opción 1.");
  if (opt2 && !val2) return alert("Pon valor opción 2.");

  const sku = ($("v_sku").value||"").trim();
  const stock = parseInt($("v_stock").value||"0",10);
  const priceStr = ($("v_price").value||"").trim();
  const priceOverride = priceStr ? parseFloat(priceStr) : null;

  const options={};
  options[name1]=val1;
  if (opt2) options[name2]=val2;

  variantsDraft.push({
    options,
    sku,
    stock: Number.isFinite(stock) ? stock : 0,
    ...(priceOverride!==null && Number.isFinite(priceOverride) ? { priceOverride } : {})
  });

  ["v_value1","v_value2","v_sku","v_price","v_stock"].forEach(id=> $(id).value="");
  renderVariants();
}

async function listOrders(){
  const box=$("o_list");
  box.innerHTML="";
  const snap = await fs.getDocs(fs.collection(db,"orders"));
  const items=[];
  snap.forEach(d=>{
    const o=d.data();
    items.push({id:d.id, ...o});
  });
  items.sort((a,b)=> (b.createdAt||0)-(a.createdAt||0));

  if (!items.length){
    box.innerHTML='<div class="dp-muted">Sin pedidos.</div>';
    return;
  }

  for (const o of items.slice(0,100)){
    const div=document.createElement("div");
    div.className="dp-item";
    const total = money(o.total||0);
    const delivery = o.delivery==="shipping" ? "Envío" : "Recoger";
    div.innerHTML = `
      <div class="row">
        <div>
          <div class="title">Folio: ${o.id}</div>
          <div class="dp-muted">${new Date(o.createdAt||Date.now()).toLocaleString()} · ${delivery} · ${total}</div>
          <div class="dp-muted">${o.customerName||""} · ${o.customerPhone||""} · Estatus: ${o.status||"nuevo"}</div>
        </div>
      </div>
    `;
    box.appendChild(div);
  }
}

async function initModule(){
  hookTabs();
  showTab("productos");
  setStatus("Conectando a Firebase...");

  try{
    await ensureSeedData();
    setStatus("Firebase listo ✅ (si no ves datos, pega tu firebaseConfig).");
  }catch(e){
    console.warn(e);
    setStatus("Falta configurar Firebase (assets/js/firebase-config.js).");
  }

  // Bind actions
  $("v_add").addEventListener("click", addVariant);
  $("p_save").addEventListener("click", saveProduct);
  $("p_clear").addEventListener("click", clearProductForm);
  $("p_reload").addEventListener("click", listProducts);
  $("p_search").addEventListener("input", ()=> listProducts());

  $("c_add").addEventListener("click", addCategory);
  $("b_add").addEventListener("click", addBanner);
  $("o_reload").addEventListener("click", listOrders);

  // Initial loads
  try{
    await listCategories();
    await loadCategoriesIntoSelect();
    await listBanners();
    await listShipping();
    await listProducts();
    await listOrders();
  }catch(e){
    console.warn(e);
  }

  renderVariants();
}


  // Boot when module HTML is loaded
  (async function(){
    hookTabs();
    showTab("productos");
    setStatus("Conectando a Firebase...");
    try{
      await loadFirebase();
      await ensureSeedData();
      setStatus("Firebase listo ✅");
    }catch(e){
      console.warn(e);
      setStatus("Falta configurar Firebase (assets/firebase-config.json).");
    }

    // Bind actions
    try{
      $("v_add").addEventListener("click", addVariant);
      $("p_save").addEventListener("click", saveProduct);
      $("p_clear").addEventListener("click", clearProductForm);
      $("p_reload").addEventListener("click", listProducts);
      $("p_search").addEventListener("input", ()=> listProducts());

      $("c_add").addEventListener("click", addCategory);
      $("b_add").addEventListener("click", addBanner);
      $("o_reload").addEventListener("click", listOrders);
    }catch(e){}

    // Initial loads
    try{
      await listCategories();
      await loadCategoriesIntoSelect();
      await listBanners();
      await listShipping();
      await listProducts();
      await listOrders();
    }catch(e){ console.warn(e); }

    renderVariants();
  })();

})();
