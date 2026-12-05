import * as THREE from "three";
import { MindARThree } from "mind-ar/dist/mindar-image-three.prod.js";
import jsQR from "jsqr";
import { PoseSmoother } from "./pose-smoother.js";
import { RoomSchedule } from "./room-schedule.js";

// Visor móvil: lee el QR, sigue la tarjeta y muestra el contenido en 3D.
// jsQR identifica la zona; MindAR calcula cómo colocar el objeto sobre la tarjeta.
const $ = (id) => document.getElementById(id);

// Guardamos por separado la zona elegida, la sala y el estado de la cámara.
const state = {
  data: null,
  group: null,
  scene: null,
  page: 0,
  running: false,
  busy: false,
  tracked: false,
  preview: false,
  scale: 0.85,
  turn: 0,
  decoded: null,
};
let mindar,
  previewRenderer,
  previewScene,
  previewCamera,
  previewRoot,
  scanTimer;
const roots = [],
  panels = [],
  smoothAnchors = [];
const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
// Acortamos los avisos para que la pantalla de la cámara tenga poco texto.
const message = (s) => {
  const label = s.includes("anclad")
    ? "Listo"
    : s.includes("Cargando") || s.includes("Preparando")
      ? "Cargando…"
      : s.includes("QR leído")
        ? "Enfoca la tarjeta completa"
        : s.includes("Vuelve a enfocar")
          ? "Busca la tarjeta"
          : /Horario 3D de Sala \d\./.test(s)
            ? "Toca una clase para verla"
            : s.includes("Ficha 3D de consulta")
              ? "Elige un lugar"
              : s.includes("Listo.") || s.includes("Abre Escanear")
                ? "Apunta a la tarjeta completa"
                : s;
  $("status").textContent = label;
  $("status").hidden = [
    "Listo",
    "Toca una clase para verla",
    "Elige un lugar",
  ].includes(label);
};
let objectMode = true;
// Cada sala conserva su modelo y sus sesiones para no mezclar los horarios.
const roomSchedules = Object.fromEntries(
  ["sala2", "sala3", "sala5"].map((id) => [
    id,
    new RoomSchedule(id, showSession),
  ]),
);
let activeSchedule;
// Al tocar una clase, abrimos sus datos debajo de las opciones.
function showSession(session) {
  $("more").open = true;
  $("schedule-session").value = session.id;
  $("schedule-info").textContent =
    `${session.curso} · ${session.codigo} ${session.seccion} · ${session.tipo === "S" ? "" : session.tipoNombre + ". "}${session.dia}, ${session.inicio}–${session.fin}. Docente: ${session.docente}.${session.nota ? " " + session.nota : ""} Vigencia pendiente de confirmación.`;
  $("schedule").open = true;
}
function isScheduleObject() {
  return !!roomSchedules[state.scene?.id] && state.page === 0 && objectMode;
}
// Alterna entre la ficha del lugar y el horario interactivo de la sala.
async function renderRoomSchedule(token) {
  const enabled = isScheduleObject();
  const schedule = roomSchedules[state.scene?.id];
  const roomName = state.scene?.title.split(" · ")[0] || "Sala";
  $("object-toggle").hidden = !schedule;
  $("object-toggle").textContent = enabled ? "Ver ficha" : "Ver horario 3D";
  $("schedule").hidden = !enabled;
  for (const room of Object.values(roomSchedules)) room.root.visible = false;
  activeSchedule = null;
  for (const p of panels)
    for (const child of [p.userData.back, p.userData.face, p.userData.atom])
      child.visible = !enabled;
  if (!enabled) {
    message(
      state.preview
        ? "Ficha 3D de consulta. Elige un lugar o fotografía."
        : state.tracked
          ? "Ficha 3D anclada. Mantén la tarjeta visible."
          : "Enfoca la tarjeta completa para ver la ficha.",
    );
    return;
  }
  $("page-label").textContent = "Horario 3D · " + roomName;
  message("Cargando…");
  try {
    await schedule.load();
    // Si el usuario cambió de sala durante la carga, descartamos este resultado.
    if (token !== redrawToken || !isScheduleObject()) return;
    const host = state.preview ? previewRoot : roots[state.group.index];
    host.add(schedule.root);
    schedule.root.visible = true;
    activeSchedule = schedule;
    if ($("schedule-session").dataset.room !== state.scene.id) {
      $("schedule-session").dataset.room = state.scene.id;
      $("schedule").open = false;
      $("schedule-info").textContent =
        "Selecciona una clase. Vigencia por confirmar.";
      $("schedule-session").innerHTML =
        '<option value="">Selecciona una sesión</option>' +
        schedule.sessions
          .map(
            (s) =>
              `<option value="${escSession(s.id)}">${escSession(s.dia)} ${s.inicio}–${s.fin} · ${escSession(s.codigo)} ${escSession(s.seccion)}</option>`,
          )
          .join("");
    }
    message(
      state.preview
        ? "Horario 3D de " + roomName + ". Toca una clase."
        : "Horario 3D de " + roomName + " anclado a la tarjeta.",
    );
  } catch (error) {
    if (token !== redrawToken) return;
    objectMode = false;
    await redraw();
    message(
      "No se pudo cargar el horario 3D. Puedes consultar la ficha y volver a intentarlo.",
    );
  }
}
const escSession = escape;
// RoomSchedule se encarga de averiguar qué clase se tocó en el modelo.
function bindSchedulePicking(renderer, camera) {
  renderer.domElement.addEventListener("pointerup", (event) => {
    if (isScheduleObject() && (state.preview || state.tracked))
      activeSchedule?.pick(event, renderer, camera);
  });
}
function groupBy(id) {
  return state.data.groups.find((g) => g.id === id);
}
function findScene(id) {
  return state.data.scenes.find((s) => s.id === id);
}
function wrap(ctx, text, x, y, width, lineHeight) {
  let line = "";
  for (const word of String(text).split(/\s+/)) {
    if (ctx.measureText(line + word).width > width && line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = "";
    }
    line += word + " ";
  }
  if (line) ctx.fillText(line, x, y);
  return y + lineHeight;
}
// Una tarjeta puede agrupar varios lugares; aquí preparamos su selector.
function chooseGroup(group) {
  const changed = state.group?.id !== group.id;
  state.group = group;
  $("zone").textContent = group.title;
  if (changed || !group.scenes.includes(state.scene?.id)) {
    state.scene = findScene(group.scenes[0]);
    state.page = 0;
    objectMode = true;
    $("place").innerHTML = group.scenes
      .map(
        (id) => `<option value="${id}">${escape(findScene(id).title)}</option>`,
      )
      .join("");
  }
  $("controls").hidden = false;
  redraw();
}
// Dibujamos fotos y textos en un canvas que después será la cara del panel 3D.
async function textureForScene() {
  const s = state.scene,
    g = state.group,
    page = state.page;
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1500;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#132137";
  ctx.fillRect(0, 0, 1200, 1500);
  ctx.fillStyle = g.color;
  ctx.fillRect(0, 0, 1200, 18);
  ctx.font = "bold 30px sans-serif";
  ctx.fillText("FC EXPLORER  /  " + g.title.toLocaleUpperCase(), 65, 80);
  ctx.fillStyle = "white";
  ctx.font = "bold 60px sans-serif";
  let y = wrap(ctx, s.title, 65, 175, 1050, 72) + 25;
  const entry = state.data.directory.find((d) => d.scene === s.id);
  const assets = [
    { image: s.image, caption: "Fotografía del ambiente" },
    ...s.gallery,
  ];
  const src = page === 0 ? s.image : assets[(page - 1) % assets.length].image;
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = "../" + src;
    });
    const h = page === 0 ? 390 : 650,
      w = 1070,
      ratio = Math.min(w / img.width, h / img.height);
    ctx.fillStyle = "#0a1526";
    ctx.fillRect(65, y, w, h);
    ctx.drawImage(
      img,
      65 + (w - img.width * ratio) / 2,
      y + (h - img.height * ratio) / 2,
      img.width * ratio,
      img.height * ratio,
    );
    y += h + 55;
  } catch {
    ctx.fillStyle = "#b8c5d5";
    ctx.font = "32px sans-serif";
    ctx.fillText("Fotografía no disponible", 65, y + 70);
    y += 120;
  }
  ctx.fillStyle = "#e4edf8";
  ctx.font = "36px sans-serif";
  if (page === 0) {
    y = wrap(ctx, s.description, 65, y, 1070, 49) + 20;
    ctx.fillStyle = "#b8c5d5";
    ctx.font = "30px sans-serif";
    y = wrap(
      ctx,
      entry?.hours || "Horario pendiente de confirmación.",
      65,
      y,
      1070,
      40,
    );
  } else {
    y = wrap(ctx, assets[(page - 1) % assets.length].caption, 65, y, 1070, 48);
    ctx.fillStyle = "#b8c5d5";
    ctx.font = "29px sans-serif";
    wrap(
      ctx,
      "Documento fotografiado. La vigencia de los horarios debe confirmarse con la facultad.",
      65,
      y + 30,
      1070,
      40,
    );
  }
  ctx.fillStyle = g.color;
  ctx.font = "28px sans-serif";
  ctx.fillText(
    `QUARK TE GUÍA  ·  ${page === 0 ? "INFORMACIÓN" : `FOTO ${page} / ${assets.length}`}`,
    65,
    1395,
  );
  ctx.fillStyle = "#b8c5d5";
  ctx.font = "25px sans-serif";
  wrap(
    ctx,
    `Fuente: ${s.source.file}${s.source.time !== null ? " · " + s.source.time + " s" : ""}`,
    65,
    1440,
    1060,
    30,
  );
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
// Construye la ficha con relieve y el pequeño átomo decorativo.
function panel() {
  const root = new THREE.Group();
  root.position.set(0, 0, 0.22);
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.63, 0.07),
    new THREE.MeshStandardMaterial({
      color: "#8f2449",
      roughness: 0.5,
      metalness: 0.15,
    }),
  );
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1.27, 1.59),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
  );
  face.position.z = 0.038;
  root.add(back, face);
  const atom = new THREE.Group();
  atom.position.set(0.52, 0.86, 0.15);
  atom.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 20, 16),
      new THREE.MeshStandardMaterial({
        color: "#f1b9ce",
        metalness: 0.3,
        roughness: 0.2,
      }),
    ),
  );
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.008, 8, 48),
      new THREE.MeshStandardMaterial({
        color: "#91e2cc",
        metalness: 0.3,
        roughness: 0.2,
      }),
    );
    ring.rotation.set((i * Math.PI) / 3, Math.PI / 4, (i * Math.PI) / 3);
    atom.add(ring);
  }
  root.add(atom);
  root.userData = { face, atom, back };
  panels.push(root);
  return root;
}
// Este contador evita que una carga lenta reemplace una selección más reciente.
let redrawToken = 0;

