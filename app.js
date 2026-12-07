/* Traductor para dos celulares. El código de sala va en el # del enlace y no se envía al servidor de la página. */
(() => {
  "use strict";
  const API = "https://byvksayclqnmimovvrpd.supabase.co/functions/v1/traductor-vivo";
  const $ = (id) => document.getElementById(id);
  const par = new URLSearchParams(location.hash.slice(1));
  const guarda = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const lee = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const SALA = par.get("s") || lee("trad_sala") || "";
  const YO = (par.get("yo") || lee("trad_yo")) === "ko" ? "ko" : "es";
  if (SALA) { guarda("trad_sala", SALA); guarda("trad_yo", YO); }
  const YOID = Math.random().toString(36).slice(2, 10);

  const T = {
    es: {
      hablar: "Hablar", hablarS: "Toca y habla. Toca al terminar", graba: "Escuchando…", grabaS: "Toca para enviar",
      hablarKo: "한국어로 말하기", hablarKoS: "누르고 말씀하세요. 끝나면 다시 누르세요", grabaKo: "듣고 있어요…", grabaKoS: "누르면 전송돼요",
      teclado: "Escribir", enviar: "Enviar", ph: "Escribe en español", voz: "Voz", uno: "1 celular", qr: "Invitar",
      vacio: "Toca Invitar y que la otra persona escanee el código con su cámara. Luego toca Hablar.",
      conecta: "Conectando…", solo: "Falta la otra persona", juntos: "Los dos conectados", caido: "Sin conexión. Reintentando…",
      habla: "Está hablando…", traduce: "Traduciendo…", dudoso: "Puede tener un error. Pide que lo repita.", oir: "Oír",
      qrT: "Que escanee este código con la cámara de su celular", copiar: "Copiar enlace", copiado: "Copiado", cerrar: "Cerrar",
      reint: "Reintentar", e_mic: "No hay permiso para el micrófono. Actívalo en el navegador o escribe.", e_nada: "No se oyó nada. Acércate e intenta otra vez.",
      e_red: "No llegó. Revisa internet y reintenta.", e_clave: "Falta la clave de Gemini en Supabase.", e_claveMala: "Gemini rechazó la clave. Revísala en Supabase.",
      e_lim: "Se llegó al límite de Gemini. Espera un minuto.", e_sala: "Este enlace no es válido.", e_corto: "Muy corto. Toca, habla y vuelve a tocar.",
    },
    ko: {
      hablar: "말하기", hablarS: "누르고 말씀하세요. 끝나면 다시 누르세요", graba: "듣고 있어요…", grabaS: "누르면 전송돼요",
      hablarKo: "Hablar en español", hablarKoS: "Toca y habla. Toca al terminar", grabaKo: "Escuchando…", grabaKoS: "Toca para enviar",
      teclado: "입력", enviar: "전송", ph: "한국어로 입력하세요", voz: "음성", uno: "한 대로", qr: "초대",
      vacio: "아래 버튼을 누르고 한국어로 말씀하세요. 번역이 두 휴대폰에 함께 표시됩니다.",
      conecta: "연결 중…", solo: "상대방을 기다리는 중", juntos: "두 분 모두 연결됨", caido: "연결이 끊겼어요. 다시 연결 중…",
      habla: "상대방이 말하는 중…", traduce: "번역 중…", dudoso: "번역이 정확하지 않을 수 있어요. 다시 확인해 주세요.", oir: "듣기",
      qrT: "상대방 휴대폰 카메라로 이 코드를 스캔해 주세요", copiar: "링크 복사", copiado: "복사됨", cerrar: "닫기",
      reint: "다시 시도", e_mic: "마이크 권한이 없어요. 브라우저에서 허용하거나 글로 입력해 주세요.", e_nada: "소리가 들리지 않았어요. 가까이에서 다시 말씀해 주세요.",
      e_red: "전송되지 않았어요. 인터넷을 확인하고 다시 시도해 주세요.", e_clave: "번역 설정이 아직 준비되지 않았어요.", e_claveMala: "번역 설정에 문제가 있어요.",
      e_lim: "사용 한도에 도달했어요. 1분 후 다시 시도해 주세요.", e_sala: "유효하지 않은 링크예요.", e_corto: "너무 짧아요. 누르고 말씀하신 뒤 다시 눌러 주세요.",
    },
  }[YO];

  document.documentElement.lang = YO;
  const otroIdioma = YO === "es" ? "ko" : "es";
  let vozAuto = false, unSolo = false, canal = null, pares = 0, estadoRed = "conecta";
  let mensajes = [];
  try { mensajes = JSON.parse(lee("trad_charla_" + SALA) || "[]").slice(-80); } catch {}
  // Todo mensaje con hora igual o anterior a esta marca está borrado, aunque el otro celular lo vuelva a mandar.
  let borrado = +lee("trad_borrado_" + SALA) || 0;
  mensajes = mensajes.filter((m) => m.hora > borrado);

  // ---------- textos ----------
  $("bVoz").textContent = T.voz; $("bUno").textContent = T.uno; $("bQR").textContent = T.qr;
  $("teclado").textContent = T.teclado; $("bEnviar").textContent = T.enviar; $("texto").placeholder = T.ph;
  $("vacio").textContent = T.vacio; $("qrT").textContent = T.qrT; $("bCopiar").textContent = T.copiar; $("bCerrar").textContent = T.cerrar;
  $("bReintentar").textContent = T.reint;

  function pintaEstado() {
    const juntos = estadoRed === "ok" && pares > 0;
    $("punto").className = estadoRed === "caido" ? "no" : juntos ? "si" : "";
    $("estadoT").textContent = estadoRed === "ok" ? (juntos ? T.juntos : T.solo) : T[estadoRed];
  }
  function pintaBoton(el, sufijo, graba) {
    el.replaceChildren();
    const s = document.createElement("small");
    el.append(T[(graba ? "graba" : "hablar") + sufijo], s);
    s.textContent = T[(graba ? "grabaKoS" : "hablarKoS").replace("Ko", sufijo)];
    el.classList.toggle("graba", graba);
  }
  function falla(clave, reintento) {
    if (!clave) { $("falla").hidden = true; return; }
    $("fallaT").textContent = T[clave] || T.e_red;
    $("bReintentar").hidden = !reintento;
    $("bReintentar").onclick = reintento ? () => { falla(null); reintento(); } : null;
    $("falla").hidden = false;
    if (!reintento) setTimeout(() => { if (!$("bReintentar").onclick) $("falla").hidden = true; }, 6000);
  }

  // ---------- charla ----------
  function burbuja(m) {
    const mia = m.de === YO;
    const d = document.createElement("div");
    d.className = "m " + (mia ? "mia" : "otra");
    d.dataset.id = m.id;
    const g = document.createElement("div"); g.className = "g";
    const p = document.createElement("div"); p.className = "p";
    // Con dos celulares, en grande va mi idioma. Con uno solo, en grande va siempre la traducción.
    const orig = mia && !unSolo;
    g.textContent = orig ? m.original : m.traduccion; g.lang = mia && unSolo ? otroIdioma : YO;
    p.textContent = orig ? m.traduccion : m.original; p.lang = mia && unSolo ? YO : otroIdioma;
    d.append(g, p);
    if (m.dudoso) { const x = document.createElement("div"); x.className = "d"; x.textContent = T.dudoso; d.append(x); }
    if ("speechSynthesis" in window) {
      const v = document.createElement("button"); v.className = "voz"; v.type = "button"; v.textContent = T.oir;
      v.onclick = () => decir(m.traduccion, m.de === "es" ? "ko" : "es");
      d.append(v);
    }
    return d;
  }
  function agrega(m, nuevo = true) {
    if (!m || typeof m.id !== "string" || typeof m.original !== "string" || typeof m.traduccion !== "string") return;
    if (mensajes.some((x) => x.id === m.id)) return;
    const limpio = { id: m.id, de: m.de === "ko" ? "ko" : "es", original: m.original, traduccion: m.traduccion, dudoso: !!m.dudoso, hora: +m.hora || Date.now() };
    // El modelo a veces se come la sílaba «시» en estos dos verbos de cortesía.
    if (limpio.de === "es") limpio.traduccion = limpio.traduccion.replace(/(^|\s)(드|모)러(?=\s*(가|갈|간|갔|오|올|와|왔))/g, "$1$2시러");
    if (limpio.hora <= borrado) return;
    mensajes.push(limpio);
    mensajes.sort((a, b) => a.hora - b.hora);
    mensajes = mensajes.slice(-80);
    guarda("trad_charla_" + SALA, JSON.stringify(mensajes));
    pintaCharla();
    if (nuevo && vozAuto && (limpio.de !== YO || unSolo)) decir(limpio.traduccion, limpio.de === "es" ? "ko" : "es");
    if (nuevo && limpio.de !== YO && navigator.vibrate) navigator.vibrate(40);
  }
  function borra(hasta) {
    if (!(hasta > borrado) || hasta > Date.now() + 864e5) return;
    borrado = hasta; guarda("trad_borrado_" + SALA, String(borrado));
    mensajes = mensajes.filter((m) => m.hora > borrado);
    guarda("trad_charla_" + SALA, JSON.stringify(mensajes));
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    pintaCharla();
  }
  $("bBorrar").onclick = () => {
    if (!mensajes.length || !confirm("¿Borrar toda la conversación en los dos celulares? No se puede recuperar.")) return;
    // Se usa la hora del último mensaje (la pone el servidor), no la del celular, que puede estar adelantada.
    borra(Math.max(...mensajes.map((m) => m.hora)));
    emite("borra", { hasta: borrado });
  };
  function pintaCharla() {
    const c = $("charla");
    $("bBorrar").hidden = YO !== "es" || !mensajes.length;
    $("vacio").hidden = mensajes.length > 0;
    c.querySelectorAll(".m").forEach((e) => e.remove());
    c.append(...mensajes.map(burbuja));
    c.scrollTop = c.scrollHeight;
  }
  function decir(texto, idioma) {
    if (!("speechSynthesis" in window) || grab) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = idioma === "ko" ? "ko-KR" : "es-US";
    const v = speechSynthesis.getVoices().find((x) => x.lang.replace("_", "-").toLowerCase().startsWith(idioma));
    if (v) { u.voice = v; u.lang = v.lang; }
    speechSynthesis.speak(u);
  }

  // ---------- servidor ----------
  async function llama(cuerpo, ms = 45000) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    try {
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, signal: c.signal, body: JSON.stringify({ sala: SALA, ...cuerpo }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error("api"), { codigo: j.error || "red" });
      return j;
    } finally { clearTimeout(t); }
  }
  function claveError(e) {
    const c = e.codigo || "";
    if (c === "falta_clave") return "e_clave";
    if (c === "gemini_400" || c === "gemini_401" || c === "gemini_403") return "e_claveMala";
    if (c === "gemini_429" || c === "muchas") return "e_lim";
    if (c === "sala") return "e_sala";
    return "e_red";
  }
  // A veces un envío se pierde antes de llegar al servidor: se repite solo, con el mismo id para no duplicar.
  async function insiste(cuerpo) {
    const fijos = ["falta_clave", "gemini_400", "gemini_401", "gemini_403", "gemini_429", "muchas", "sala", "largo", "vacio", "formato"];
    for (let i = 1; ; i++) {
      try { return await llama(cuerpo, 22000); }
      catch (e) {
        if (i >= 3 || fijos.includes(e.codigo)) throw e;
        await new Promise((r) => setTimeout(r, 500 * i));
      }
    }
  }
  let pendientes = 0;
  async function traduce(carga, de) {
    const id = YOID + "-" + Date.now();
    pendientes++; aviso("traduce"); pintaOtro();
    try {
      const previos = mensajes.slice(-6).map(({ de, original }) => ({ de, original }));
      const m = await insiste({ id, de, previos, ...carga });
      if (!m.original) falla("e_nada");
      else { agrega(m); emite("mensaje", m); }
    } catch (e) {
      falla(claveError(e), () => traduce(carga, de));
    } finally { pendientes--; aviso("libre"); pintaOtro(); }
  }

  // ---------- los dos celulares ----------
  let otroHace = "libre", otroT = 0;
  function emite(event, payload) { try { if (canal && estadoRed === "ok") canal.send({ type: "broadcast", event, payload }); } catch {} }
  function aviso(hace) { emite("hace", { yo: YOID, hace }); }
  function pintaOtro() {
    $("otro").textContent = pendientes ? T.traduce : otroHace === "habla" ? T.habla : otroHace === "traduce" ? T.traduce : "";
  }
  async function conecta() {
    if (!SALA) { estadoRed = "caido"; $("estadoT").textContent = T.e_sala; falla("e_sala"); return; }
    let c;
    try { c = await llama({ accion: "config" }, 12000); }
    catch (e) {
      if (e.codigo === "sala") { falla("e_sala"); return; }
      estadoRed = "caido"; pintaEstado(); setTimeout(conecta, 3000); return;
    }
    if (!c.clave) falla("e_clave");
    const sb = window.supabase.createClient(c.url, c.anon, { auth: { persistSession: false, autoRefreshToken: false } });
    canal = sb.channel(c.tema, { config: { broadcast: { self: false }, presence: { key: YOID } } });
    canal
      .on("broadcast", { event: "mensaje" }, ({ payload }) => { otroHace = "libre"; pintaOtro(); agrega(payload); })
      .on("broadcast", { event: "hace" }, ({ payload }) => {
        if (!payload || payload.yo === YOID) return;
        otroHace = payload.hace; pintaOtro(); clearTimeout(otroT);
        otroT = setTimeout(() => { otroHace = "libre"; pintaOtro(); }, 70000);
      })
      .on("broadcast", { event: "borra" }, ({ payload }) => borra(payload?.hasta))
      .on("broadcast", { event: "pide" }, ({ payload }) => { borra(payload?.borrado); emite("historial", { lista: mensajes.slice(-30), borrado }); })
      .on("broadcast", { event: "historial" }, ({ payload }) => { borra(payload?.borrado); (payload?.lista || []).forEach((m) => agrega(m, false)); })
      .on("presence", { event: "sync" }, () => {
        pares = Object.keys(canal.presenceState()).filter((k) => k !== YOID).length; pintaEstado();
      })
      .subscribe((s) => {
        if (s === "SUBSCRIBED") { estadoRed = "ok"; canal.track({ idioma: YO }); emite("pide", { borrado }); }
        else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") estadoRed = "caido";
        pintaEstado();
      });
  }

  // ---------- micrófono ----------
  let flujo = null, grab = null, pideMic = null;
  async function mic() {
    if (flujo && flujo.getAudioTracks().some((t) => t.readyState === "live")) return flujo;
    if (!pideMic) {
      pideMic = navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true, echoCancellation: true, autoGainControl: true } })
        .then((f) => (flujo = f)).finally(() => { pideMic = null; });
    }
    return pideMic;
  }
  function sueltaMic() { if (flujo && !grab) { flujo.getTracks().forEach((t) => t.stop()); flujo = null; } }

  async function aWav(blob) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    let buf;
    try {
      const datos = await blob.arrayBuffer();
      buf = await new Promise((ok, mal) => { const p = ctx.decodeAudioData(datos, ok, mal); if (p && p.catch) p.catch(mal); });
    } finally { ctx.close(); }
    const n = Math.ceil(buf.duration * 16000);
    const off = new OfflineAudioContext(1, n, 16000);
    const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
    const x = (await off.startRendering()).getChannelData(0);
    let pico = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > pico) pico = a; }
    const gan = pico > 0.001 ? Math.min(0.9 / pico, 8) : 1;
    const v = new DataView(new ArrayBuffer(44 + x.length * 2));
    const s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    s(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, x.length * 2, true);
    for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i] * gan)) * 32767, true);
    const b = new Uint8Array(v.buffer); let t = "";
    for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
    return { b64: btoa(t), pico, seg: buf.duration };
  }

  function aB64(blob) {
    return new Promise((ok, mal) => {
      const l = new FileReader();
      l.onload = () => ok(String(l.result).split(",").pop()); l.onerror = mal;
      l.readAsDataURL(blob);
    });
  }

  async function empieza(de, el, sufijo) {
    if (grab) return;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    const g = (grab = { de, el, sufijo, trozos: [], rec: null, fin: false });
    pintaBoton(el, sufijo, true); falla(null);
    let f;
    try { f = await mic(); } catch { grab = null; pintaBoton(el, sufijo, false); falla("e_mic"); return; }
    if (g.fin) { grab = null; pintaBoton(el, sufijo, false); return; }
    const tipo = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    g.rec = new MediaRecorder(f, tipo ? { mimeType: tipo, audioBitsPerSecond: 32000 } : undefined);
    g.rec.ondataavailable = (e) => { if (e.data.size) g.trozos.push(e.data); };
    g.rec.onstop = async () => {
      clearTimeout(g.tope);
      grab = null; pintaBoton(el, sufijo, false);
      try {
        const blob = new Blob(g.trozos, { type: g.rec.mimeType });
        const w = await aWav(blob);
        if (w.seg < 0.5) { aviso("libre"); falla("e_corto"); return; }
        if (w.pico < 0.004) { aviso("libre"); falla("e_nada"); return; }
        // Comprimido pesa unas 8 veces menos. Si la voz quedó muy baja, va el WAV, que lleva el volumen corregido.
        const chico = /webm/.test(g.rec.mimeType) && w.pico >= 0.08;
        traduce(chico ? { audio: await aB64(blob), mime: "audio/webm" } : { audio: w.b64, mime: "audio/wav" }, de);
      } catch { aviso("libre"); falla("e_corto"); }
    };
    g.rec.start();
    aviso("habla");
    g.tope = setTimeout(() => termina(), 60000);
  }
  function termina() {
    const g = grab; if (!g || g.fin) return;
    g.fin = true;
    if (g.rec && g.rec.state !== "inactive") setTimeout(() => g.rec.state !== "inactive" && g.rec.stop(), 250);
  }
  // Tocar (empieza/termina) o mantener presionado: funcionan las dos formas.
  function boton(el, de, sufijo) {
    let t0 = 0, inicio = false;
    pintaBoton(el, sufijo, false);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (grab) { inicio = false; if (grab.el === el) termina(); return; }
      inicio = true; t0 = Date.now();
      try { el.setPointerCapture(e.pointerId); } catch {}
      empieza(de, el, sufijo);
    });
    const suelta = () => { if (inicio && Date.now() - t0 > 600) termina(); inicio = false; };
    el.addEventListener("pointerup", suelta);
    el.addEventListener("pointercancel", suelta);
    el.addEventListener("keydown", (e) => {
      if (e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault(); grab ? termina() : empieza(de, el, sufijo);
    });
  }
  boton($("hablarA"), YO, "");
  boton($("hablarB"), otroIdioma, "Ko");

  // ---------- otros botones ----------
  $("bVoz").onclick = () => { vozAuto = !vozAuto; $("bVoz").setAttribute("aria-pressed", vozAuto); if (vozAuto && "speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance("")); };
  $("bUno").onclick = () => { unSolo = !unSolo; $("bUno").setAttribute("aria-pressed", unSolo); $("hablarB").hidden = !unSolo; document.body.classList.toggle("uno", unSolo); pintaCharla(); };
  $("teclado").onclick = () => { const e = $("escribir"); e.hidden = !e.hidden; if (!e.hidden) $("texto").focus(); };
  $("escribir").onsubmit = (e) => { e.preventDefault(); const t = $("texto").value.trim(); if (!t) return; $("texto").value = ""; traduce({ texto: t }, YO); };
  $("texto").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("escribir").requestSubmit(); } };
  const enlace = () => location.origin + location.pathname + "#s=" + encodeURIComponent(SALA) + "&yo=" + otroIdioma;
  $("bQR").onclick = () => {
    $("capa").hidden = false;
    try { const q = qrcode(0, "M"); q.addData(enlace()); q.make(); $("qr").innerHTML = q.createSvgTag({ cellSize: 6, margin: 12, scalable: true }); } catch { $("qr").textContent = enlace(); }
  };
  $("bCerrar").onclick = () => { $("capa").hidden = true; };
  $("bCopiar").onclick = async () => { try { await navigator.clipboard.writeText(enlace()); $("bCopiar").textContent = T.copiado; } catch { $("qr").textContent = enlace(); } };

  // ---------- pantalla encendida y reconexión ----------
  let luz = null;
  async function despierta() { try { luz = await navigator.wakeLock?.request("screen"); } catch {} }
  document.addEventListener("pointerdown", () => { if (!luz || luz.released) despierta(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { despierta(); setTimeout(() => emite("pide", { borrado }), 1500); }
    else { termina(); setTimeout(sueltaMic, 1500); }
  });

  pintaEstado(); pintaCharla(); conecta();
})();
