"use strict";

// Control del recorrido web: lugares, fotos, navegación y tarjetas QR.
// El reconocimiento con MindAR se realiza en el visor móvil.

// Estos atajos evitan repetir querySelector en cada botón.
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const icon = (id) => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;

// Los textos que insertamos en el HTML deben mostrarse como texto.
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
// Estado de la visita: lugar actual, historial, progreso y vista de la foto.
let data,
  current,
  visited = new Set(),
  history = [],
  mode = "free",
  category = "Todos",
  pending = null,
  generation = 0,
  zoom = 1,
  pan = { x: 0, y: 0 },
  fit = false,
  toastTimer,
  typingTimer,
  videoTimer,
  lastFocus,
  panelKind;
let settings = { sound: false, transitions: true, speed: 1.5 },
  saved = {};

// Recuperamos la visita anterior si el navegador pudo guardarla.
try {
  saved = JSON.parse(localStorage.getItem("fc-explorer-v1") || "{}") || {};
  if (typeof saved !== "object") saved = {};
} catch {
  // Si lo guardado está dañado o no se puede leer, empezamos de cero.
}
const video = $("#transition");

// El progreso queda en este navegador, sin necesidad de una cuenta.
function persist() {
  try {
    localStorage.setItem(
      "fc-explorer-v1",
      JSON.stringify({ visited: [...visited], current: current?.id, settings }),
    );
  } catch {
    // Podemos seguir recorriendo aunque el navegador no permita guardar.
  }
}
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 4400);
}
function scene(id) {
  return data.scenes.find((s) => s.id === id);
}
function outgoing() {
  // Solo ofrecemos recorridos que tienen una conexión confirmada.
  return data.connections.filter(
    (c) => c.from === current?.id && c.status === "confirmada",
  );
}
function percentage() {
  return Math.round((visited.size / data.scenes.length) * 100);
}
function announce(text) {
  clearInterval(typingTimer);
  const el = $("#dialogue");
  el.textContent = "";
  // Respetamos la preferencia de reducir animaciones.
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = text;
    return;
  }
  let i = 0;
  typingTimer = setInterval(() => {
    el.textContent = text.slice(0, ++i);
    if (i >= text.length) clearInterval(typingTimer);
  }, 14);
}
function stopVideo() {
  clearTimeout(videoTimer);
  video.pause();
  video.removeAttribute("src");
  video.load();
  video.hidden = true;
  pending = null;
  $("#transition-bar").hidden = true;
  document.body.classList.remove("traveling");
}
// Actualiza la lista según el buscador y la categoría elegida.
function renderList() {
  const q = $("#scene-search").value.toLocaleLowerCase();
  const filtered = data.scenes.filter(
    (s) =>
      (category === "Todos" || s.category === category) &&
      `${s.title} ${s.category}`.toLocaleLowerCase().includes(q),
  );
  $("#scene-list").innerHTML = filtered.length
    ? filtered
        .map(
          (s) =>
            `<button class="scene-card ${current?.id === s.id ? "active" : ""}" data-scene="${s.id}" ${current?.id === s.id ? 'aria-current="location"' : ""}><img src="${s.image}" loading="lazy" alt=""><span>${esc(s.title)}<small>${esc(s.category)} · salto de vista</small></span><b aria-label="${visited.has(s.id) ? "Visitado" : "Sin visitar"}">${visited.has(s.id) ? "✓" : ""}</b></button>`,
        )
        .join("")
    : '<p class="muted">No se encontraron ambientes.</p>';
  $("#sidebar-progress").textContent =
    `${visited.size} de ${data.scenes.length} vistas descubiertas`;
  $("#sidebar-percent").textContent = percentage() + "%";
}
function setSidebar(show) {
  document.body.classList.toggle("sidebar-hidden", !show);
  $("#menu-toggle").setAttribute("aria-expanded", String(show));
  $("#sidebar").inert = !show;
}
function resetZoom() {
  zoom = 1;
  pan = { x: 0, y: 0 };
  applyZoom();
}
function applyZoom() {
  const im = $("#scene-image");
  im.style.transform = `translate(${pan.x}px,${pan.y}px) scale(${zoom})`;
  im.classList.toggle("contain", fit);
  $("#zoom-label").textContent = zoom.toFixed(1).replace(".0", "") + "×";
}
function zoomBy(delta) {
  zoom = Math.max(1, Math.min(3, zoom + delta));
  if (zoom === 1) pan = { x: 0, y: 0 };
  applyZoom();
}
// El minimapa y el mapa grande usan los mismos lugares y conexiones.
function mapSvg(full = false) {
  const lines = data.connections
    .map((e) => {
      let a = scene(e.from).map,
        b = scene(e.to).map;
      return `<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="#8de2ca" stroke-width="${full ? 2 : 5}" marker-end="url(#${full ? "arrowFull" : "arrowMini"})"/>`;
    })
    .join("");
  const nodes = data.scenes
    .map((s) => {
      const [x, y] = s.map,
        active = s.id === current?.id;
      return `<g ${full ? `role="button" tabindex="0" data-map-scene="${s.id}" aria-label="Saltar a ${esc(s.title)}${active ? ", ubicación actual" : ""}"` : ""}><title>${esc(s.title)}</title>${full ? `<rect x="${x - 85}" y="${y - 18}" width="170" height="52" fill="transparent"/>` : ""}${active ? `<circle cx="${x}" cy="${y}" r="${full ? 18 : 25}" fill="#edb5cf" opacity=".2"/>` : ""}<circle cx="${x}" cy="${y}" r="${full ? 8 : 12}" fill="${active ? "#f3bfd2" : visited.has(s.id) ? "#8de2ca" : "#8194ad"}" stroke="${active ? "#fff" : "#17263a"}" stroke-width="2"/>${full ? `<text x="${x}" y="${y + 25}" text-anchor="middle">${esc(s.title)}</text>` : ""}</g>`;
    })
    .join("");
  return `<defs><marker id="${full ? "arrowFull" : "arrowMini"}" viewBox="0 0 10 10" refX="16" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="m0 0 10 5-10 5" fill="#8de2ca"/></marker></defs>${lines}${nodes}`;
}
function renderMap() {
  $("#mini-svg").innerHTML = mapSvg();
}
function renderHotspots() {
  const links = outgoing();
  $("#hotspots").innerHTML = links
    .map(
      (e, i) =>
        `<button class="hotspot" style="left:${e.hotspot[0] + i * 15}%;top:${e.hotspot[1]}%" data-travel="${e.to}" aria-label="Recorrer hacia ${esc(scene(e.to).title)}"><span class="arrow-disc">${icon("arrow")}</span><span>${esc(scene(e.to).title)}</span></button>`,
    )
    .join("");
}
function renderGuide() {
  const next = $("#guide-next");
  next.hidden = mode !== "guided";
  $("#free-mode").classList.toggle("selected", mode === "free");
  $("#guided-mode").classList.toggle("selected", mode === "guided");
  $("#free-mode").setAttribute("aria-pressed", String(mode === "free"));
  $("#guided-mode").setAttribute("aria-pressed", String(mode === "guided"));
  const idx = data.guided.indexOf(current?.id);
  const id = data.guided[idx + 1];
  if (idx === data.guided.length - 1) {
    next.textContent = "Finalizar guía";
    return;
  }
  const physical = data.connections.some(
    (e) => e.from === current?.id && e.to === id,
  );
  next.textContent = physical
    ? "Continuar recorrido"
    : "Siguiente vista · salto";
  next.title = id ? scene(id).title : "Inicio de la guía";
}
// Cambia de lugar cuando la nueva fotografía está lista.
async function go(id, { direct = true, remember = true } = {}) {
  const target = scene(id);
  if (!target) return;
  const old = current;
  // Si se eligen varios lugares rápido, solo mostramos el último pedido.
  const token = ++generation;
  stopVideo();
  $("#loading").hidden = false;
  try {
    const im = new Image();
    const loaded = new Promise((resolve, reject) => {
      im.onload = resolve;
      im.onerror = () => reject(new Error("No se pudo cargar la fotografía."));
    });
    im.src = target.image;
    await Promise.race([
      loaded,
      new Promise((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error("La imagen tarda en cargar. Vuelve a intentarlo."),
            ),
          15000,
        ),
      ),
    ]);
    if (token !== generation) return;
    if (remember && old && old.id !== id) {
      history.push(old.id);
      history = history.slice(-80);
    }
    current = target;
    $("#scene-image").src = target.image;
    $("#scene-image").alt =
      target.title + " — fotografía real de la Facultad de Ciencias";
    $("#backdrop").style.backgroundImage = `url("${target.image}")`;
    $("#scene-title").textContent = target.title;
    $("#place-picker").value = target.id;
    $("#category").textContent = target.category;
    resetZoom();
    const first = !visited.has(id);
    visited.add(id);
    persist();
    renderList();
    renderHotspots();
    renderMap();
    renderGuide();
    $("#back").disabled = history.length === 0;
    announce("Consulta este lugar con el QR.");
    if (matchMedia("(max-width:850px)").matches) setSidebar(false);
  } catch (e) {
    if (token === generation) toast(e.message);
  } finally {
    if (token === generation) $("#loading").hidden = true;
  }
}
// Reproduce el trayecto grabado antes de abrir la foto de destino.
async function travel(to) {
  if (pending) return;
  const edge = outgoing().find((e) => e.to === to);
  if (!edge) return;
  if (!settings.transitions) {
    await go(to, { direct: false });
    return;
  }
  pending = edge;
  document.body.classList.add("traveling");
  video.hidden = false;
  $("#transition-bar").hidden = false;
  $("#transition-label").textContent = "Hacia " + scene(to).title;
  $("#transition-time").textContent = "Cargando video real…";
  $("#pause-video").textContent = "Pausar";
  $("#video-progress").value = 0;
  video.src = edge.video;
  video.muted = !settings.sound;
  video.playbackRate = settings.speed;
  videoTimer = setTimeout(() => {
    if (pending) {
      toast(
        "El video tarda en cargar. Puedes omitirlo para llegar al destino.",
      );
    }
  }, 12000);
  try {
    await video.play();
  } catch {
    if (pending) {
      $("#pause-video").textContent = "Reproducir";
      toast("Pulsa Reproducir para iniciar el video o usa Omitir.");
    }
  }
}
function arrive() {
  if (!pending) return;
  const to = pending.to;
  go(to, { direct: false });
}
video.addEventListener("ended", arrive);
video.addEventListener("playing", () => clearTimeout(videoTimer));
video.addEventListener("error", () => {
  if (pending) {
    toast(
      "No se pudo reproducir la transición. Abriendo la fotografía de destino.",
    );
    arrive();
  }
});
video.addEventListener("timeupdate", () => {
  if (pending) {
    $("#video-progress").value = video.duration
      ? video.currentTime / video.duration
      : 0;
    $("#transition-time").textContent =
      `${Math.floor(video.currentTime)} / ${Math.round(video.duration || 0)} s · ${settings.speed}×`;
  }
});
$("#skip-video").onclick = arrive;
$("#pause-video").onclick = () => {
  if (video.paused) {
    video
      .play()
      .catch(() =>
        toast("La reproducción no está disponible. Puedes omitir el video."),
      );
    $("#pause-video").textContent = "Pausar";
  } else {
    video.pause();
    $("#pause-video").textContent = "Reproducir";
  }
};
// Al cerrar un panel, devolvemos el foco al botón que lo abrió.
function closePanel() {
  if ($("#panel").hidden) return;
  $("#panel").hidden = true;
  $("#panel-backdrop").hidden = true;
  panelKind = null;
  setBackgroundInert(false);
  lastFocus?.focus?.();
}
// Mientras el panel está abierto, el contenido del fondo no recibe interacción.
function setBackgroundInert(value) {
  [...$("#explorer").children]
    .filter((el) => !["panel", "panel-backdrop", "toast"].includes(el.id))
    .forEach((el) => (el.inert = value));
  if (!value && document.body.classList.contains("sidebar-hidden"))
    $("#sidebar").inert = true;
}
function showPanel(title, markup, kind) {
  lastFocus = $("#panel").hidden ? document.activeElement : lastFocus;
  panelKind = kind;
  $("#panel-title").textContent = title;
  $("#panel-content").innerHTML = markup;
  $("#panel").hidden = false;
  $("#panel-backdrop").hidden = false;
  setBackgroundInert(true);
  $("#panel-close").focus();
}
// Reutilizamos el mismo panel para mapa, directorio, ajustes y QR.
function openPanel(kind) {
  if (!data) return;
  if (kind === "map") {
    showPanel(
      "Exploremos el mapa",
      `<p>${esc(data.mapNotice)}</p><svg class="map-canvas" viewBox="0 0 740 580" role="group" aria-label="Conexiones documentadas">${mapSvg(true)}</svg><div class="map-legend"><span>Ubicación actual</span><span>Visitado / trayecto grabado</span><span>Puntos aislados: conexión pendiente</span></div><div class="map-select"><select id="map-destination" aria-label="Elegir destino">${data.scenes.map((s) => `<option value="${s.id}" ${s.id === current.id ? "selected" : ""}>${esc(s.title)}</option>`).join("")}</select><button class="primary" id="map-jump">Saltar a vista</button></div><p class="muted" style="margin-top:16px">Las líneas muestran el sentido de los videos. No representan distancias ni rutas de evacuación.</p>`,
      kind,
    );
    $("#map-jump").onclick = () => {
      const id = $("#map-destination").value;
      closePanel();
      go(id);
    };
  } else if (kind === "directory") {
    showPanel(
      "Directorio de Ciencias",
      '<p>Elige un lugar y escanea su tarjeta QR para consultar la información en 3D con tu móvil.</p><input class="directory-search" id="directory-search" type="search" placeholder="Buscar salas, servicios, horarios…" aria-label="Buscar en directorio"><div id="directory-results"></div>',
      kind,
    );
    renderDirectory("");
    $("#directory-search").oninput = (e) => renderDirectory(e.target.value);
  } else if (kind === "passport") {
    const count = visited.size;
    const badges = [
      ["✦", "Primer descubrimiento", "Visita tu primera vista.", count >= 1],
      ["⌘", "Mente exploradora", "Descubre 10 vistas.", count >= 10],
      [
        "▦",
        "Ruta del cómputo",
        "Visita las salas 2, 3 y 5.",
        ["sala2", "sala3", "sala5"].every((id) => visited.has(id)),
      ],
      [
        "◉",
        "Entre jardines",
        "Visita jardines y fachada.",
        ["jardines", "fachada"].every((id) => visited.has(id)),
      ],
      [
        "◇",
        "Espíritu científico",
        "Visita Estadística y Fotometría.",
        ["estadistica", "fotometria"].every((id) => visited.has(id)),
      ],
      [
        "✧",
        "Exploración completa",
        "Descubre todas las vistas.",
        count === data.scenes.length,
      ],
    ];
    showPanel(
      "Tu pasaporte científico",
      `<div class="passport-hero"><div class="progress-ring" style="--progress:${percentage()}%"><span>${percentage()}%<small>EXPLORADO</small></span></div><div><h3>Cada lugar, un descubrimiento.</h3><p>${count} de ${data.scenes.length} vistas visitadas.<br>Tu progreso se guarda en este navegador.</p></div></div><div class="badges">${badges.map(([symbol, title, text, earned]) => `<article class="badge ${earned ? "earned" : ""}"><b>${symbol}</b><h3>${title}</h3><p>${text}</p><small>${earned ? "✓ Conseguida" : "Por descubrir"}</small></article>`).join("")}</div><p class="muted" style="margin-top:20px">El porcentaje mide las vistas disponibles en este proyecto, no la superficie total de la facultad.</p><button id="reset-progress">Reiniciar pasaporte</button>`,
      kind,
    );
    $("#reset-progress").onclick = () => {
      showPanel(
        "Reiniciar pasaporte",
        '<p>Se borrarán las visitas e insignias guardadas en este navegador.</p><button class="primary" id="confirm-reset">Borrar progreso</button> <button id="cancel-reset">Conservar progreso</button>',
        "reset",
      );
      $("#cancel-reset").onclick = () => openPanel("passport");
      $("#confirm-reset").onclick = () => {
        visited = new Set([current.id]);
        persist();
        renderList();
        renderMap();
        openPanel("passport");
        toast("Pasaporte reiniciado. La vista actual cuenta como visitada.");
      };
    };
  } else if (kind === "settings") {
    showPanel(
      "A tu ritmo",
      `<label class="settings-row"><span>Reproducir transiciones de video<small class="muted" style="display:block">Puedes omitir cada transición en cualquier momento.</small></span><input id="setting-transitions" type="checkbox" ${settings.transitions ? "checked" : ""}></label><label class="settings-row"><span>Sonido original de los videos</span><input id="setting-sound" type="checkbox" ${settings.sound ? "checked" : ""}></label><label class="settings-row"><span>Velocidad de recorrido</span><select id="setting-speed">${[1, 1.5, 2].map((n) => `<option value="${n}" ${settings.speed === n ? "selected" : ""}>${n}×</option>`).join("")}</select></label><label class="settings-row"><span>Mostrar fotografía completa</span><input id="setting-fit" type="checkbox" ${fit ? "checked" : ""}></label><p class="muted" style="margin-top:20px">Las imágenes son fotografías convencionales, no panoramas de 360°. Puedes acercarlas y arrastrarlas. Los videos verticales mantienen su proporción.</p>`,
      kind,
    );
    $("#setting-transitions").onchange = (e) => {
      settings.transitions = e.target.checked;
      persist();
    };
    $("#setting-sound").onchange = (e) => {
      settings.sound = e.target.checked;
      updateSound();
    };
    $("#setting-speed").onchange = (e) => {
      settings.speed = Number(e.target.value);
      video.playbackRate = settings.speed;
      persist();
    };
    $("#setting-fit").onchange = (e) => {
      fit = e.target.checked;
      resetZoom();
    };
  } else if (kind === "help") {
    showPanel(
      "Tu aventura empieza aquí",
      `<p>Sigue las flechas para recorrer trayectos reales. Usa Ambientes o el mapa para saltar a cualquier vista. Quark te acompaña con lo que se pudo identificar en el material.</p>${[
        ["↑ o →", "Recorrer la conexión disponible / siguiente parada guiada"],
        ["←", "Volver a la vista anterior"],
        ["M / D / P", "Mapa / Directorio / Pasaporte"],
        ["F", "Pantalla completa"],
        ["+ / −", "Acercar / alejar la foto"],
        ["Espacio", "Pausar o continuar un video"],
        ["Escape", "Cerrar panel o saltar la transición"],
      ]
        .map(
          ([k, v]) =>
            `<div class="key-row"><kbd>${k}</kbd><span>${v}</span></div>`,
        )
        .join(
          "",
        )}<h3>Un recorrido honesto</h3><p>Las conexiones pendientes no aparecen como rutas físicas. La guía puede saltar entre zonas: el botón lo indica. Los horarios fotografiados no garantizan horarios de atención actuales.</p><p class="muted">Aplicación local independiente. Las explicaciones se consultan en el móvil con FC Explorer AR y cinco tarjetas QR. La app solicita permiso de cámara para reconocerlas con MindAR. El progreso del recorrido se guarda en este navegador.</p>`,
      kind,
    );
  } else if (kind === "info") {
    openARPanel(current);
  }
}

