// ============================================================
//  Helios Media · Vendedores PWA
// ============================================================
//  Esta PWA se conecta a la API del bot (api.py) o muestra demo.
//  Configurá API_URL con la URL de tu servidor.
// ============================================================

const API_URL = (localStorage.getItem("apiUrl")) || "https://helios-media-bot-38x1bk.fly.dev/api";

let currentUser = null;
let currentRole = "vendedor";

// =================== LOGIN ===================

document.querySelectorAll(".role-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".role-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentRole = btn.dataset.role;
    document.getElementById("vendedor-login").style.display =
      (currentRole === "vendedor") ? "block" : "none";
    document.getElementById("admin-login").style.display =
      (currentRole === "admin") ? "block" : "none";
  });
});

document.getElementById("btn-login").addEventListener("click", login);

async function login() {
  if (currentRole === "vendedor") {
    const nombre = document.getElementById("nombre").value.trim();
    const pin = document.getElementById("pin").value.trim();
    if (!nombre || pin.length !== 6) {
      toast("Llená nombre y PIN de 6 dígitos");
      return;
    }
    // Probar contra la API
    try {
      const data = await api("login_vendedor", { nombre, pin });
      if (!data.ok) { toast(data.error || "Credenciales inválidas"); return; }
      currentUser = data.vendedor;
      localStorage.setItem("session", JSON.stringify({ role: "vendedor", user: currentUser, pin }));
      mostrarVendedor();
    } catch (e) {
      // FALLBACK DEMO
      console.warn("API no disponible. Modo demo.", e);
      currentUser = { id: 1, nombre_completo: nombre, alias: nombre.split(" ")[0] };
      mostrarVendedor(true);
    }
  } else {
    const pass = document.getElementById("admin-pass").value.trim();
    if (!pass) { toast("Escribí la contraseña"); return; }
    try {
      const data = await api("login_admin", { password: pass });
      if (!data.ok) { toast("Contraseña incorrecta"); return; }
      currentUser = { rol: "admin" };
      localStorage.setItem("session", JSON.stringify({ role: "admin", pass }));
      mostrarAdmin();
    } catch (e) {
      console.warn("API no disponible. Modo demo.", e);
      currentUser = { rol: "admin" };
      mostrarAdmin(true);
    }
  }
}

// =================== UI: VENDEDOR ===================

async function mostrarVendedor(demo = false) {
  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("vendedor-app").style.display = "block";
  document.getElementById("v-saludo").textContent = `Hola, ${currentUser.alias || currentUser.nombre_completo.split(" ")[0]} 👋`;

  const datos = demo ? datosDemoVendedor() : await api("dashboard_vendedor", { vendedor_id: currentUser.id });
  pintarDashboardVendedor(datos);

  document.querySelectorAll("#vendedor-app .tab").forEach(t => {
    t.addEventListener("click", () => switchTab(t, "vendedor-app"));
  });
  document.getElementById("v-logout").addEventListener("click", logout);
}