// Actualiza la ficha y, cuando corresponde, carga el horario de la sala.
async function redraw() {
  if (!state.scene) return;
  const token = ++redrawToken;
  $("place").value = state.scene.id;
  const count = 1 + 1 + state.scene.gallery.length;
  $("page-label").textContent =
    state.page === 0 ? "Ficha 3D" : `Foto ${state.page} de ${count - 1}`;
  const texture = await textureForScene();
  if (token !== redrawToken) {
    texture.dispose();
    return;
  }
  for (const p of panels) {
    const m = p.userData.face.material;
    // Liberamos la textura anterior para no acumular imágenes en la GPU.
    m.map?.dispose();
    m.map = texture.clone();
    m.map.needsUpdate = true;
    m.needsUpdate = true;
  }
  texture.dispose();
  await renderRoomSchedule(token);
}
function transform() {
  for (const p of panels) {
    p.scale.setScalar(state.scale);
    p.rotation.y = state.turn;
  }
}
// Ajusta la vista sin cámara cuando cambia el tamaño o la orientación de pantalla.
function resizePreview() {
  if (!previewRenderer) return;
  previewRenderer.setSize(innerWidth, innerHeight);
  previewCamera.aspect = innerWidth / innerHeight;
  previewCamera.position.z = previewCamera.aspect < 0.75 ? 4.4 : 3.4;
  previewRoot.position.y = previewCamera.aspect < 0.75 ? 0.35 : 0;
  previewCamera.updateProjectionMatrix();
}
// En cada fotograma suavizamos el seguimiento y animamos el átomo.
function animate(time) {
  for (const { anchor, smoother } of smoothAnchors) {
    const matrix = smoother.step(time);
    if (matrix && anchor.visible) anchor.group.matrix.copy(matrix);
  }
  for (const p of panels) p.userData.atom.rotation.y = time / 1400;
}
// Creamos un anclaje por tarjeta: su contenido sigue la posición que estima MindAR.
function buildAnchors() {
  bindSchedulePicking(mindar.renderer, mindar.camera);
  mindar.scene.add(new THREE.HemisphereLight(0xffffff, 0x6f7396, 2));
  const lamp = new THREE.DirectionalLight(0xffffff, 2);
  lamp.position.set(1, 2, 3);
  mindar.scene.add(lamp);
  for (const g of state.data.groups) {
    const anchor = mindar.addAnchor(g.index),
      root = panel();
    anchor.group.add(root);
    roots.push(root);
    root.visible = false;
    const smoother = new PoseSmoother();
    smoothAnchors.push({ anchor, smoother });
    const activate = () => {
      if (!state.running || state.decoded !== g.id) return;
      root.visible = true;
      state.tracked = true;
      if (state.group?.id !== g.id || $("controls").hidden) chooseGroup(g);
      $("tracking").textContent = "Detectado";
      $("tracking").dataset.found = "true";
      message(
        "Ficha 3D anclada. Mueve el móvil suavemente para ver el relieve.",
      );
    };
    // Mostramos el contenido al detectar la tarjeta y pedimos reenfocarla al perderla.
    anchor.onTargetFound = activate;
    anchor.onTargetUpdate = () => {
      if (anchor.visible) smoother.target(anchor.group.matrix);
      root.visible = anchor.visible && state.decoded === g.id;
      if (root.visible && (!state.tracked || state.group?.id !== g.id))
        activate();
    };
    anchor.onTargetLost = () => {
      smoother.reset();
      if (state.group?.id !== g.id) return;
      state.tracked = false;
      $("tracking").textContent = "Buscando…";
      $("tracking").dataset.found = "false";
      message(
        "Vuelve a enfocar la tarjeta completa para recuperar la ficha 3D.",
      );
    };
  }
  transform();
}
// Revisamos una imagen reducida de la cámara cada 800 ms para identificar el QR.
function startQRReader() {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  canvas.width = 480;
  canvas.height = 360;
  scanTimer = setInterval(() => {
    const v = mindar?.video;
    if (!state.running || !v || v.readyState < 2) return;
    canvas.height = Math.round((480 * v.videoHeight) / v.videoWidth) || 360;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const code = jsQR(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data,
      canvas.width,
      canvas.height,
      { inversionAttempts: "dontInvert" },
    );
    if (!code) return;
    const g = state.data.groups.find((g) => g.uri === code.data);
    if (!g) return;
    if (state.decoded !== g.id) {
      state.tracked = false;
      state.decoded = g.id;
      for (const root of roots) root.visible = false;
    }
    // Como las tarjetas comparten títulos, seguimos solo la que indica el QR leído.
    mindar.controller.interestedTargetIndex = g.index;
    mindar.controller.trackingStates.forEach((tracking, index) => {
      if (index !== g.index) {
        tracking.isTracking = false;
        tracking.showing = false;
        tracking.trackCount = 0;
      }
    });
    $("decoded").textContent = `QR: ${g.title}`;
    if (!state.tracked)
      message(
        "QR leído. Mantén la tarjeta completa dentro de la cámara para activar el anclaje 3D.",
      );
  }, 800);
}
// Detiene la cámara y el renderizado para volver al inicio sin dejarlos activos.
async function stop() {
  state.running = false;
  state.tracked = false;
  clearInterval(scanTimer);
  for (const { smoother } of smoothAnchors) smoother.reset();
  $("more").open = false;
  for (const schedule of Object.values(roomSchedules))
    schedule.root.visible = false;
  activeSchedule = null;
  $("schedule").hidden = true;
  if (mindar) {
    mindar.renderer.setAnimationLoop(null);
    mindar.controller?.stopProcessVideo();
    mindar.controller?.worker?.terminate();
    mindar.video?.srcObject?.getTracks().forEach((track) => track.stop());
    mindar.video?.remove();
    for (const a of mindar.anchors) {
      a.group.visible = false;
      a.visible = false;
    }
    // Liberamos las texturas internas de TensorFlow antes de volver a escanear.
    mindar.controller?.inputLoader?.dispose?.();
  }
  if (previewRenderer) {
    previewRenderer.setAnimationLoop(null);
    previewRenderer.domElement.remove();
    previewRenderer.dispose();
    previewRenderer = null;
  }
  $("preview-picker").hidden = true;
  $("start").hidden = false;
  $("stop").hidden = true;
  $("preview").hidden = false;
  $("home").hidden = false;
  $("controls").hidden = true;
  $("tracking").textContent = "Listo";
  $("tracking").dataset.found = "false";
  state.preview = false;
  message("Abre Escanear para reconocer una de las cinco tarjetas.");
}
// Inicia MindAR, abre la cámara y pone en marcha el lector QR y el dibujo 3D.
async function start() {
  if (state.busy || state.running) return;
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    message("La cámara requiere la app Android o abrir esta página por HTTPS.");
    return;
  }
  state.busy = true;
  $("start").disabled = true;
  message("Preparando cámara y MindAR…");
  try {
    if (!mindar) {
      mindar = new MindARThree({
        container: $("ar-view"),
        // Este archivo contiene las imágenes de las tarjetas preparadas para MindAR.
        imageTargetSrc: "targets.mind",
        maxTrack: 1,
        uiLoading: "no",
        uiScanning: "no",
        uiError: "no",
        // Filtro de seguimiento y espera para confirmar o perder una tarjeta.
        filterMinCF: 0.001,
        filterBeta: 1,
        warmupTolerance: 8,
        missTolerance: 12,
      });
      mindar.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      mindar.renderer.outputColorSpace = THREE.SRGBColorSpace;
      buildAnchors();
    }
    state.running = true;
    state.decoded = null;
    await mindar.start();
    if (!state.running) {
      await stop();
      return;
    }
    // Esperamos un QR válido antes de empezar a buscar su tarjeta con MindAR.
    mindar.controller.interestedTargetIndex = -2;
    $("home").hidden = true;
    $("start").hidden = true;
    $("stop").hidden = false;
    $("preview").hidden = true;
    $("tracking").textContent = "Buscando…";
    message(
      "Apunta a una tarjeta completa, con el QR y la fotografía visibles.",
    );
    mindar.renderer.setAnimationLoop((t) => {
      animate(t);
      mindar.renderer.render(mindar.scene, mindar.camera);
    });
    startQRReader();
  } catch (e) {
    await stop();
    message(
      e?.name === "NotAllowedError"
        ? "Permiso de cámara denegado. Actívalo en los ajustes de la app e inténtalo otra vez."
        : "No se pudo iniciar la cámara: " +
            (e?.message ||
              "Comprueba el permiso y la disponibilidad de la cámara."),
    );
  } finally {
    state.busy = false;
    $("start").disabled = false;
  }
}
// Permite consultar los mismos objetos sin cámara ni seguimiento de una tarjeta.
async function preview() {
  await stop();
  state.preview = true;
  $("home").hidden = true;
  $("start").hidden = true;
  $("stop").hidden = false;
  $("preview").hidden = true;
  $("preview-picker").hidden = false;
  previewRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  previewRenderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  previewRenderer.setSize(innerWidth, innerHeight);
  previewRenderer.outputColorSpace = THREE.SRGBColorSpace;
  $("ar-view").append(previewRenderer.domElement);
  previewScene = new THREE.Scene();
  previewCamera = new THREE.PerspectiveCamera(
    45,
    innerWidth / innerHeight,
    0.01,
    100,
  );
  previewCamera.position.set(0, 0, innerWidth / innerHeight < 0.75 ? 4.4 : 3.4);
  previewScene.add(new THREE.HemisphereLight(0xffffff, 0x6f7396, 2));
  const lamp = new THREE.DirectionalLight(0xffffff, 2);
  lamp.position.set(1, 2, 3);
  previewScene.add(lamp);
  if (!previewRoot) previewRoot = panel();
  previewScene.add(previewRoot);
  previewRoot.position.z = 0;
  resizePreview();
  transform();
  bindSchedulePicking(previewRenderer, previewCamera);
  chooseGroup(groupBy($("preview-group").value) || state.data.groups[0]);
  $("tracking").textContent = "Sin cámara";
  message(
    "Vista de consulta. Para anclar la ficha a una tarjeta, detén esta vista y pulsa Escanear.",
  );
  previewRenderer.setAnimationLoop((t) => {
    animate(t);
    previewRenderer.render(previewScene, previewCamera);
  });
}
// Conectamos los botones con el escaneo, los horarios y las páginas de la ficha.
$("start").onclick = start;
$("stop").onclick = stop;
$("preview").onclick = () =>
  preview().catch((e) => message("Vista 3D no disponible: " + e.message));