// Buscamos la tarjeta de la zona: varias salas pueden compartir un mismo QR.
// Aquí mostramos la tarjeta y el APK; la cámara se abre en la app móvil.
function openARPanel(s) {
  const group = window.FC_AR_GROUPS.find((g) => g.scenes.includes(s.id));
  if (!group) {
    toast("No se encontró la tarjeta de esta zona.");
    return;
  }
  const card = "ar/" + group.card;
  showPanel(
    s.title,
    `<div class="qr-simple"><img src="${card}" alt="Tarjeta QR de ${esc(group.title)}"><p>Escanea con FC Explorer.</p><div class="qr-actions"><a class="primary" href="downloads/FC-Explorer-AR.apk" download>Instalar app</a><a href="${card}" download>Guardar QR</a></div></div>`,
    "info",
  );
}
function renderDirectory(q) {
  const list = data.directory.filter((d) =>
    `${d.title} ${d.text} ${d.hours}`
      .toLocaleLowerCase()
      .includes(q.toLocaleLowerCase()),
  );
  $("#directory-results").innerHTML = list.length
    ? list
        .map(
          (d) =>
            `<article class="directory-card"><h3>${esc(d.title)}</h3><p class="muted">Consulta la explicación y las fotografías en una ficha 3D desde tu móvil.</p><button data-scene="${d.scene}">Visitar · salto de vista</button><button class="primary" data-ar-scene="${d.scene}">Ver tarjeta QR</button></article>`,
        )
        .join("")
    : "<p>No se encontraron coincidencias.</p>";
}