function pintarDashboardVendedor(d) {
  document.getElementById("v-ventas").textContent = d.ventas_mes || 0;
  document.getElementById("v-pago").textContent = `Q${(d.total_pagar || 0).toLocaleString()}`;
  document.getElementById("v-comision").textContent = `Q${d.comision_base || 0}`;
  document.getElementById("v-bono").textContent = `Q${d.bono || 0}`;
  document.getElementById("v-bonosem").textContent = `Q${d.bono_semanal || 0}`;
  document.getElementById("v-vsem").textContent = d.ventas_semana || 0;
  document.getElementById("v-pos").textContent = d.posicion ? `#${d.posicion}` : "—";
  document.getElementById("v-lider").textContent = d.lider_semanal || "—";

  const v = d.ventas_mes || 0;
  let target = 100, etiqueta = "Bronce 🥉";
  if (v >= 200) { target = 200; etiqueta = "Oro completado 🥇"; }
  else if (v >= 100) { target = 200; etiqueta = "Oro 🥇"; }
  const pct = Math.min(100, (v / target) * 100);
  document.getElementById("v-bar").style.width = pct + "%";
  document.getElementById("v-bartext").textContent = `${v} / ${target}`;

  let progresoMsg = "";
  if (v >= 200) progresoMsg = "🏆 ¡Llegaste al BONO ORO! +Q1,500 garantizados";
  else if (v >= 100) progresoMsg = `Llegaste a BRONCE. Te faltan <b>${200 - v}</b> para ORO 🥇`;
  else progresoMsg = `Te faltan <b>${100 - v}</b> para el bono BRONCE 💪`;
  document.getElementById("v-progreso").innerHTML = progresoMsg;

  // Banner motivacional dinámico
  const banner = document.getElementById("v-banner");
  if (v >= 200) {
    banner.className = "banner green";
    banner.innerHTML = "🎉 ¡Estás en nivel ORO! Cada venta extra suma comisión limpia. ¡Empujá!";
  } else if (v >= 150) {
    banner.innerHTML = `🔥 Ya casi! Solo <b>${200 - v}</b> más y desbloqueás <b>Q1,500 EXTRA</b>.`;
  } else if (v >= 100) {
    banner.innerHTML = `💪 ¡Bono Bronce conseguido! Subí a <b>200</b> y ganás <b>Q1,500</b> extra (+Q1,000 más que ahora).`;
  }

  // Historial
  const lista = document.getElementById("v-historial-list");
  lista.innerHTML = "";
  if (!d.historial || d.historial.length === 0) {
    lista.innerHTML = `<div class="empty"><div class="icon">📭</div>Sin ventas todavía. ¡Vamos por la primera!</div>`;
  } else {
    d.historial.forEach(h => {
      const item = document.createElement("div");
      item.className = "list-item";
      item.innerHTML = `
        <div class="info">
          <div class="name">${h.cliente_nombre || "Cliente"}</div>
          <div class="meta">${h.fecha} · ${h.producto}</div>
        </div>
        <div class="amount">+Q${h.comision}</div>
      `;
      lista.appendChild(item);
    });
  }

  // Ranking
  const r = document.getElementById("v-ranking-list");
  r.innerHTML = "";
  if (d.ranking) {
    d.ranking.slice(0, 10).forEach((v, i) => {
      const me = (currentUser.id === v.id);
      const item = document.createElement("div");
      const cls = i === 0 ? "medal-1" : i === 1 ? "medal-2" : i === 2 ? "medal-3" : "";
      item.className = `list-item ${cls}`;
      const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`;
      item.innerHTML = `
        <div class="info">
          <div class="name">${medal} ${v.nombre_completo} ${me ? '<small style="color:var(--blue)">(YO)</small>' : ''}</div>
          <div class="meta">Q${v.comisiones || 0} en comisiones</div>
        </div>
        <div class="amount">${v.ventas} ventas</div>
      `;
      r.appendChild(item);
    });
  }
}

// =================== UI: ADMIN ===================

async function mostrarAdmin(demo = false) {
  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("admin-app").style.display = "block";

  const datos = demo ? datosDemoAdmin() : await api("dashboard_admin", {});
  pintarDashboardAdmin(datos);

  document.querySelectorAll("#admin-app .tab").forEach(t => {
    t.addEventListener("click", () => switchTab(t, "admin-app"));
  });
  document.getElementById("a-logout").addEventListener("click", logout);
}

function pintarDashboardAdmin(d) {
  document.getElementById("a-ingreso").textContent = `Q${(d.ingreso_mes || 0).toLocaleString()}`;
  document.getElementById("a-subingreso").textContent = `${d.ventas_mes || 0} ventas`;
  document.getElementById("a-neta").textContent = `Q${(d.ganancia_neta || 0).toLocaleString()}`;
  document.getElementById("a-comisiones").textContent = `Q${(d.comisiones_mes || 0).toLocaleString()}`;
  document.getElementById("a-vhoy").textContent = d.ventas_hoy || 0;
  document.getElementById("a-ihoy").textContent = `Q${(d.ingreso_hoy || 0).toLocaleString()}`;
  document.getElementById("a-thoy").textContent = d.top_hoy || "—";

  const lista = document.getElementById("a-vendedores-list");
  lista.innerHTML = "";
  (d.vendedores || []).forEach(v => {
    const estadoEmoji = v.estado === "activo" ? "🟢" : v.estado === "pausado" ? "⏸️" : "🔴";
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div class="info">
        <div class="name">${estadoEmoji} ${v.nombre_completo}</div>
        <div class="meta">${v.ventas_mes || 0} ventas mes · ${v.estado}</div>
      </div>
      <div class="amount">Q${v.comisiones_mes || 0}</div>
    `;
    lista.appendChild(item);
  });

  const ventasList = document.getElementById("a-ventas-list");
  ventasList.innerHTML = "";
  (d.ventas_recientes || []).forEach(v => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div class="info">
        <div class="name">${v.cliente_nombre} → ${v.vendedor_nombre || "NEUTRAL"}</div>
        <div class="meta">${v.fecha} · ${v.producto}</div>
      </div>
      <div class="amount">Q${v.monto}</div>
    `;
    ventasList.appendChild(item);
  });
}

// =================== HELPERS ===================

function switchTab(tabEl, appId) {
  const app = document.getElementById(appId);
  app.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  tabEl.classList.add("active");
  const target = tabEl.dataset.tab;
  app.querySelectorAll("[id^='tab-']").forEach(c => c.style.display = "none");
  app.querySelector("#tab-" + target).style.display = "block";
}

function logout() {
  localStorage.removeItem("session");
  currentUser = null;
  location.reload();
}

function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

async function api(action, params) {
  const session = JSON.parse(localStorage.getItem("session") || "{}");
  const resp = await fetch(`${API_URL}/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...params, _session: session }),
  });
  return await resp.json();
}

