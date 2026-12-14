/* ===== Control de Riego — Finca Agrícola ===== */
(() => {
  "use strict";

  /* ---------- Almacenamiento ---------- */
  const LS_LECTURAS = "riego.lecturas.v2";
  const LS_EXPLOT = "riego.explotaciones.v2";
  const LS_ACTIVA = "riego.explotacionActiva";
  const LS_UMBRALES = "riego.umbrales";

  const defaultUmbrales = { phMin: 5.5, phMax: 7.0, ceMax: 1500 };

  /* Explotaciones reales */
  const defaultExplotaciones = [
    {
      id: "cañada", nombre: "CAÑADA DEL RUIDO", cultivo: "FRESAS",
      parcelas: [
        { id: "c1", nombre: "PARC. 1", area: 7500, variedades: [{ nombre: "FELICITY", plantas: 57600 }, { nombre: "ENCORE", plantas: 14400 }] },
        { id: "c2", nombre: "PARC. 2", area: 6800, variedades: [{ nombre: "RED SAYRA", plantas: 59000 }] },
        { id: "c3", nombre: "PARC. 3", area: 5800, variedades: [{ nombre: "MARISMA", plantas: 50000 }] },
        { id: "c4", nombre: "PARC. 4", area: 4900, variedades: [{ nombre: "MARISMA", plantas: 42000 }] },
        { id: "c5", nombre: "PARC. 5", area: 6000, variedades: [{ nombre: "CLEOPATRA", plantas: 52000 }] },
        { id: "c6", nombre: "PARC. 6", area: 5800, variedades: [{ nombre: "CLEOPATRA", plantas: 50000 }] },
      ],
    },
    {
      id: "manzote", nombre: "MANZOTE", cultivo: "ARÁNDANOS",
      parcelas: [
        { id: "m1", nombre: "PARC. 1", area: 1900, variedades: [{ nombre: "CUPLA", plantas: 1000 }] },
        { id: "m2", nombre: "PARC. 2", area: 1800, variedades: [{ nombre: "SNOW", plantas: 650 }] },
        { id: "m3", nombre: "PARC. 3", area: 650, variedades: [{ nombre: "SNOW", plantas: 250 }] },
        { id: "m4", nombre: "PARC. 4", area: 3750, variedades: [{ nombre: "SNOW", plantas: 1360 }] },
        { id: "m5", nombre: "PARC. 5", area: 4800, variedades: [{ nombre: "SNOW", plantas: 1745 }] },
        { id: "m6", nombre: "PARC. 6", area: 3400, variedades: [{ nombre: "SNOW", plantas: 1240 }] },
      ],
    },
    {
      id: "santilla", nombre: "SANTILLA", cultivo: "ARÁNDANOS",
      parcelas: [
        { id: "s1", nombre: "PARC. 1", area: 2800, variedades: [{ nombre: "LEGACY", plantas: 850 }] },
        { id: "s2", nombre: "PARC. 2", area: 4800, variedades: [{ nombre: "LEGACY", plantas: 2000 }] },
      ],
    },
    {
      id: "sabariego", nombre: "SABARIEGO", cultivo: "ARÁNDANOS",
      parcelas: [
        { id: "b1", nombre: "PARC. 1", area: 5300, variedades: [{ nombre: "CUPLA", plantas: 2200 }] },
        { id: "b2", nombre: "PARC. 2", area: 5000, variedades: [{ nombre: "CUPLA", plantas: 2000 }] },
      ],
    },
  ];

  const load = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  const save = (key, val) => localStorage.setItem(key, JSON.stringify(val));

  let lecturas = load(LS_LECTURAS, []);
  let explotaciones = load(LS_EXPLOT, null) || defaultExplotaciones;
  let activaId = localStorage.getItem(LS_ACTIVA) || explotaciones[0].id;
  let umbrales = { ...defaultUmbrales, ...load(LS_UMBRALES, {}) };

  /* ---------- Migración desde versión anterior ---------- */
  function migrarViejo() {
    if (localStorage.getItem("riego.lecturas.v1") && !localStorage.getItem(LS_LECTURAS)) {
      const viejas = load("riego.lecturas.v1", []);
      const mapa = { 1: "c1", 2: "c2", 3: "c3", 4: "c4", 5: "c5", 6: "c6" };
      lecturas = viejas.map((l) => ({
        ...l, id: uid(),
        explotacion: "cañada",
        parcela: mapa[l.parcela] ?? ("c" + l.parcela),
      }));
      save(LS_LECTURAS, lecturas);
    }
    /* Normalizar lecturas sin explotación (datos antiguos) */
    let cambió = false;
    lecturas.forEach((l) => {
      if (!l.explotacion) { l.explotacion = "cañada"; cambió = true; }
    });
    if (cambió) save(LS_LECTURAS, lecturas);
  }

  /* ---------- Datos de ejemplo (solo primera vez) ---------- */
  function seedDemo() {
    if (localStorage.getItem(LS_LECTURAS) !== null) return;
    localStorage.setItem("riego.demoSeed", "1");
    const hoy = new Date();
    for (let d = 59; d >= 0; d--) {
      const f = new Date(hoy); f.setDate(hoy.getDate() - d);
      const fecha = toISO(f);
      if (f.getDay() === 0) continue;
      explotaciones.forEach((exp) => {
        exp.parcelas.forEach((p) => {
          if (Math.random() < 0.25) return;
          const v = p.variedades[0]?.nombre ?? "";
          lecturas.push({
            id: uid(), fecha, explotacion: exp.id, parcela: p.id,
            zona: Math.random() < 0.5 ? "A" : "B",
            variedad: v,
            ph: +(5.4 + Math.random() * 1.4).toFixed(1),
            ce: Math.round(1050 + Math.random() * 450),
            volumen: Math.round(700 + Math.random() * 350),
            temp: +(14 + Math.random() * 14).toFixed(1),
          });
        });
      });
    }
    save(LS_LECTURAS, lecturas);
  }

  /* ---------- Datos de ejemplo de LISÍMETRO (una sola vez) ----------
     Solo se genera si aún no hay NINGUNA lectura de lisímetro y todas
     las existentes son antiguas (sin campo 'tipo' → previas a esta función). */
  function seedDemoLisimetro() {
    if (localStorage.getItem("riego.lisiSeed") === "1") return;
    localStorage.setItem("riego.lisiSeed", "1");
    if (lecturas.some((l) => l.tipo != null)) return;         // ya hay datos con tipo
    if (!lecturas.length) return;                             // almacén vacío

    const hoy = new Date();
    for (let d = 59; d >= 0; d--) {
      const f = new Date(hoy); f.setDate(hoy.getDate() - d);
      const fecha = toISO(f);
      if (f.getDay() === 0) continue;
      explotaciones.forEach((exp) => {
        exp.parcelas.forEach((p) => {
          if (Math.random() < 0.55) return; // menos frecuente que la sonda
          lecturas.push({
            id: uid(), fecha, explotacion: exp.id, parcela: p.id, tipo: "lisimetro",
            zona: Math.random() < 0.5 ? "A" : "B",
            variedad: p.variedades[0]?.nombre ?? "",
            ph: +(5.6 + Math.random() * 1.3).toFixed(1),
            ce: Math.round(1000 + Math.random() * 500),
            volumen: Math.round(300 + Math.random() * 400),
            temp: +(13 + Math.random() * 15).toFixed(1),
          });
        });
      });
    }
    save(LS_LECTURAS, lecturas);
  }

  /* ---------- Normalizar variedades de lecturas guardadas ----------
     Corrige nombres antiguos/erróneos (p. ej. "Red Sayka" → "RED SAYRA")
     usando la variedad configurada en la parcela. */
  function normalizarVariedades() {
    let cambió = false;
    lecturas.forEach((l) => {
      const p = getParcela(l.explotacion, l.parcela);
      if (!p || !p.variedades?.length) return;
      const lista = p.variedades.map((v) => v.nombre);
      const actual = (l.variedad ?? "").trim();
      const coincide = lista.find((v) => v.toUpperCase() === actual.toUpperCase());
      if (coincide) {
        if (actual !== coincide) { l.variedad = coincide; cambió = true; }
      } else {
        // Nombre desconocido: si la parcela tiene una sola variedad, se corrige
        if (lista.length === 1) { l.variedad = lista[0]; cambió = true; }
        // Con varias variedades se respeta lo que haya escrito el usuario
      }
    });
    if (cambió) save(LS_LECTURAS, lecturas);
    return cambió;
  }

  /* ---------- Utilidades ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const toISO = (d) => {
    const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return z.toISOString().slice(0, 10);
  };
  const hoyISO = () => toISO(new Date());
  const fmtFecha = (iso) => { const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; };
  const fmtNum = (n) => (n ?? 0).toLocaleString("es-ES");
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const explotacionActiva = () =>
    explotaciones.find((e) => e.id === activaId) || explotaciones[0];
  const parcelasActivas = () => explotacionActiva()?.parcelas ?? [];
  const getParcela = (expId, parId) =>
    explotaciones.find((e) => e.id === expId)?.parcelas.find((p) => p.id === parId);

  /* ---------- Estado ---------- */
  let fechaActiva = hoyISO();
  let editandoId = null;
  const LS_TIPO = "riego.tipoLectura";
  let tipoLectura = localStorage.getItem(LS_TIPO) === "lisimetro" ? "lisimetro" : "sonda";
  const NOMBRE_TIPO = { sonda: "Gotero", lisimetro: "Lisímetro" };

  /* =========================================================
     NAVEGACIÓN
  ========================================================= */
  $$(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".nav-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      $$(".view").forEach((v) => v.classList.remove("active"));
      $("#view-" + btn.dataset.view).classList.add("active");
      if (btn.dataset.view === "dashboard") renderDashboard();
      if (btn.dataset.view === "registro") renderGrid();
      if (btn.dataset.view === "nueva") renderUltimas();
      if (btn.dataset.view === "config") renderConfig();
    });
  });

  /* =========================================================
     TOPBAR — selector de explotación
  ========================================================= */
  function renderTopbar() {
    const exp = explotacionActiva();
    $("#tb-nombre").textContent = exp?.nombre ?? "—";
    $("#tb-cultivo").textContent = exp?.cultivo ?? "";
    const sel = $("#select-explotacion");
    sel.innerHTML = explotaciones
      .map((e) => `<option value="${e.id}"${e.id === activaId ? " selected" : ""}>${e.nombre}</option>`)
      .join("");

    // Interruptor Sonda / Lisímetro
    $$("#seg-tipo button").forEach((b) =>
      b.classList.toggle("active", b.dataset.tipo === tipoLectura)
    );
    // Insignias en las vistas
    ["#badge-registro", "#badge-nueva"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.textContent = NOMBRE_TIPO[tipoLectura];
      el.classList.toggle("lisi", tipoLectura === "lisimetro");
    });
  }

  $$("#seg-tipo button").forEach((b) => {
    b.addEventListener("click", () => {
      if (b.dataset.tipo === tipoLectura) return;
      tipoLectura = b.dataset.tipo;
      localStorage.setItem(LS_TIPO, tipoLectura);
      refrescarTodo();
    });
  });

  $("#select-explotacion").addEventListener("change", (e) => {
    activaId = e.target.value;
    localStorage.setItem(LS_ACTIVA, activaId);
    filtroParcelas = null; // reiniciar selección de parcelas y zonas
    refrescarTodo();
  });

  function refrescarTodo() {
    renderTopbar();
    fillParcelaSelects();
    renderGrid();
    renderUltimas();
    if ($("#view-dashboard").classList.contains("active")) renderDashboard();
    if ($("#view-config").classList.contains("active")) renderConfig();
  }

  /* =========================================================
     VISTA 1 — REGISTRO DIARIO (rejilla plantilla)
  ========================================================= */
  const ROWS = [
    { key: "zona", label: "Zona" },
    { key: "variedad", label: "Variedad" },
    { key: "volumen", label: "Volumen (m³)" },
    { key: "ce", label: "C.E. (µS/cm)" },
    { key: "ph", label: "pH" },
    { key: "temp", label: "Temp. (°C)" },
  ];

  /* ---------- Alertas ---------- */
  /* Alerta de un parámetro concreto (para marcar celdas y listas) */
  function alertaParam(lect, key) {
    if (key === "ph" && lect.ph != null && (lect.ph < umbrales.phMin || lect.ph > umbrales.phMax)) return true;
    if (key === "ce" && lect.ce != null && lect.ce > umbrales.ceMax) return true;
    return false;
  }

  function lecturaDe(fecha, parcelaId) {
    return lecturas.find(
      (l) => l.fecha === fecha && l.parcela === parcelaId &&
             l.explotacion === activaId && tipoDe(l) === tipoLectura
    );
  }

  /* Tipo de una lectura: las antiguas (sin campo) son de sonda */
  const tipoDe = (l) => (l.tipo === "lisimetro" ? "lisimetro" : "sonda");

  function renderGrid() {
    $("#fecha-input").value = fechaActiva;
    const parcelas = parcelasActivas();

    const head = $("#grid-head");
    head.innerHTML =
      `<th class="row-label">${fmtFecha(fechaActiva)}</th>` +
      parcelas.map((p) => {
        const vars = p.variedades.map((v) => v.nombre).join(" / ");
        return `<th>${p.nombre}<span class="th-sub">${fmtNum(p.area)} m² · ${vars}</span></th>`;
      }).join("");

    const body = $("#grid-body");
    body.innerHTML = "";
    ROWS.forEach((row) => {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.className = "row-label";
      th.textContent = row.label;
      tr.appendChild(th);

      parcelas.forEach((p) => {
        const td = document.createElement("td");
        const lect = lecturaDe(fechaActiva, p.id);
        const val = lect ? lect[row.key] : null;
        td.className = "cell" + (val === null || val === undefined || val === "" ? " empty" : "");
        td.textContent = val ?? "";
        if (lect && val !== null && val !== undefined && val !== "") {
          if (alertaParam(lect, row.key)) {
            td.classList.add(row.key === "ph" ? "alert-ph" : "alert-ce");
          }
        }
        td.addEventListener("click", () => openModal(fechaActiva, p.id));
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  $("#fecha-prev").addEventListener("click", () => shiftFecha(-1));
  $("#fecha-next").addEventListener("click", () => shiftFecha(1));
  $("#fecha-input").addEventListener("change", (e) => {
    if (e.target.value) { fechaActiva = e.target.value; renderGrid(); }
  });
  function shiftFecha(delta) {
    const d = new Date(fechaActiva + "T12:00:00");
    d.setDate(d.getDate() + delta);
    fechaActiva = toISO(d);
    renderGrid();
  }

  /* =========================================================
     MODAL — editar celda
  ========================================================= */
  const modal = $("#modal");
  const formModal = $("#form-modal");

  function openModal(fecha, parcelaId) {
    const p = getParcela(activaId, parcelaId);
    const lect = lecturaDe(fecha, parcelaId);
    editandoId = lect ? lect.id : null;

    $("#modal-title").innerHTML =
      `<i class="fa-solid fa-pen"></i> ${p.nombre} · ${fmtFecha(fecha)}`;

    formModal.reset();
    formModal.fecha.value = fecha;
    formModal.parcela.value = parcelaId;
    formModal.zona.value = lect?.zona ?? "A";
    formModal.variedad.value = lect?.variedad ?? p.variedades[0]?.nombre ?? "";
    formModal.ph.value = lect?.ph ?? "";
    formModal.ce.value = lect?.ce ?? "";
    formModal.volumen.value = lect?.volumen ?? "";
    formModal.temp.value = lect?.temp ?? "";
    $("#btn-delete-cell").classList.toggle("hidden", !lect);

    modal.classList.remove("hidden");
  }

  function closeModal() { modal.classList.add("hidden"); editandoId = null; }

  $("#btn-close-modal").addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });

  formModal.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = readForm(formModal);
    data.explotacion = activaId;
    if (editandoId) {
      const lect = lecturas.find((l) => l.id === editandoId);
      Object.assign(lect, data);
    } else {
      lecturas.push({ id: uid(), ...data });
    }
    save(LS_LECTURAS, lecturas);
    closeModal();
    renderGrid();
    flash("Lectura guardada");
  });

  $("#btn-delete-cell").addEventListener("click", () => {
    if (!editandoId) return;
    lecturas = lecturas.filter((l) => l.id !== editandoId);
    save(LS_LECTURAS, lecturas);
    closeModal();
    renderGrid();
    flash("Lectura eliminada");
  });

  function readForm(form) {
    return {
      fecha: form.fecha.value,
      parcela: form.parcela.value,
      tipo: tipoLectura,
      zona: form.zona.value,
      variedad: form.variedad.value,
      ph: form.ph.value === "" ? null : +form.ph.value,
      ce: form.ce.value === "" ? null : +form.ce.value,
      volumen: form.volumen.value === "" ? null : +form.volumen.value,
      temp: form.temp.value === "" ? null : +form.temp.value,
    };
  }

  /* =========================================================
     VISTA 2 — NUEVA LECTURA
  ========================================================= */
  const formLectura = $("#form-lectura");

  function fillParcelaSelects() {
    const opts = parcelasActivas()
      .map((p) => `<option value="${p.id}">${p.nombre}</option>`)
      .join("");
    $("#select-parcela").innerHTML = opts;
    renderFiltroParcelas();
    fillVariedadSelect();
  }

  function fillVariedadSelect() {
    const p = getParcela(activaId, $("#select-parcela").value) || parcelasActivas()[0];
    $("#select-variedad").innerHTML = (p?.variedades ?? [])
      .map((v) => `<option value="${v.nombre}">${v.nombre} (${fmtNum(v.plantas)})</option>`)
      .join("");
  }

  $("#select-parcela").addEventListener("change", fillVariedadSelect);

  formLectura.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = readForm(formLectura);
    data.explotacion = activaId;
    if (editandoId) {
      const lect = lecturas.find((l) => l.id === editandoId);
      Object.assign(lect, data);
      editandoId = null;
      $("#btn-cancel-edit").classList.add("hidden");
    } else {
      const existente = lecturas.find(
        (l) => l.fecha === data.fecha && l.parcela === data.parcela &&
               l.explotacion === activaId && tipoDe(l) === tipoLectura
      );
      if (existente) Object.assign(existente, data);
      else lecturas.push({ id: uid(), ...data });
    }
    save(LS_LECTURAS, lecturas);
    formLectura.reset();
    formLectura.fecha.value = hoyISO();
    fillParcelaSelects();
    flash("Lectura guardada ✓");
    renderUltimas();
  });

  $("#btn-cancel-edit").addEventListener("click", () => {
    editandoId = null;
    formLectura.reset();
    formLectura.fecha.value = hoyISO();
    fillParcelaSelects();
    $("#btn-cancel-edit").classList.add("hidden");
  });

  function renderUltimas() {
    const tbody = $("#tabla-ultimas tbody");
    const recientes = [...lecturas]
      .filter((l) => l.explotacion === activaId && tipoDe(l) === tipoLectura)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .slice(0, 12);

    tbody.innerHTML = recientes.length
      ? ""
      : `<tr><td colspan="9" style="color:var(--muted)">Sin lecturas de ${NOMBRE_TIPO[tipoLectura].toLowerCase()} todavía</td></tr>`;

    recientes.forEach((l) => {
      const p = getParcela(activaId, l.parcela);
      const alPh = alertaParam(l, "ph");
      const alCe = alertaParam(l, "ce");
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${fmtFecha(l.fecha)}</td>
        <td><span class="tag">${p?.nombre ?? "—"}</span></td>
        <td>${l.zona}</td>
        <td>${l.variedad || "—"}</td>
        <td><strong${alPh ? ' style="color:var(--red)"' : ""}>${l.ph ?? "—"}${alPh ? ' <i class="fa-solid fa-circle-exclamation"></i>' : ""}</strong></td>
        <td${alCe ? ' style="color:#b45309;font-weight:700"' : ""}>${l.ce ?? "—"}${alCe ? ' <i class="fa-solid fa-circle-exclamation"></i>' : ""}</td>
        <td>${l.volumen ?? "—"}</td>
        <td>${l.temp ?? "—"}</td>
        <td><button class="icon-btn" title="Editar"><i class="fa-solid fa-pen"></i></button></td>`;
      tr.querySelector("button").addEventListener("click", () => startEdit(l));
      tbody.appendChild(tr);
    });
  }

  function startEdit(l) {
    editandoId = l.id;
    formLectura.fecha.value = l.fecha;
    fillParcelaSelects();
    formLectura.parcela.value = l.parcela;
    fillVariedadSelect();
    formLectura.variedad.value = l.variedad ?? "";
    formLectura.zona.value = l.zona;
    formLectura.ph.value = l.ph ?? "";
    formLectura.ce.value = l.ce ?? "";
    formLectura.volumen.value = l.volumen ?? "";
    formLectura.temp.value = l.temp ?? "";
    $("#btn-cancel-edit").classList.remove("hidden");
    $("#view-nueva").scrollIntoView({ behavior: "smooth" });
  }

  function flash(msg) {
    const el = $("#form-msg");
    el.textContent = msg;
    setTimeout(() => { el.textContent = ""; }, 2500);
  }

  /* =========================================================
     VISTA 3 — DASHBOARD
  ========================================================= */
  let rangoActivo = "dia";
  const charts = {};

  $$("#seg-rango button").forEach((b) => {
    b.addEventListener("click", () => {
      $$("#seg-rango button").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      rangoActivo = b.dataset.rango;
      renderDashboard();
    });
  });
  /* =========================================================
     FILTRO MULTI-PARCELA + ZONAS (panel de control)
     filtroParcelas:
       null                              → todas las parcelas, ambas zonas
       Map<parcelaId, Set<"A"|"B">>      → solo esas combinaciones
       (una parcela ausente del Map = NO seleccionada)
  ========================================================= */
  let filtroParcelas = null;

  const ZONAS = ["A", "B"];
  const idsActivas = () => parcelasActivas().map((p) => p.id);
  const todasZonas = () => new Set(ZONAS);
  /* Zona de una lectura: vacías o antiguas → A */
  const zonaDe = (l) => (l.zona === "B" ? "B" : "A");

  /* Valida, elimina lo que ya no exista y colapsa a null si está todo */
  function normalizarFiltro(m) {
    const validas = idsActivas();
    const out = new Map();
    m.forEach((zs, id) => {
      if (!validas.includes(id)) return;
      const z = new Set([...zs].filter((x) => ZONAS.includes(x)));
      if (z.size) out.set(id, z);
    });
    const todo = out.size === validas.length &&
      [...out.values()].every((z) => z.size === ZONAS.length);
    return todo ? null : out;
  }

  function seleccionActual() {
    if (filtroParcelas === null) return null;
    const m = normalizarFiltro(filtroParcelas);
    // Si desaparecieron todas las seleccionadas (p. ej. cambio de explotación) → todas
    if (filtroParcelas.size > 0 && m && m.size === 0) { filtroParcelas = null; return null; }
    filtroParcelas = m;
    return m;
  }

  function renderFiltroParcelas() {
    const list = $("#ms-parcela-list");
    if (!list) return;
    const sel = seleccionActual();
    const activas = parcelasActivas();
    const zonasDe = (id) => (sel ? (sel.get(id) ?? new Set()) : todasZonas());

    list.innerHTML = activas.length
      ? activas.map((p) => {
          const zs = zonasDe(p.id);
          return `
          <div class="multi-grupo">
            <label class="multi-item">
              <input type="checkbox" data-parcela="${p.id}" ${zs.size === 2 ? "checked" : ""}>
              <span class="multi-name">${p.nombre}</span>
              <span class="multi-sub">${p.area ? fmtNum(p.area) + " m²" : ""}</span>
            </label>
            <div class="multi-zonas">
              ${ZONAS.map((z) => `
                <label class="zona-chip">
                  <input type="checkbox" data-parcela="${p.id}" data-zona="${z}" ${zs.has(z) ? "checked" : ""}>
                  <span>Zona ${z}</span>
                </label>`).join("")}
            </div>
          </div>`;
        }).join("")
      : `<div class="multi-empty">Sin parcelas configuradas</div>`;

    /* Parcela con una sola zona → casilla en estado intermedio */
    list.querySelectorAll("input[data-parcela]:not([data-zona])").forEach((cb) => {
      const zs = zonasDe(cb.dataset.parcela);
      cb.indeterminate = zs.size === 1;
    });

    /* Etiqueta del botón */
    const label = $("#ms-parcela-label");
    if (!sel) label.textContent = "Todas las parcelas";
    else if (sel.size === 0) label.textContent = "Sin parcelas";
    else {
      const base = sel.size === activas.length
        ? "Todas las parcelas"
        : sel.size === 1
          ? (activas.find((p) => p.id === [...sel.keys()][0])?.nombre ?? "1 parcela")
          : `${sel.size} de ${activas.length} parcelas`;
      const algunaCompleta = [...sel.values()].some((z) => z.size === 2);
      const todasA = [...sel.values()].every((z) => z.size === 1 && z.has("A"));
      const todasB = [...sel.values()].every((z) => z.size === 1 && z.has("B"));
      let suf = "";
      if (!algunaCompleta) {
        if (todasA) suf = " · Zona A";
        else if (todasB) suf = " · Zona B";
        else suf = " · zonas mixtas";
      }
      label.textContent = base + suf;
    }
  }

  /* Mantener el desplegable dentro del área visible del main.
     En ventanas de ~1020-1100px el menú crecía hacia la derecha y el
     overflow-x del main lo recortaba → se desplaza a la izquierda. */
  function ajustarMenuParcelas() {
    const wrap = $("#ms-parcela");
    const menu = $("#ms-parcela-menu");
    const main = document.querySelector("main.main");
    if (!wrap || !menu || !main) return;
    menu.style.left = "";
    if (!wrap.classList.contains("open")) return;
    const cs = getComputedStyle(main);
    const area = main.getBoundingClientRect();
    const padIzq = parseFloat(cs.paddingLeft) || 0;
    const padDer = parseFloat(cs.paddingRight) || 0;
    const margen = 8;
    const mr = menu.getBoundingClientRect();
    /* Límite derecho: borde del contenido del main (sin padding) */
    const limiteDer = area.right - padDer - margen;
    if (mr.right <= limiteDer) return;
    let nuevoLeft = -(mr.right - limiteDer);
    /* No pasarse del borde izquierdo del contenido */
    const limiteIzq = area.left + padIzq + margen - mr.left;
    if (nuevoLeft < limiteIzq) nuevoLeft = limiteIzq;
    menu.style.left = `${nuevoLeft}px`;
  }

  /* Abrir / cerrar el desplegable */
  $("#ms-parcela-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    $("#ms-parcela").classList.toggle("open");
    ajustarMenuParcelas();
  });
  window.addEventListener("resize", () => {
    const wrap = $("#ms-parcela");
    if (wrap && wrap.classList.contains("open")) ajustarMenuParcelas();
  });
  document.addEventListener("click", (e) => {
    const wrap = $("#ms-parcela");
    if (wrap && !wrap.contains(e.target)) wrap.classList.remove("open");
  });

  /* Marcar/desmarcar parcela y sus zonas A/B */
  $("#ms-parcela-list").addEventListener("change", (e) => {
    const cb = e.target;
    if (cb.type !== "checkbox" || !cb.dataset.parcela) return;
    const sel = seleccionActual() ??
      new Map(idsActivas().map((id) => [id, todasZonas()]));
    const id = cb.dataset.parcela;

    if (cb.dataset.zona) {
      const zs = sel.get(id) ?? new Set();
      if (cb.checked) zs.add(cb.dataset.zona); else zs.delete(cb.dataset.zona);
      if (zs.size) sel.set(id, zs); else sel.delete(id);
    } else {
      // Casilla de la parcela: marcada → ambas zonas; desmarcada → fuera
      if (cb.checked) sel.set(id, todasZonas()); else sel.delete(id);
    }

    filtroParcelas = normalizarFiltro(sel);
    renderFiltroParcelas();
    renderDashboard();
  });

  /* Atajos Todas / Ninguna / Invertir */
  $("#ms-parcela-menu").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    e.stopPropagation();
    const activas = idsActivas();
    const actual = seleccionActual() ??
      new Map(activas.map((id) => [id, todasZonas()]));

    if (btn.dataset.act === "todas") filtroParcelas = null;
    if (btn.dataset.act === "ninguna") filtroParcelas = new Map();
    if (btn.dataset.act === "invertir") {
      const inv = new Map();
      activas.forEach((id) => {
        const actuales = actual.get(id) ?? new Set();
        const nuevas = ZONAS.filter((z) => !actuales.has(z));
        if (nuevas.length) inv.set(id, new Set(nuevas));
      });
      filtroParcelas = normalizarFiltro(inv);
    }
    renderFiltroParcelas();
    renderDashboard();
  });

  $("#filter-tipo").addEventListener("change", renderDashboard);

  function rangoFechas() {
    const hoy = new Date();
    hoy.setHours(23, 59, 59, 999);
    let desde;
    switch (rangoActivo) {
      case "dia": {
        desde = new Date(hoy); desde.setHours(0, 0, 0, 0); break;
      }
      case "semana": {
        desde = new Date(hoy);
        desde.setDate(hoy.getDate() - 6); desde.setHours(0, 0, 0, 0); break;
      }
      case "mes": {
        desde = new Date(hoy);
        desde.setDate(hoy.getDate() - 29); desde.setHours(0, 0, 0, 0); break;
      }
      case "campana": {
        const fechas = lecturas
          .filter((l) => l.explotacion === activaId)
          .map((l) => l.fecha).sort();
        desde = fechas[0] ? new Date(fechas[0] + "T00:00:00") : new Date(hoy.getFullYear(), 0, 1);
        break;
      }
    }
    return { desde, hasta: hoy };
  }

  /* tipoSel: "ambos" | "sonda" | "lisimetro" */
  function datosFiltrados(tipoSel, zonaSel) {
    const { desde, hasta } = rangoFechas();
    const selParcelas = seleccionActual(); // null = todas las parcelas y zonas
    const t = tipoSel ?? "ambos";
    return lecturas.filter((l) => {
      if (l.explotacion !== activaId) return false;
      if (t !== "ambos" && tipoDe(l) !== t) return false;
      if (zonaSel && zonaDe(l) !== zonaSel) return false;
      const f = new Date(l.fecha + "T12:00:00");
      if (f < desde || f > hasta) return false;
      if (selParcelas) {
        const zs = selParcelas.get(l.parcela);
        if (!zs || !zs.has(zonaDe(l))) return false;
      }
      return true;
    });
  }

  function agruparPorFecha(datos) {
    const map = new Map();
    datos.forEach((l) => {
      if (!map.has(l.fecha)) map.set(l.fecha, []);
      map.get(l.fecha).push(l);
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }

  /* Color por TIPO: sonda = verde, lisímetro = azul · tono claro = A, oscuro = B */
  const COLORES_ZONA = {
    A: { sonda: "#86efac", lisimetro: "#93c5fd" },
    B: { sonda: "#16a34a", lisimetro: "#3b82f6" },
  };

  function renderDashboard() {
    const tipoSel = $("#filter-tipo").value; // "ambos" | "sonda" | "lisimetro"
    const tipos = tipoSel === "ambos" ? ["sonda", "lisimetro"] : [tipoSel];

    /* Zonas presentes en la selección actual del filtro de parcelas */
    const selZonas = seleccionActual();
    const zonas = selZonas
      ? ZONAS.filter((z) => [...selZonas.values()].some((zs) => zs.has(z)))
      : [...ZONAS];

    /* Combinaciones tipo × zona que realmente tienen datos */
    const combos = [];
    tipos.forEach((t) => zonas.forEach((z) => {
      if (datosFiltrados(t, z).length) combos.push({ t, z });
    }));

    const etiquetasSet = new Set();
    combos.forEach((c) => {
      agruparPorFecha(datosFiltrados(c.t, c.z)).forEach(([f]) => etiquetasSet.add(f));
    });
    const fechas = [...etiquetasSet].sort();
    const etiquetas = fechas.map(fmtFecha);

    const avg = (arr, key) => {
      const v = arr.map((x) => x[key]).filter((x) => x !== null && x !== undefined);
      return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null;
    };
    const sum = (arr, key) => arr.reduce((a, x) => a + (x[key] ?? 0), 0);

    /* Serie por tipo × zona, alineada a TODAS las fechas (huecos = null) */
    const dosZonas = zonas.length > 1;
    const etiquetaSerie = (c) =>
      dosZonas ? `${NOMBRE_TIPO[c.t]} · Zona ${c.z}` : NOMBRE_TIPO[c.t];
    const colorSerie = (c) => COLORES_ZONA[c.z][c.t];

    const construir = (key, calc) =>
      combos.map((c) => {
        const grupos = new Map(agruparPorFecha(datosFiltrados(c.t, c.z)));
        return {
          label: etiquetaSerie(c),
          color: colorSerie(c),
          dash: dosZonas && c.z === "B", // zona B → línea discontinua
          data: fechas.map((f) => {
            const arr = grupos.get(f);
            return arr ? calc(arr, key) : null;
          }),
        };
      });

    const datos = datosFiltrados(tipoSel);
    renderKPIs(datos, tipoSel);
    renderAlertas(datos);

    /* Umbrales como líneas rojas en las gráficas */
    makeChart("chart-ph", "line", etiquetas, construir("ph", avg),
      {
        min: Math.min(4, umbrales.phMin - 0.5),
        max: Math.max(9, umbrales.phMax + 0.5),
        umbrales: [
          { valor: umbrales.phMin, etiqueta: "Mín " + umbrales.phMin },
          { valor: umbrales.phMax, etiqueta: "Máx " + umbrales.phMax },
        ],
      });
    const seriesCe = construir("ce", avg);
    /* Para que la línea de C.E. máxima siempre se vea, el eje llega hasta ella */
    const maxDatosCe = seriesCe.flatMap((s) => s.data.filter((v) => v != null));
    makeChart("chart-ce", "line", etiquetas, seriesCe,
      {
        umbrales: [{ valor: umbrales.ceMax, etiqueta: "Máx " + umbrales.ceMax }],
        /* el eje llega hasta el umbral (por arriba y por abajo) para que la línea siempre se vea */
        suggestedMax: Math.max(umbrales.ceMax * 1.1, ...maxDatosCe),
        suggestedMin: Math.min(umbrales.ceMax * 0.9, ...maxDatosCe),
      });
    makeChart("chart-vol", "bar", etiquetas, construir("volumen", sum),
      { stacked: true }); // barras apiladas: total + reparto por zona/tipo
  }

  function renderKPIs(datos, tipoSel) {
    const cont = $("#kpis");
    const etiquetaTipo = tipoSel === "ambos" ? "Gotero + Lisímetro" : NOMBRE_TIPO[tipoSel];
    if (!datos.length) {
      cont.innerHTML = `<div class="kpi"><div class="value">—</div><div class="label">Sin datos de ${etiquetaTipo.toLowerCase()} en este rango</div></div>`;
      return;
    }
    const avg = (key) => {
      const v = datos.map((x) => x[key]).filter((x) => x != null);
      return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : "—";
    };
    const totalVol = datos.reduce((a, x) => a + (x.volumen ?? 0), 0);
    const ph = avg("ph");
    const phOk = ph >= umbrales.phMin && ph <= umbrales.phMax;
    const ceAvg = avg("ce");
    const ceOk = typeof ceAvg !== "number" || ceAvg <= umbrales.ceMax;

    cont.innerHTML = `
      <div class="kpi">
        <div class="kpi-icon" style="background:#fdf3e3;color:#f59e0b"><i class="fa-solid fa-vial"></i></div>
        <div class="value">${ph}</div>
        <div class="label">pH medio</div>
        <div class="delta ${phOk ? "up" : "down"}"><i class="fa-solid fa-circle-${phOk ? "check" : "xmark"}"></i> ${phOk ? `En rango (${umbrales.phMin}–${umbrales.phMax})` : `Fuera de rango (${umbrales.phMin}–${umbrales.phMax})`}</div>
      </div>
      <div class="kpi">
        <div class="kpi-icon" style="background:#f0ebfb;color:#7c5cd6"><i class="fa-solid fa-bolt"></i></div>
        <div class="value">${ceAvg}</div>
        <div class="label">C.E. media (µS/cm)</div>
        <div class="delta ${ceOk ? "up" : "down"}"><i class="fa-solid fa-circle-${ceOk ? "check" : "xmark"}"></i> ${ceOk ? `Bajo máximo (${fmtNum(umbrales.ceMax)})` : `Supera máximo (${fmtNum(umbrales.ceMax)})`}</div>
      </div>
      <div class="kpi">
        <div class="kpi-icon" style="background:#e7f1fa;color:#2f80c2"><i class="fa-solid fa-fill-drip"></i></div>
        <div class="value">${fmtNum(totalVol)}</div>
        <div class="label">Volumen total (m³)</div>
      </div>
      <div class="kpi">
        <div class="kpi-icon" style="background:var(--green-100);color:var(--green-600)"><i class="fa-solid fa-clipboard-list"></i></div>
        <div class="value">${datos.length}</div>
        <div class="label">Lecturas · ${etiquetaTipo}</div>
      </div>`;
  }

  function renderAlertas(datos) {
    const panel = $("#alerts-panel");
    const lista = $("#alerts-list");
    const cnt = $("#alerts-count");
    /* Una entrada por cada parámetro fuera de rango */
    const entradas = [];
    datos.forEach((l) => {
      if (alertaParam(l, "ph")) entradas.push({ lect: l, tipo: "ph" });
      if (alertaParam(l, "ce")) entradas.push({ lect: l, tipo: "ce" });
    });

    if (!entradas.length) {
      cnt.textContent = "0";
      cnt.className = "badge ok";
      lista.innerHTML = `<li class="alerts-empty"><i class="fa-solid fa-circle-check" style="color:var(--green-500);margin-right:8px"></i> Sin alertas — todos los parámetros dentro de rango</li>`;
      return;
    }
    cnt.textContent = entradas.length;
    cnt.className = "badge";
    lista.innerHTML = entradas
      .sort((a, b) => b.lect.fecha.localeCompare(a.lect.fecha))
      .slice(0, 30)
      .map(({ lect: l, tipo }) => {
        const p = getParcela(activaId, l.parcela);
        const esPh = tipo === "ph";
        return `
        <li>
          <span class="a-icon ${tipo}"><i class="fa-solid fa-${esPh ? "vial" : "bolt"}"></i></span>
          <span class="a-main">${esPh ? "pH fuera de rango" : "C.E. elevada"}
            <span class="a-sub"> · ${p?.nombre ?? ""} · ${l.variedad || ""} · ${fmtFecha(l.fecha)}</span>
          </span>
          <span class="a-val" style="color:${esPh ? "var(--red)" : "#b45309"}">${esPh ? l.ph : fmtNum(l.ce)}${esPh ? "" : " µS/cm"}</span>
        </li>`;
      }).join("");
  }

  /* series: [{ label, color, data, dash }] — de 1 a 4 (tipo × zona) */
  function makeChart(id, chartType, labels, series, opt = {}) {
    if (charts[id]) charts[id].destroy();
    const ctx = document.getElementById(id);
    const varias = series.length > 1;
    const apilar = !!opt.stacked;
    /* Con 3-4 series el relleno empasta: solo línea limpia */
    const relleno = chartType !== "bar" && series.length <= 2;

    /* Umbrales de alerta → línea roja discontinua de referencia */
    const lineasUmbral = opt.umbrales || [];
    const pluginUmbral = {
      id: "umbralLinea",
      afterDatasetsDraw(c) {
        if (!lineasUmbral.length) return;
        const y = c.scales.y;
        const area = c.chartArea;
        const g = c.ctx;
        lineasUmbral.forEach((l) => {
          const yy = y.getPixelForValue(l.valor);
          if (!isFinite(yy) || yy < area.top - 0.5 || yy > area.bottom + 0.5) return;
          g.save();
          /* línea roja discontinua */
          g.strokeStyle = "#ef4444";
          g.lineWidth = 1.5;
          g.setLineDash([7, 5]);
          g.beginPath();
          g.moveTo(area.left, yy);
          g.lineTo(area.right, yy);
          g.stroke();
          g.setLineDash([]);
          /* etiqueta (chip rojo) para saber qué umbral es */
          g.font = "700 10.5px Inter, sans-serif";
          const txt = String(l.etiqueta);
          const w = g.measureText(txt).width + 12;
          const rx = area.right - w - 3;
          const ry = Math.max(area.top + 2, Math.min(yy - 17, area.bottom - 17));
          g.fillStyle = "#dc2626";
          if (g.roundRect) { g.beginPath(); g.roundRect(rx, ry, w, 15, 4); g.fill(); }
          else g.fillRect(rx, ry, w, 15);
          g.fillStyle = "#fff";
          g.textBaseline = "middle";
          g.textAlign = "left";
          g.fillText(txt, rx + 6, ry + 7.8);
          g.restore();
        });
      },
    };

    /* Línea amarilla vertical (crosshair) en el punto de la lectura bajo el cursor */
    const pluginCruz = {
      id: "cruzLectura",
      afterDatasetsDraw(c) {
        const activos = c.tooltip?.getActiveElements?.() || [];
        if (!activos.length) return;
        const x = activos[0].element.x;
        const area = c.chartArea;
        if (!isFinite(x) || x < area.left - 1 || x > area.right + 1) return;
        const g = c.ctx;
        g.save();
        g.strokeStyle = "#facc15";   /* amarillo */
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, area.top);
        g.lineTo(x, area.bottom);
        g.stroke();
        g.restore();
      },
    };

    charts[id] = new Chart(ctx, {
      type: chartType,
      data: {
        labels,
        datasets: series.map((s) => ({
          label: s.label,
          data: s.data,
          borderColor: s.color,
          backgroundColor: chartType === "bar" ? s.color + "e6" : s.color + (relleno ? "2e" : "14"),
          borderWidth: chartType === "bar" ? 0 : 2.5,
          borderDash: s.dash ? [6, 4] : [],
          fill: relleno,
          tension: 0.3,
          pointRadius: labels.length > 40 ? 0 : 3,
          /* Puntos sólidos: en el tooltip se rellenan con su color (no transparentes) */
          pointBackgroundColor: s.color,
          pointBorderColor: s.color,
          borderRadius: chartType === "bar" ? 4 : 0,
          spanGaps: true,
        })),
      },
      plugins: [...(lineasUmbral.length ? [pluginUmbral] : []), pluginCruz],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            display: varias,
            position: "top",
            align: "end",
            labels: {
              usePointStyle: true, boxWidth: 8,
              color: "#cbd5e1", font: { family: "Inter", size: 12, weight: "600" },
            },
          },
          tooltip: {
            backgroundColor: "#1f2937",
            titleColor: "#f1f5f9",
            bodyColor: "#cbd5e1",
            borderColor: "#334155",
            borderWidth: 1,
            padding: 10,
            cornerRadius: 8,
            usePointStyle: true,
            callbacks: {
              afterBody: (items) => {
                const i = items[0]?.dataIndex;
                const fecha = labels[i];
                if (!fecha) return "";
                return "Fecha: " + fecha;
              },
            },
          },
        },
        scales: {
          x: {
            stacked: apilar,
            ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 12, color: "#94a3b8" },
            grid: { display: false },
          },
          y: {
            stacked: apilar,
            min: opt.min, max: opt.max,
            suggestedMin: opt.suggestedMin, suggestedMax: opt.suggestedMax,
            ticks: { color: "#94a3b8" }, grid: { color: "rgba(148, 163, 184, 0.16)" },
          },
        },
      },
    });
  }

  /* =========================================================
     PANTALLA COMPLETA DE LAS GRÁFICAS
     .chart-full-btn en el título → alterna .chart-card.fullscreen
  ========================================================= */
  let scrollBloqueo = 0, scrollBloqueoMain = 0;
  const elMain = () => document.querySelector("main.main");
  function alternarPantallaCompleta(card) {
    /* Guardar el scroll ANTES de cambiar el layout (al sacar la tarjeta del flujo
       el navegador recorta la posición al máximo y se perdería) */
    if (!card.classList.contains("fullscreen")) {
      scrollBloqueo = window.scrollY;
      scrollBloqueoMain = elMain()?.scrollTop || 0;
    }
    const activa = card.classList.toggle("fullscreen");
    const main = elMain();
    /* Bloquear scroll (página y main) sin perder la posición (PC y móvil) */
    if (activa) {
      main?.classList.add("scroll-lock");
      document.body.style.top = `-${scrollBloqueo}px`;
      document.body.classList.add("chart-lock");
    } else {
      main?.classList.remove("scroll-lock");
      document.body.classList.remove("chart-lock");
      document.body.style.top = "";
      window.scrollTo({ top: scrollBloqueo, left: 0, behavior: "instant" });
      if (main) main.scrollTop = scrollBloqueoMain;
    }
    const btn = card.querySelector(".chart-full-btn");
    const icono = btn.querySelector("i");
    icono.classList.toggle("fa-expand", !activa);
    icono.classList.toggle("fa-compress", activa);
    btn.title = activa ? "Salir de pantalla completa" : "Pantalla completa";
    btn.setAttribute("aria-label", btn.title);
    // Reescalado: al salir, TODAS las gráficas vuelven a su tamaño normal
    // (resize + update síncrono → repintado completo, sin carreras de animación)
    requestAnimationFrame(() => {
      Object.values(charts).forEach((c) => {
        if (c && c.canvas) { c.resize(); c.update("none"); }
      });
    });
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".chart-full-btn");
    if (!btn) return;
    alternarPantallaCompleta(btn.closest(".chart-card"));
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const activa = document.querySelector(".chart-card.fullscreen");
    if (activa) alternarPantallaCompleta(activa);
  });

  /* =========================================================
     VISTA 4 — CONFIGURACIÓN (explotaciones + parcelas)
  ========================================================= */
  function renderConfig() {
    renderExplotaciones();
    renderParcelas();
    $("#umbral-ph-min").value = umbrales.phMin;
    $("#umbral-ph-max").value = umbrales.phMax;
    $("#umbral-ce-max").value = umbrales.ceMax;
  }

  /* Umbrales de alerta */
  [["#umbral-ph-min", "phMin"], ["#umbral-ph-max", "phMax"], ["#umbral-ce-max", "ceMax"]]
    .forEach(([sel, key]) => {
      $(sel).addEventListener("change", (e) => {
        const v = parseFloat(e.target.value);
        if (isNaN(v)) return;
        umbrales[key] = v;
        save(LS_UMBRALES, umbrales);
        /* repintar líneas de umbral si el panel está visible */
        if ($("#view-dashboard").classList.contains("active")) renderDashboard();
        e.target.style.borderColor = "var(--green-500)";
        setTimeout(() => { e.target.style.borderColor = ""; }, 1200);
      });
    });

  function renderExplotaciones() {
    const tbody = $("#tabla-explotaciones tbody");
    tbody.innerHTML = "";
    explotaciones.forEach((exp) => {
      const tr = document.createElement("tr");
      const activa = exp.id === activaId;
      tr.innerHTML = `
        <td><input type="text" value="${exp.nombre.replace(/"/g, "&quot;")}" data-id="${exp.id}" data-field="nombre" style="width:100%;font-weight:${activa ? 700 : 400}"></td>
        <td><input type="text" value="${(exp.cultivo ?? "").replace(/"/g, "&quot;")}" data-id="${exp.id}" data-field="cultivo" style="width:100%"></td>
        <td>${exp.parcelas.length}</td>
        <td>
          ${activa ? '<span class="tag">Activa</span>' : `<button class="icon-btn" data-activar="${exp.id}" title="Activar"><i class="fa-solid fa-check"></i></button>`}
          <button class="icon-btn" data-del-exp="${exp.id}" title="Eliminar"><i class="fa-solid fa-trash"></i></button>
        </td>`;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll("input").forEach((inp) => {
      inp.addEventListener("change", () => {
        const exp = explotaciones.find((x) => x.id === inp.dataset.id);
        if (exp) { exp[inp.dataset.field] = inp.value.trim(); guardarExplotaciones(); }
      });
    });
    tbody.querySelectorAll("[data-activar]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activaId = btn.dataset.activar;
        localStorage.setItem(LS_ACTIVA, activaId);
        filtroParcelas = null;
        refrescarTodo();
      });
    });
    tbody.querySelectorAll("[data-del-exp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.delExp;
        if (explotaciones.length === 1) { alert("Debe haber al menos una explotación."); return; }
        if (!confirm("¿Eliminar esta explotación y todas sus parcelas? (las lecturas se conservan)")) return;
        explotaciones = explotaciones.filter((e) => e.id !== id);
        if (activaId === id) activaId = explotaciones[0].id;
        filtroParcelas = null;
        localStorage.setItem(LS_ACTIVA, activaId);
        guardarExplotaciones();
        refrescarTodo();
      });
    });
  }

  function renderParcelas() {
    const exp = explotacionActiva();
    $("#cfg-exp-nombre").textContent = exp?.nombre ?? "";
    const tbody = $("#tabla-parcelas tbody");
    tbody.innerHTML = "";

    exp.parcelas.forEach((p) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><input type="text" value="${p.nombre.replace(/"/g, "&quot;")}" data-id="${p.id}" data-field="nombre" style="width:100%"></td>
        <td><input type="number" min="0" value="${p.area ?? ""}" data-id="${p.id}" data-field="area" style="width:100%"></td>
        <td><input type="text" value="${fmtVariedades(p)}" data-id="${p.id}" data-field="variedades" placeholder="FELICITY(57600), ENCORE(14400)" style="width:100%"></td>
        <td><button class="icon-btn" data-del-par="${p.id}" title="Eliminar"><i class="fa-solid fa-trash"></i></button></td>`;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll("input").forEach((inp) => {
      inp.addEventListener("change", () => {
        const p = exp.parcelas.find((x) => x.id === inp.dataset.id);
        if (!p) return;
        if (inp.dataset.field === "variedades") p.variedades = parseVariedades(inp.value);
        else if (inp.dataset.field === "area") p.area = +inp.value || 0;
        else p.nombre = inp.value.trim();
        guardarExplotaciones();
        $("#msg-parcela").textContent = "Guardado";
        setTimeout(() => { $("#msg-parcela").textContent = ""; }, 2000);
      });
    });
    tbody.querySelectorAll("[data-del-par]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!confirm("¿Eliminar esta parcela? (sus lecturas se conservan)")) return;
        exp.parcelas = exp.parcelas.filter((p) => p.id !== btn.dataset.delPar);
        guardarExplotaciones();
        refrescarTodo();
      });
    });
  }

  /* Formato "FELICITY(57600), ENCORE(14400)" <-> [{nombre, plantas}] */
  function fmtVariedades(p) {
    return (p.variedades ?? [])
      .map((v) => v.plantas ? `${v.nombre}(${v.plantas})` : v.nombre)
      .join(", ");
  }
  function parseVariedades(str) {
    return str.split(",").map((s) => s.trim()).filter(Boolean).map((s) => {
      const m = s.match(/^(.+?)\s*\((\d+)\)$/);
      return m ? { nombre: m[1].trim().toUpperCase(), plantas: +m[2] }
               : { nombre: s.toUpperCase(), plantas: 0 };
    });
  }

  function guardarExplotaciones() {
    save(LS_EXPLOT, explotaciones);
    renderTopbar();
  }

  $("#btn-add-explotacion").addEventListener("click", () => {
    const nombre = prompt("Nombre de la explotación:");
    if (!nombre) return;
    const cultivo = prompt("Cultivo (ej. FRESAS, ARÁNDANOS):") || "";
    explotaciones.push({
      id: uid(), nombre: nombre.trim().toUpperCase(), cultivo: cultivo.trim().toUpperCase(), parcelas: [],
    });
    guardarExplotaciones();
    renderExplotaciones();
  });

  $("#btn-add-parcela").addEventListener("click", () => {
    const exp = explotacionActiva();
    const num = exp.parcelas.length + 1;
    exp.parcelas.push({
      id: uid(), nombre: "PARC. " + num, area: 0,
      variedades: [{ nombre: "SIN VARIEDAD", plantas: 0 }],
    });
    guardarExplotaciones();
    refrescarTodo();
  });

  $("#btn-limpiar").addEventListener("click", () => {
    if (!confirm("¿Seguro? Se borrarán TODAS las lecturas guardadas.")) return;
    lecturas = [];
    save(LS_LECTURAS, lecturas);
    renderUltimas();
    alert("Datos borrados.");
  });

  /* =========================================================
     IMPORTAR CSV (sincronizar móvil <-> ordenador)
     Fusiona: actualiza lecturas existentes (misma explotación
     + fecha + parcela) y añade las nuevas. No duplica.
  ========================================================= */
  $("#btn-import").addEventListener("click", () => $("#file-csv").click());

  $("#file-csv").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const res = importarCSV(String(reader.result));
        normalizarVariedades();
        alert(
          `Importación completada:\n\n` +
          `· Nuevas: ${res.nuevas}\n` +
          `· Actualizadas: ${res.actualizadas}\n` +
          `· Ignoradas (vacías): ${res.ignoradas}\n` +
          (res.explotacionesNuevas ? `· Explotaciones creadas: ${res.explotacionesNuevas}\n` : "") +
          (res.parcelasNuevas ? `· Parcelas creadas: ${res.parcelasNuevas}\n` : "")
        );
        refrescarTodo();
      } catch (err) {
        alert("Error al importar: " + err.message);
      }
      e.target.value = ""; // permitir reimportar el mismo archivo
    };
    reader.readAsText(file, "utf-8");
  });

  /* Parser CSV entre comillas (soporta ; y , como separador) */
  function parseCSV(text) {
    const rows = [];
    let row = [], campo = "", enComillas = false;
    // detectar separador por la cabecera
    const primeraLinea = text.split(/\r?\n/)[0] ?? "";
    const sep = (primeraLinea.match(/;/g) ?? []).length >= (primeraLinea.match(/,/g) ?? []).length ? ";" : ",";
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (enComillas) {
        if (c === '"') {
          if (text[i + 1] === '"') { campo += '"'; i++; }
          else enComillas = false;
        } else campo += c;
      } else if (c === '"') enComillas = true;
      else if (c === sep) { row.push(campo); campo = ""; }
      else if (c === "\n") { row.push(campo); rows.push(row); row = []; campo = ""; }
      else if (c === "\r") { /* ignorar */ }
      else campo += c;
    }
    if (campo !== "" || row.length) { row.push(campo); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim() !== ""));
  }

  function importarCSV(text) {
    const rows = parseCSV(text.replace(/^\uFEFF/, ""));
    if (rows.length < 2) throw new Error("el archivo no tiene datos");

    const header = rows[0].map((h) => h.trim().toLowerCase());
    const col = (nombre) => header.indexOf(nombre);
    const iExp = col("explotacion"), iFecha = col("fecha"), iPar = col("parcela"),
          iTipo = col("tipo"), iZona = col("zona"), iVar = col("variedad"), iPh = col("ph"),
          iCe = col("ce"), iVol = col("volumen"), iTem = col("temp");
    if (iFecha < 0 || iPar < 0) throw new Error("faltan columnas 'fecha' y/o 'parcela'");
    /* CSV antiguos sin columna 'tipo' → sonda */
    const normTipo = (v) =>
      String(v ?? "").trim().toLowerCase().startsWith("lisi") ? "lisimetro" : "sonda";

    const num = (v) => {
      if (v == null) return null;
      const s = String(v).trim().replace(",", ".");
      if (s === "") return null;
      const n = +s;
      return isNaN(n) ? null : n;
    };
    const normFecha = (v) => {
      const s = String(v).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      const m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/); // dd/mm/yyyy
      if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
      return null;
    };

    let nuevas = 0, actualizadas = 0, ignoradas = 0;
    let explotacionesNuevas = 0, parcelasNuevas = 0;

    for (let i = 1; i < rows.length; i++) {
      const c = rows[i];
      const fecha = normFecha(c[iFecha]);
      const nombrePar = (c[iPar] ?? "").trim();
      if (!fecha || !nombrePar) { ignoradas++; continue; }

      // --- Explotación por nombre (crea si no existe) ---
      const nombreExp = (iExp >= 0 ? (c[iExp] ?? "").trim() : "") || explotacionActiva().nombre;
      let exp = explotaciones.find((e) => e.nombre.toUpperCase() === nombreExp.toUpperCase());
      if (!exp) {
        exp = { id: uid(), nombre: nombreExp.toUpperCase(), cultivo: "", parcelas: [] };
        explotaciones.push(exp);
        explotacionesNuevas++;
      }

      // --- Parcela por nombre dentro de la explotación (crea si no existe) ---
      let par = exp.parcelas.find((p) => p.nombre.toUpperCase() === nombrePar.toUpperCase());
      if (!par) {
        par = { id: uid(), nombre: nombrePar.toUpperCase(), area: 0, variedades: [] };
        exp.parcelas.push(par);
        parcelasNuevas++;
      }

      const tipoFila = iTipo >= 0 ? normTipo(c[iTipo]) : "sonda";
      const existente = lecturas.find(
        (l) => l.explotacion === exp.id && l.parcela === par.id && l.fecha === fecha &&
               tipoDe(l) === tipoFila
      );
      const registro = {
        explotacion: exp.id, parcela: par.id, fecha, tipo: tipoFila,
        zona: (iZona >= 0 ? (c[iZona] ?? "").trim() : "") || "A",
        variedad: iVar >= 0 ? (c[iVar] ?? "").trim() : "",
        ph: num(c[iPh]), ce: num(c[iCe]),
        volumen: num(c[iVol]), temp: iTem >= 0 ? num(c[iTem]) : null,
      };

      if (existente) {
        // solo pisa campos con valor en el archivo
        Object.keys(registro).forEach((k) => {
          if (registro[k] !== null && registro[k] !== "" && registro[k] !== "A") existente[k] = registro[k];
          else if (k === "zona") existente.zona = registro.zona;
        });
        actualizadas++;
      } else {
        lecturas.push({ id: uid(), ...registro });
        nuevas++;
      }
    }

    save(LS_LECTURAS, lecturas);
    save(LS_EXPLOT, explotaciones);
    return { nuevas, actualizadas, ignoradas, explotacionesNuevas, parcelasNuevas };
  }

  /* =========================================================
     EXPORTAR CSV
  ========================================================= */
  $("#btn-export").addEventListener("click", () => {
    if (!lecturas.length) { alert("No hay lecturas para exportar."); return; }
    const header = ["explotacion", "fecha", "parcela", "tipo", "zona", "variedad", "ph", "ce", "volumen", "temp"];
    const filas = [...lecturas]
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map((l) => {
        const exp = explotaciones.find((e) => e.id === l.explotacion);
        const p = getParcela(l.explotacion, l.parcela);
        const tipoCSV = tipoDe(l) === "lisimetro" ? "lisimetro" : "gotero";
        return [exp?.nombre ?? "", l.fecha, p?.nombre ?? l.parcela, tipoCSV, l.zona, l.variedad, l.ph, l.ce, l.volumen, l.temp]
          .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";");
      });
    const csv = "\uFEFF" + [header.join(";"), ...filas].join("\r\n");
    const nombre = `lecturas-riego-${hoyISO()}.csv`;
    // APK Android: guardar vía puente nativo (WebView no gestiona descargas blob)
    if (window.RiegoApp && typeof RiegoApp.guardarArchivo === "function") {
      const ok = RiegoApp.guardarArchivo(nombre, csv);
      alert(ok ? "Archivo guardado en Descargas: " + nombre : "No se pudo guardar el archivo");
      return;
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  /* =========================================================
     INICIO
  ========================================================= */
  migrarViejo();
  seedDemo();
  seedDemoLisimetro();
  normalizarVariedades();
  renderTopbar();
  fillParcelaSelects();
  formLectura.fecha.value = hoyISO();
  renderGrid();
  renderUltimas();
})();