function updateSound() {
  video.muted = !settings.sound;
  $("#sound").classList.toggle("off", !settings.sound);
  $("#sound").setAttribute(
    "aria-label",
    settings.sound ? "Silenciar sonido" : "Activar sonido",
  );
  $("#sound").setAttribute("aria-pressed", String(settings.sound));
  persist();
}
// La guía usa un video si existe; en otro caso, salta a la siguiente vista.
function guidedNext() {
  const i = data.guided.indexOf(current.id);
  if (i === data.guided.length - 1) {
    mode = "free";
    renderGuide();
    toast("¡Recorrido guiado completado! Puedes seguir explorando.");
    openPanel("passport");
    return;
  }
  const id = data.guided[i + 1];
  const e = outgoing().find((e) => e.to === id);
  if (e) travel(id);
  else go(id);
}
function back() {
  if (!history.length) return;
  const id = history.pop();
  go(id, { remember: false });
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen)
      await document.documentElement.requestFullscreen();
    else toast("Este navegador no ofrece pantalla completa.");
  } catch {
    toast("El navegador no permitió activar pantalla completa.");
  }
}
// Un solo manejador atiende también los botones creados al abrir los paneles.
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-ar-scene]");
  if (b) {
    openARPanel(scene(b.dataset.arScene));
    return;
  }
  b = e.target.closest("[data-panel]");
  if (b) {
    openPanel(b.dataset.panel);
    return;
  }
  b = e.target.closest("[data-scene], [data-map-scene]");
  if (b) {
    closePanel();
    go(b.dataset.scene || b.dataset.mapScene);
    return;
  }
  b = e.target.closest("[data-travel]");
  if (b) {
    closePanel();
    travel(b.dataset.travel);
    return;
  }
  b = e.target.closest("[data-evidence]");
  if (b) {
    const previous = panelKind;
    showPanel(
      b.dataset.caption,
      `<button id="evidence-back" style="margin-bottom:15px">Volver ${previous === "directory" ? "al directorio" : "al ambiente"}</button><img class="evidence-image" src="${b.dataset.evidence}" alt="${esc(b.dataset.caption)}"><p class="muted">Documento fotografiado. Amplía con el zoom del navegador para consultar detalles. Vigencia pendiente de confirmación.</p>`,
      "evidence",
    );
    $("#evidence-back").onclick = () =>
      openPanel(previous === "directory" ? "directory" : "info");
  }
});
// Atajos de teclado y navegación con Tab dentro del panel abierto.
document.addEventListener("keydown", (e) => {
  if (e.target.matches("[data-map-scene]") && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    e.target.click();
    return;
  }
  if (!$("#panel").hidden) {
    if (e.key === "Escape" && !e.target.matches("select")) {
      e.preventDefault();
      closePanel();
    }
    if (e.key === "Tab") {
      const focusable = $$(
        '#panel button, #panel input, #panel select, #panel [tabindex="0"], #panel a',
      ).filter((x) => !x.disabled);
      const first = focusable[0],
        last = focusable.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    return;
  }
  if (
    e.target.matches("input,select,textarea") ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    !current
  )
    return;
  const k = e.key.toLowerCase();
  if (
    ["arrowup", "arrowright", "arrowleft", " ", "escape", "+", "-"].includes(k)
  )
    e.preventDefault();
  if (k === "escape") {
    if (pending) arrive();
    else setSidebar(false);
  } else if (k === " " && pending) $("#pause-video").click();
  else if (k === "m") openPanel("map");
  else if (k === "d") openPanel("directory");
  else if (k === "p") openPanel("passport");
  else if (k === "f") fullscreen();
  else if (k === "+") zoomBy(0.25);
  else if (k === "-") zoomBy(-0.25);
  else if (!pending && (k === "arrowright" || k === "arrowup")) {
    if (mode === "guided") guidedNext();
    else if (outgoing()[0]) travel(outgoing()[0].to);
    else toast("Elige otro ambiente en el mapa: no hay salida confirmada.");
  } else if (k === "arrowleft") back();
});
// Conectamos los controles de la página con las acciones del recorrido.
$("#place-picker").onchange = (e) => go(e.target.value);
$("#main-qr").onclick = () => openPanel("info");
$("#panel-close").onclick = closePanel;
$("#panel-backdrop").onclick = closePanel;
$("#scene-search").oninput = renderList;
$("#menu-toggle").onclick = () =>
  setSidebar(document.body.classList.contains("sidebar-hidden"));
$("#sidebar-close").onclick = () => setSidebar(false);
$("#info-button").onclick = () => openPanel("info");
$("#scene-details").onclick = () => openPanel("info");
$("#mini-close").onclick = () => ($("#mini").hidden = true);
$("#speech-close").onclick = () => ($("#speech").hidden = true);
$("#mascot-avatar").onclick = () =>
  ($("#speech").hidden = !$("#speech").hidden);
$("#sound").onclick = () => {
  settings.sound = !settings.sound;
  updateSound();
  toast(settings.sound ? "Sonido original activado" : "Sonido silenciado");
};
$("#fullscreen").onclick = fullscreen;
$("#zoom-in").onclick = () => zoomBy(0.25);
$("#zoom-out").onclick = () => zoomBy(-0.25);
$("#fit").onclick = () => {
  fit = !fit;
  resetZoom();
};
$("#back").onclick = back;
$("#free-mode").onclick = () => {
  mode = "free";
  renderGuide();
};
$("#guided-mode").onclick = () => {
  mode = "guided";
  renderGuide();
  $("#speech").hidden = false;
  announce(
    "¡Vamos juntos! La guía usa trayectos grabados donde existen. Entre zonas separadas te avisaré de un salto de vista.",
  );
  if (!data.guided.includes(current.id)) go(data.guided[0]);
};
$("#guide-next").onclick = guidedNext;
// La foto se puede arrastrar cuando tiene zoom, con límites para no perderla.
let drag = null;
$("#scene-image").addEventListener("pointerdown", (e) => {
  if (zoom <= 1) return;
  drag = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  e.target.setPointerCapture(e.pointerId);
});
$("#scene-image").addEventListener("pointermove", (e) => {
  if (!drag) return;
  const maxX = (innerWidth * (zoom - 1)) / 2,
    maxY = (innerHeight * (zoom - 1)) / 2;
  pan.x = Math.max(-maxX, Math.min(maxX, drag.px + e.clientX - drag.x));
  pan.y = Math.max(-maxY, Math.min(maxY, drag.py + e.clientY - drag.y));
  applyZoom();
});
$("#scene-image").addEventListener("pointerup", () => (drag = null));
$("#scene-image").addEventListener("pointercancel", () => (drag = null));
// Punto de entrada: carga los datos, restaura preferencias y abre el lugar inicial.
async function init() {
  try {
    const response = await fetch("recorrido.json");
    if (!response.ok) throw new Error("No se encontró recorrido.json");
    data = await response.json();
    if (!Array.isArray(data.scenes) || !data.scenes.length)
      throw new Error("El recorrido no contiene escenas.");
    visited = new Set(
      (Array.isArray(saved.visited) ? saved.visited : []).filter((id) =>
        scene(id),
      ),
    );
    if (saved.settings && typeof saved.settings === "object") {
      settings.sound = saved.settings.sound === true;
      settings.transitions = saved.settings.transitions !== false;
      settings.speed = [1, 1.5, 2].includes(saved.settings.speed)
        ? saved.settings.speed
        : 1.5;
    }
    $("#mascot-image").src = data.mascot.image;
    $("#mascot-image").onerror = () => {
      $("#mascot-image").removeAttribute("src");
      $("#mascot-avatar").textContent = "✦";
    };
    $("#categories").innerHTML = [
      "Todos",
      ...new Set(data.scenes.map((s) => s.category)),
    ]
      .map(
        (c, i) =>
          `<button class="${!i ? "active" : ""}" data-category="${esc(c)}">${esc(c)}</button>`,
      )
      .join("");
    $("#categories").onclick = (e) => {
      const b = e.target.closest("[data-category]");
      if (!b) return;
      category = b.dataset.category;
      $$("#categories button").forEach((x) =>
        x.classList.toggle("active", x === b),
      );
      renderList();
    };
    $("#place-picker").innerHTML = data.scenes
      .map((s) => `<option value="${s.id}">${esc(s.title)}</option>`)
      .join("");
    setSidebar(false);
    const initial = scene(saved.current) ? saved.current : data.initial;
    updateSound();
    await go(initial, { direct: false });
  } catch (e) {
    $("#loading").hidden = true;
    $("#scene-title").textContent = "No se pudo abrir el recorrido";
    toast(e.message);
    showPanel(
      "No se pudo cargar el recorrido",
      '<p>Comprueba que el servidor esté en ejecución y que exista recorrido.json junto a index.html.</p><button class="primary" id="retry">Volver a intentar</button>',
      "error",
    );
    $("#retry").onclick = () => location.reload();
  }
}

init();