// =================== AUTOLOGIN ===================
window.addEventListener("load", () => {
  const session = JSON.parse(localStorage.getItem("session") || "null");
  if (session && session.user) {
    currentUser = session.user;
    if (session.role === "vendedor") mostrarVendedor(true);
    else mostrarAdmin(true);
  }
  // Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
});

// =================== DATOS DEMO ===================
function datosDemoVendedor() {
  return {
    ventas_mes: 87,
    comision_base: 1305,
    bono: 0,
    bono_semanal: 100,
    total_pagar: 1405,
    ventas_semana: 18,
    posicion: 3,
    lider_semanal: "María L.",
    historial: [
      { fecha: "27/04", cliente_nombre: "Juan P.", producto: "Combo", comision: 30 },
      { fecha: "27/04", cliente_nombre: "Ana M.", producto: "Música", comision: 15 },
      { fecha: "26/04", cliente_nombre: "Carlos R.", producto: "Combo", comision: 30 },
      { fecha: "25/04", cliente_nombre: "Lucía Q.", producto: "Video", comision: 15 },
    ],
    ranking: [
      { id: 5, nombre_completo: "María López", ventas: 156, comisiones: 2340 },
      { id: 7, nombre_completo: "Pedro García", ventas: 142, comisiones: 2130 },
      { id: 1, nombre_completo: "Demo Usuario", ventas: 87, comisiones: 1305 },
      { id: 3, nombre_completo: "Sofía Martínez", ventas: 64, comisiones: 960 },
      { id: 9, nombre_completo: "Diego Torres", ventas: 41, comisiones: 615 },
    ],
  };
}

function datosDemoAdmin() {
  return {
    ingreso_mes: 24750,
    ventas_mes: 312,
    ganancia_neta: 17310,
    comisiones_mes: 5440,
    ventas_hoy: 12,
    ingreso_hoy: 870,
    top_hoy: "María López (5)",
    vendedores: [
      { nombre_completo: "María López", ventas_mes: 156, comisiones_mes: 2340, estado: "activo" },
      { nombre_completo: "Pedro García", ventas_mes: 142, comisiones_mes: 2130, estado: "activo" },
      { nombre_completo: "Sofía Martínez", ventas_mes: 64, comisiones_mes: 960, estado: "activo" },
      { nombre_completo: "Diego Torres", ventas_mes: 41, comisiones_mes: 615, estado: "activo" },
      { nombre_completo: "Carla Mendez", ventas_mes: 8, comisiones_mes: 120, estado: "pausado" },
    ],
    ventas_recientes: [
      { fecha: "Hoy 18:42", cliente_nombre: "Juan Pérez", vendedor_nombre: "María López", producto: "Combo", monto: 90 },
      { fecha: "Hoy 17:15", cliente_nombre: "Ana Quej", vendedor_nombre: "Pedro García", producto: "Música", monto: 50 },
      { fecha: "Hoy 16:03", cliente_nombre: "Cliente directo", vendedor_nombre: null, producto: "Combo", monto: 90 },
      { fecha: "Hoy 14:20", cliente_nombre: "Luis Cab", vendedor_nombre: "María López", producto: "Video", monto: 50 },
    ],
  };
}

// =================== PWA INSTALL PROMPT ===================
// Maneja el evento "beforeinstallprompt" para mostrar el botón de instalar
// en Windows, Android, ChromeOS y otros navegadores compatibles.

let deferredInstallPrompt = null;
const installBtn = document.getElementById("install-btn");

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (installBtn) installBtn.classList.add("show");
});

if (installBtn) {
  installBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) {
      // Fallback: instrucciones manuales
      const ua = navigator.userAgent.toLowerCase();
      let msg = "Para instalar la app:\n\n";
      if (ua.includes("iphone") || ua.includes("ipad")) {
        msg += "Tocá el ícono de Compartir (cuadrado con flecha) y elegí 'Agregar a pantalla de inicio'.";
      } else if (ua.includes("android")) {
        msg += "Tocá los 3 puntos del navegador → 'Instalar app' o 'Agregar a pantalla de inicio'.";
      } else {
        msg += "En Chrome/Edge: clic en el ícono de instalación junto a la URL, o menú (3 puntos) → 'Instalar Helios Vendedores'.";
      }
      alert(msg);
      return;
    }
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === "accepted") {
      installBtn.classList.remove("show");
      toast("¡App instalada! ✅");
    }
    deferredInstallPrompt = null;
  });
}

window.addEventListener("appinstalled", () => {
  if (installBtn) installBtn.classList.remove("show");
  toast("¡App instalada en tu dispositivo!");
});

// =================== SHORTCUTS DEL MANIFEST ===================
// Permite que los shortcuts del manifest abran tabs específicos.
window.addEventListener("hashchange", handleHashShortcut);
window.addEventListener("load", handleHashShortcut);

function handleHashShortcut() {
  const hash = location.hash.replace("#", "");
  if (!hash) return;
  // Esperar a que la app esté visible (no en login)
  setTimeout(() => {
    const targetTab = document.querySelector(`.tab[data-tab="${hash}"]`);
    if (targetTab) targetTab.click();
  }, 800);
}
