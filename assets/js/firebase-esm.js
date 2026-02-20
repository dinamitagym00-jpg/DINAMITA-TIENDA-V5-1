// Firebase ESM helper (used by tienda/* and admin module via dynamic import)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getFirestore,
  doc, getDoc, setDoc, updateDoc, collection, addDoc, getDocs
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

let _config = null;
let _app = null;
let _db = null;

export async function getConfig(){
  if (_config) return _config;
  const res = await fetch(new URL("../firebase-config.json", import.meta.url), { cache: "no-store" });
  if (!res.ok) throw new Error("No se pudo cargar firebase-config.json");
  _config = await res.json();
  return _config;
}

export async function initFirebase(){
  if (_db) return _db;
  const cfg = await getConfig();
  const firebaseConfig = cfg.firebaseConfig || {};
  // Basic validation
  if (!firebaseConfig.projectId || firebaseConfig.projectId === "REPLACE_ME"){
    throw new Error("Firebase no configurado. Edita assets/firebase-config.json");
  }
  _app = initializeApp(firebaseConfig);
  _db = getFirestore(_app);
  return _db;
}

export function waNumberMx(cfg){
  return (cfg?.whatsappNumberMx || "5581674592").toString().replace(/\D/g,'');
}

export const fs = { doc, getDoc, setDoc, updateDoc, collection, addDoc, getDocs };

export async function ensureSeedData(){
  const db = await initFirebase();
  const cfg = await getConfig();
  const settingsRef = doc(db, "storeSettings", "main");
  const snap = await getDoc(settingsRef);
  if (!snap.exists()) {
    await setDoc(settingsRef, {
      storeName: "Dinamita Accesorios",
      whatsappNumberMx: waNumberMx(cfg),
      currency: "MXN",
      pickupEnabled: true,
      shippingEnabled: true,
      createdAt: Date.now()
    });
  }

  const zones = [
    { id: "edomex", name: "Estado de México", active: true },
    { id: "cdmx", name: "Distrito Federal (CDMX)", active: true },
    { id: "zm", name: "Zona Metropolitana", active: true }
  ];
  for (const z of zones) {
    const ref = doc(db, "shippingZones", z.id);
    const s = await getDoc(ref);
    if (!s.exists()) await setDoc(ref, { ...z, createdAt: Date.now() });
  }

  const carriers = [
    { id: "dhl", name: "DHL", active: true },
    { id: "estafeta", name: "Estafeta", active: true },
    { id: "ups", name: "UPS", active: true }
  ];
  for (const c of carriers) {
    const ref = doc(db, "carriers", c.id);
    const s = await getDoc(ref);
    if (!s.exists()) await setDoc(ref, { ...c, createdAt: Date.now() });
  }
}

export async function getDb(){
  return await initFirebase();
}