$("place").onchange = (e) => {
  state.scene = findScene(e.target.value);
  state.page = 0;
  objectMode = true;
  redraw();
};
$("object-toggle").onclick = () => {
  objectMode = !isScheduleObject();
  state.page = 0;
  redraw();
};
$("schedule-session").onchange = (e) => {
  const session = activeSchedule?.lookup?.get(e.target.value);
  if (session) showSession(session);
};
$("next-page").onclick = () => {
  state.page = (state.page + 1) % (2 + state.scene.gallery.length);
  redraw();
};
$("previous-page").onclick = () => {
  const n = 2 + state.scene.gallery.length;
  state.page = (state.page + n - 1) % n;
  redraw();
};
$("rotate").onclick = () => {
  state.turn = state.turn === 0 ? -0.28 : 0;
  transform();
};
$("size").oninput = (e) => {
  state.scale = +e.target.value;
  transform();
};
$("preview-group").onchange = (e) => chooseGroup(groupBy(e.target.value));
window.addEventListener("resize", resizePreview);
// Al salir de la página o dejarla en segundo plano, apagamos el visor.
document.addEventListener("visibilitychange", () => {
  if (document.hidden && (state.running || state.preview)) stop();
});
window.addEventListener("pagehide", () => {
  if (state.running || state.preview) stop();
});
// Carga los lugares y las zonas desde content.json y habilita el inicio del visor.
async function init() {
  try {
    const response = await fetch("content.json");
    if (!response.ok) throw Error("Contenido no encontrado");
    state.data = await response.json();
    $("preview-group").innerHTML = state.data.groups
      .map((g) => `<option value="${g.id}">${escape(g.title)}</option>`)
      .join("");
    const requested = new URLSearchParams(location.hash.slice(1)).get("group");
    if (groupBy(requested)) $("preview-group").value = requested;
    $("start").disabled = false;
    $("preview").disabled = false;
    message(
      "Listo. Necesitas mostrar una de las cinco tarjetas en otra pantalla o en papel.",
    );
  } catch (e) {
    message("No se pudo preparar la experiencia: " + e.message);
  }
}
init();
