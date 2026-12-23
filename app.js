// =========================================================================
// 1. CONFIGURACIÓN Y PARÁMETROS DE ENTORNO
// =========================================================================
const urlParams = new URLSearchParams(window.location.search);
const urlPuesto = urlParams.get("puesto") || "LINEA-X";
let urlOrigen = urlParams.get("origen") || "B-J";
let urlEstadoOrigen = urlParams.get("estado") || "NOR";

// Endpoints Productivos (Descomenta los de prueba si deseas testear en paralelo)

const URL_GOOGLE_APP = "https://script.google.com/macros/s/AKfycbwgXz11ga0JPKWNq98gkaXn0t-N_yO4ZcMgD15Y3V3pIfnau42443kooNknmoFRFZBf/exec"; 
               // RLX2 "https://script.google.com/macros/s/AKfycbxr99JSJhnXWkz_-6r-9GyObu79BnLxKHqw-1FjZpH6AaEWR-uFOf8tDSwSarCJ8WNz/exec"; 
               // RLX  "https://script.google.com/macros/s/AKfycbwgXz11ga0JPKWNq98gkaXn0t-N_yO4ZcMgD15Y3V3pIfnau42443kooNknmoFRFZBf/exec";
    
const URL_GOOGLE_CORREO = "https://script.google.com/macros/s/AKfycbwFXgvLhGo4joBmyhnkXz82nM0QIiurl_DTX6jUOZ5d4fQS64bbNH0WoHUl1Vqp77g/exec";   
            // CORREOS2   "https://script.google.com/macros/s/AKfycbz3MxCCvJDInDWPQSyK0Rn1GZj8SbcHmY-p0MXyFyIRRnGugmiY8fdOj3wnaeNDkCNsqQ/exec";
              // CORREOS  "https://script.google.com/macros/s/AKfycbwFXgvLhGo4joBmyhnkXz82nM0QIiurl_DTX6jUOZ5d4fQS64bbNH0WoHUl1Vqp77g/exec"; 
    
const URL_GANTT = "https://script.google.com/macros/s/AKfycbxoDJlOxRApjJQHiODdqQR-7hNx6zBAe2p6hG23pgTMB_eKI29Azy7caV9Vk6Cc7fU/exec?puesto=";  
        // GANTT2 "https://script.google.com/macros/s/AKfycbxkkOzNcsfoj6bNWR0oREAIURDaexM11mCGx0NTGGpcfCzqD1ga6wKtDSlcplTQ9h2Sqw/exec?puesto=";
         // GANTT "https://script.google.com/macros/s/AKfycbxoDJlOxRApjJQHiODdqQR-7hNx6zBAe2p6hG23pgTMB_eKI29Azy7caV9Vk6Cc7fU/exec?puesto=";

const URL_REZAGADOS = "https://script.google.com/macros/s/AKfycbyliKLdJlN7Z75La1z16gPn_u8EvepL6HDym7t3ETziyVa5Glt6UNkkWKbXtRlfZHjE2g/exec?accion=rezagados";
    // RLX2 ARRANQUE  "https://script.google.com/macros/s/AKfycbxtPWs1llOs0UWyOQ7V6vITw6WtsJW4IW1J1hguaryHyO6wH3FXFkEZ39NI_sUMMnCJ/exec?accion=rezagados";
    //  RLX_Arranque  "https://script.google.com/macros/s/AKfycbyliKLdJlN7Z75La1z16gPn_u8EvepL6HDym7t3ETziyVa5Glt6UNkkWKbXtRlfZHjE2g/exec?accion=rezagados";


const MAPA_ICONOS = {
  "OK": "&#128994;",
  "A-RQ": "&#128296;",
  "GAS": "&#128167;",
  "ELEC": "&#9889;",
  "MCHD": "&#9881;",
  "EMB": "&#128230;",
  "PAUSA": "&#9208;",
  "PELIGRO": "&#9888;"
};

// =========================================================================
// 2. ESTADO EN MEMORIA (RAM / LOCALSTORAGE)
// =========================================================================
let botonActivo = "OK";
let botonPrevio = "OK";
let enModoDigitacion = false;
let lineaEnPausa = false;
let camaraActivaHardware = false;
let modoVistaActual = "listado";
let estaProcesandoCola = false;
let fotoEvidenciaBase64 = "";
let PresionaNaranja = false;

let matrizGantt = [];
let histLecturasPRD = JSON.parse(localStorage.getItem("historial_bodega_prd")) || [];
let histRezagadosPRD = [];
let histPausasPRD = JSON.parse(localStorage.getItem("historial_pausas_prd")) || [];
let ultimoHitoTime = Date.now();

// =========================================================================
// 3. SINCRONIZACIÓN INICIAL (GANTT Y REZAGADOS)
// =========================================================================
function cargarMatrizGantt() {
  fetch(URL_GANTT + encodeURIComponent(urlPuesto))
    .then(r => r.json())
    .then(datos => {
      matrizGantt = datos;
      console.log("Matriz GANTT cargada para:", urlPuesto);
    })
    .catch(err => {
      console.error("Error al descargar matriz GANTT:", err);
      alert("Error en carga de Gantt para: " + urlPuesto);
    });
}

function sincronizarRezagadosAlInicio() {
  fetch(URL_REZAGADOS)
    .then(r => r.json())
    .then(datosJSON => {
      histRezagadosPRD = datosJSON;
      localStorage.setItem("historial_rezagados_prd", JSON.stringify(histRezagadosPRD));
      sonarBip750Hz("980", "0.5");
    })
    .catch(err => {
      console.error("Error al recuperar rezagados:", err);
      alert("No se pudo cargar la lista de rezagados al inicio del turno.");
    });
}

// =========================================================================
// 4. CONTROL DE BOTONERA Y LECTURA DE CÓDIGOS
// =========================================================================
function fijarbotonEstado(codigo, boton) {
  document.querySelectorAll(".btn-prd").forEach(b => b.classList.remove("ok-active", "pareto-active"));
  botonActivo = codigo;
  if (boton) {
    boton.classList.add(codigo === "OK" ? "ok-active" : "pareto-active");
  }
}

function procesarLectura(evento) {
  if (evento.key !== "Enter") return;
  procesarCodigoBodega(document.getElementById("txt-lector").value);
}

function procesarCodigoBodega(valorCrudo) {
  const input = document.getElementById("txt-lector");
  const cadenaQR = valorCrudo.trim();
  input.value = cadenaQR;

  if (cadenaQR === "") {
    restaurarBotoneraInferior();
    return;
  }

  if (!cadenaQR.includes("#")) {
    alert("¡CÓDIGO NO VÁLIDO!\n\nAl formato le falta el separador (#). Pruebe de nuevo.");
    input.value = "";
    restaurarBotoneraInferior();
    return;
  }

  const segmentos = cadenaQR.split("#");
  const skuLect = segmentos[0] || "-";
  const serieLect = segmentos[1] || "-";
  const loteLect = segmentos[2] || "-";
  const estadoDestinoLect = botonActivo;
  const destinoDef = (botonActivo === "OK") ? "B-01" : "Z-RCHZ";

  let IDORIGEN = urlOrigen;
  let IDESTADOORIGEN = urlEstadoOrigen;
  let IDCANTREV = 1;

  // Validación contra Matriz GANTT
  const tieneGantt = matrizGantt.find(fila =>
    String(fila[2]).trim() === loteLect.trim() && String(fila[1]).trim() === skuLect.trim()
  );

  const elOrden = document.getElementById("modal-orden");
  if (tieneGantt) {
    IDORIGEN = tieneGantt[3];
    IDESTADOORIGEN = tieneGantt[4];
    if (elOrden) elOrden.style.color = "white";
  } else {
    if (elOrden) elOrden.style.color = "red";
  }

  // Verificación de duplicados y re-revisiones
  const regLeido = histLecturasPRD.find(item => item.qr === cadenaQR && !item.esAnulado);
  const indexRezagado = histRezagadosPRD.findIndex(item => item.qr === cadenaQR && !item.esAnulado);
  const momentoLect = Date.now();

  if (regLeido) {
    const deltaMinutos = (momentoLect - regLeido.id) / (1000 * 60);
    if ((deltaMinutos < 660 && regLeido.estadoDestino === "OK") || regLeido.estadoDestino === estadoDestinoLect) {
      alert(`¡PRODUCTO DUPLICADO!\n\nLa serie [${serieLect}] ya fue registrada hace ${deltaMinutos.toFixed(1)} minutos.`);
      input.value = "";
      restaurarBotoneraInferior();
      return;
    } else {
      IDORIGEN = regLeido.destino;
      IDESTADOORIGEN = regLeido.estadoDestino;
      IDCANTREV = regLeido.cantRev + 1;
    }
  }

  if (indexRezagado !== -1) {
    const regRezagado = histRezagadosPRD[indexRezagado];
    if (regRezagado.estadoDestino === estadoDestinoLect) {
      alert(`¡PRODUCTO REPITE FALLA!\n\nLa falla [${estadoDestinoLect}] ya fue registrada.`);
      input.value = "";
      restaurarBotoneraInferior();
      return;
    } else {
      IDORIGEN = regRezagado.destino;
      IDESTADOORIGEN = regRezagado.estadoDestino;
      IDCANTREV = regRezagado.cantRev + 1;
      regRezagado.esSucedido = true;
    }
  }

  const tiempoTak = Math.round((momentoLect - ultimoHitoTime) / 1000);
  ultimoHitoTime = momentoLect;

  const nuevoRegistro = {
    id: momentoLect,
    puesto: urlPuesto,
    dia: new Date().toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" }),
    hora: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false }),
    origen: IDORIGEN,
    estadoOrigen: IDESTADOORIGEN,
    qr: cadenaQR,
    sku: skuLect,
    serie: serieLect,
    lote: loteLect,
    estadoDestino: estadoDestinoLect,
    destino: destinoDef,
    tiempoSegundos: tiempoTak,
    adicfalla: "",
    adicrpto: "",
    sincronizado: false,
    esAnulado: false,
    cantRev: IDCANTREV,
    urlImagen: "",
    evidenciaBase64: (botonActivo !== "OK") ? fotoEvidenciaBase64 : "",
    esSucedido: false,
    tRepStd: "",
    sincOlap: "nuevo"
  };

  fotoEvidenciaBase64 = "";
  sonarBip750Hz("880", "0.25");

  histLecturasPRD.unshift(nuevoRegistro);
  if (botonActivo !== "OK") histRezagadosPRD.unshift(nuevoRegistro);

  guardarEnMemoriaLocal();
  reprocesarColaPendiente();

  dispararCartelExito(
    loteLect,
    skuLect + (botonActivo !== "OK" ? ` (${botonActivo})` : ""),
    serieLect,
    botonActivo !== "OK"
  );

  restaurarBotoneraInferior();
  fijarbotonEstado("OK", document.getElementById("btn-ok-base"));
  botonPrevio = "OK";
  actualizarTablaVista();
  input.value = "";
}

// =========================================================================
// 5. HARDWARE DE CÁMARA, EVIDENCIA Y ESCÁNER QR
// =========================================================================
let streamActivoBodega = null;
let resolverEsperaEvidencia = null;

function simularToggleCamaraEvidencia() {
  return new Promise(async (resolve) => {
    resolverEsperaEvidencia = resolve;
    document.getElementById("evidencia-cartel-superior").innerHTML = `<span>FOTO ${botonActivo}</span> <span>⚙️</span>`;
    document.getElementById("modal-evidencia-gigante").style.display = "flex";
    camaraActivaHardware = true;

    try {
      streamActivoBodega = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false
      });
      document.getElementById("video-evidencia-stream").srcObject = streamActivoBodega;
    } catch (err) {
      alert("Acceso al hardware bloqueado. Revise permisos de cámara.");
      apagarCamaraHardwareEvidencia();
    }
  });
}

async function confirmarYCapturarFotoLocal() {
  const video = document.getElementById("video-evidencia-stream");
  if (!video) return;

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);

  fotoEvidenciaBase64 = canvas.toDataURL("image/jpeg", 0.75);
  await sonarBip750Hz("980", "0.5");

  if (streamActivoBodega) {
    streamActivoBodega.getTracks().forEach(track => track.stop());
    streamActivoBodega = null;
  }
  document.getElementById("modal-evidencia-gigante").style.display = "none";
  if (resolverEsperaEvidencia) {
  const res = resolverEsperaEvidencia;
  resolverEsperaEvidencia = null;
  res(true); // Foto tomada -> continúa hacia el escáner QR
  }
}

async function confirmarYCapturarFotoLocal() {
  const video = document.getElementById("video-evidencia-stream");
  if (!video) return;

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);

  fotoEvidenciaBase64 = canvas.toDataURL("image/jpeg", 0.75);
  await sonarBip750Hz("980", "0.5");

  if (streamActivoBodega) {
    streamActivoBodega.getTracks().forEach(track => track.stop());
    streamActivoBodega = null;
  }
  document.getElementById("modal-evidencia-gigante").style.display = "none";

  if (resolverEsperaEvidencia) {
    const res = resolverEsperaEvidencia;
    resolverEsperaEvidencia = null;
    res(true); // Foto tomada -> continúa hacia el escáner QR
  }
}

function apagarCamaraHardwareEvidencia() {
  if (streamActivoBodega) {
    streamActivoBodega.getTracks().forEach(track => track.stop());
    streamActivoBodega = null;
  }
  document.getElementById("modal-evidencia-gigante").style.display = "none";
  camaraActivaHardware = false;
  fotoEvidenciaBase64 = "";
  sonarBip750Hz("1280", "0.3");
  restaurarBotoneraInferior();

  if (resolverEsperaEvidencia) {
    const res = resolverEsperaEvidencia;
    resolverEsperaEvidencia = null;
    res(false); // Cancelado -> aborta apertura de QR
  }
}

window.addEventListener("keydown", function (event) {
  const modalVisible = document.getElementById("modal-evidencia-gigante");
  if (modalVisible && modalVisible.style.display === "flex") {
    if (["Enter", "VolumeUp", "VolumeDown"].includes(event.key) || [13, 24, 25].includes(event.keyCode)) {
      event.preventDefault();
      document.getElementById("btn-tomar-foto")?.click();
    }
  }
});

const EscanerBodega = (() => {
  const detector = ("BarcodeDetector" in window) ? new BarcodeDetector({ formats: ["qr_code"] }) : null;
  const modal = document.getElementById("modal-escaneo-gigante");
  const cartel = document.getElementById("escaneo-cartel-superior");
  const video = document.getElementById("video-bodega-stream");

  let stream = null;
  let timerId = null;
  let activo = false;
  let ocupado = false;

  async function cicloDeteccion() {
    if (!activo || ocupado || !detector) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      ocupado = true;
      try {
        const codigos = await detector.detect(video);
        if (!activo) return;
        if (codigos.length > 0) {
          const valorQR = codigos[0].rawValue;
          detener(false);
          procesarCodigoBodega(valorQR);
          return;
        }
      } finally {
        ocupado = false;
      }
    }
    if (activo) timerId = setTimeout(cicloDeteccion, 150);
  }

  async function iniciar(etiqueta, iconoHtml) {
    if (activo) return;
    activo = true;
    cartel.innerHTML = `<span>${etiqueta}</span> <span>${iconoHtml}</span>`;
    modal.style.display = "flex";

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      video.srcObject = stream;
      cicloDeteccion();
    } catch (err) {
      alert("Error al abrir cámara de escaneo: " + err.message);
      detener(true);
    }
  }

  function detener(cancelado = true) {
    activo = false;
    clearTimeout(timerId);
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    video.srcObject = null;
    modal.style.display = "none";
    camaraActivaHardware = false;
    if (cancelado) procesarCodigoBodega("");
  }

  return { iniciar, detener };
})();

async function simularToggleCamara() {
  botonPrevio = botonActivo;
  if (botonActivo !== "OK") {
    const fotoOk = await simularToggleCamaraEvidencia();
    if (!fotoOk) return;
  }
  camaraActivaHardware = true;
  await EscanerBodega.iniciar(botonActivo, MAPA_ICONOS[botonActivo]);
}

function apagarCamaraHardware() {
  EscanerBodega.detener(true);
}

// =========================================================================
// 6. DIGITACIÓN MANUAL, PAUSAS Y ANULACIONES
// =========================================================================
function activarModoDigitacion() {
  if (enModoDigitacion) return;
  enModoDigitacion = true;
  document.getElementById("btn-camara-toggle").style.display = "none";

  const input = document.getElementById("txt-lector");
  input.style.setProperty("width", "70%", "important");
  input.style.setProperty("max-width", "70%", "important");
  input.style.setProperty("text-align", "left", "important");
  input.style.setProperty("padding-left", "15px", "important");
  input.style.setProperty("font-size", "18px", "important");
  input.placeholder = " Digite manualmente el código...";
  input.setAttribute("inputmode", "text");
  input.focus();

  const btnDerecho = document.getElementById("btn-pausa-dinamico");
  if (btnDerecho) {
    btnDerecho.innerText = "➡️ ENTER";
    btnDerecho.classList.remove("btn-naranja-pausa");
    btnDerecho.classList.add("modo-enter-azul");
  }
}

function restaurarBotoneraInferior() {
  enModoDigitacion = false;
  const btnCamara = document.getElementById("btn-camara-toggle");
  if (btnCamara) btnCamara.style.display = "block";

  const input = document.getElementById("txt-lector");
  input.style.setProperty("width", "30%", "important");
  input.style.setProperty("max-width", "30%", "important");
  input.style.setProperty("text-align", "center", "important");
  input.style.setProperty("padding-left", "2px", "important");
  input.style.setProperty("font-size", "14px", "important");
  input.placeholder = "Digite...";
  input.setAttribute("inputmode", "none");
  input.blur();

  const btnDerecho = document.getElementById("btn-pausa-dinamico");
  if (btnDerecho) {
    btnDerecho.innerText = lineaEnPausa ? "▶️ Reanudar" : "⏸️ Pausa";
    btnDerecho.classList.remove("modo-enter-azul");
    btnDerecho.classList.add("btn-naranja-pausa");
    btnDerecho.style.backgroundColor = lineaEnPausa ? "#16a34a" : "#ea580c";
  }
}

function gestionarBotonDinamico() {
  if (enModoDigitacion) procesarLectura({ key: "Enter" });
  else alternarPausaLinea();
}

function alternarPausaLinea() {
  const btn = document.getElementById("btn-pausa-dinamico");
  const capaPausa = document.getElementById("capa-pausa");
  const ahora = Date.now();

  if (!lineaEnPausa) {
    ultimoHitoTime = ahora;
    lineaEnPausa = true;
    if (btn) {
      btn.innerText = "▶️ Reanudar";
      btn.style.backgroundColor = "#16a34a";
    }
    if (capaPausa) capaPausa.style.display = "flex";
  } else {
    const segundosPausaMuerta = Math.round((ahora - ultimoHitoTime) / 1000);
    ultimoHitoTime = ahora;
    lineaEnPausa = false;

    const registroPausa = {
      id: ahora,
      puesto: urlPuesto,
      dia: new Date().toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" }),
      hora: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false }),
      origen: "B-J",
      estadoOrigen: "N",
      qr: "SISTEMA_PAUSA_TOTAL",
      sku: "PAUSA",
      serie: "DETENCION",
      lote: "",
      estadoDestino: "PAUSA",
      destino: "",
      tiempoSegundos: segundosPausaMuerta,
      adicfalla: "",
      adicrpto: "",
      sincronizado: false,
      esAnulado: false,
      cantRev: 0,
      urlImagen: "",
      evidenciaBase64: "",
      esSucedido: false,
      tRepStd: "",
      sincOlap: "nuevo"
    };

    histLecturasPRD.unshift(registroPausa);
    histPausasPRD.push(registroPausa);
    guardarEnMemoriaLocal();
    reprocesarColaPendiente();
    actualizarTablaVista();

    if (btn) {
      btn.innerText = "⏸️ Pausa";
      btn.style.backgroundColor = "#ea580c";
    }
    if (capaPausa) capaPausa.style.display = "none";
  }
}

function solicitarAnulacion(idRegistro) {
  const registro = histLecturasPRD.find(item => item.id === idRegistro);
  if (!registro || registro.esAnulado) return;

  if (registro.sku === "PAUSA") {
    const indexPau = histPausasPRD.findIndex(itemPau => itemPau.id === idRegistro);
    if (indexPau !== -1) histPausasPRD.splice(indexPau, 1);
  }

  if (registro.cantRev > 1) {
    const registroPadre = histRezagadosPRD.find(itemRez =>
      itemRez.qr === registro.qr &&
      itemRez.estadoDestino === registro.estadoOrigen &&
      itemRez.cantRev === (registro.cantRev - 1)
    );
    if (registroPadre) {
      registroPadre.esSucedido = false;
      registroPadre.sincOlap = "modif";
    } else {
      alert("¡ALERTA DE CONSISTENCIA!\n\nNo se encontró el registro padre en memoria local.");
      return;
    }
  }

  registro.esAnulado = true;
  registro.sincronizado = false;
  registro.sincOlap = "modif";

  if (registro.estadoDestino !== "OK") {
    const indexRez = histRezagadosPRD.findIndex(itemRez => itemRez.id === idRegistro);
    if (indexRez !== -1) histRezagadosPRD.splice(indexRez, 1);
  }

  guardarEnMemoriaLocal();
  actualizarTablaVista();
  reprocesarColaPendiente();
  document.getElementById("btn-ok-base")?.focus();
}

// =========================================================================
// 7. VISTAS DE TABLA, EXPORTACIÓN Y CORREO DE CIERRE
// =========================================================================
function conmutarModoVista() {
  const boton = document.getElementById("btn-cambiar-modo");
  if (modoVistaActual === "listado") {
    modoVistaActual = "subtotales";
    boton.innerText = "📄 Ver Listado";
    boton.style.backgroundColor = "#4b5563";
  } else {
    modoVistaActual = "listado";
    boton.innerText = "📊 Ver SubTotales";
    boton.style.backgroundColor = "#2563eb";
  }
  actualizarTablaVista();
}

function actualizarTablaVista() {
  const thead = document.getElementById("tabla-encabezado");
  const tbody = document.getElementById("tabla-cuerpo");
  if (!tbody || !thead) return;

  if (modoVistaActual === "listado") {
    thead.innerHTML = [
      "<tr>",
      '<th style="width: 15%;">Hora</th>',
      '<th style="width: 25%;">Producto</th>',
      '<th style="width: 25%;">Serie</th>',
      '<th style="width: 20%; text-align: center;">Estado Nube</th>',
      '<th style="width: 15%;">Acción</th>',
      "</tr>"
    ].join("");

    tbody.innerHTML = "";

    histLecturasPRD.forEach(reg => {
      const fila = document.createElement("tr");
      if (reg.estadoDestino === "PAUSA") fila.className = "row-pausa-sistema";
      else if (reg.estadoDestino !== "OK") fila.className = "row-reparar";
      if (reg.esAnulado) fila.classList.add("registro-anulado");

      const yaSincronizado = reg.sincronizado === true;
      const botonTexto = yaSincronizado ? "ANULAR" : "Anular";
      const botonEstilo = yaSincronizado ? "" : "background-color: #fef08a; color: #854d0e; border: 1px solid #ca8a04;";

      const celdaEstadoNube = !reg.sincronizado
        ? `<span class="sincro-espera" style="font-size: 1.1rem;">${reg.estadoDestino} ⏳</span>`
        : `<span style="font-size: 1.1rem; font-weight: bold; color: #1e293b;">${reg.estadoDestino} ${MAPA_ICONOS[reg.estadoDestino] || "✔️"}</span>`;

      let celdaAccionHtml = "";
      if (reg.esAnulado) {
        celdaAccionHtml = '<span style="color: #ca8a04; font-weight: bold;">ANULADO</span>';
      } else if (reg.esSucedido) {
        celdaAccionHtml = `<span style="color: #64748b; font-style: italic;">Rev.${reg.cantRev}</span>`;
      } else {
        celdaAccionHtml = `<button class="btn-anular" style="${botonEstilo}" onclick="solicitarAnulacion(${reg.id})">${botonTexto}</button>`;
      }

      fila.innerHTML = [
        `<td style="font-size: 1.0rem; font-weight: bold; color: #1e293b;">${reg.hora}</td>`,
        `<td style="font-size: 1.1rem; font-weight: 900; color: #2e3a8a;">${reg.sku}</td>`,
        `<td style="font-size: 1.1rem; font-weight: 900; color: #1e3a8a;">${reg.serie}</td>`,
        `<td style="text-align: center; border-left: 1px solid #e2e8f0; background: #f8fafc;">${celdaEstadoNube}</td>`,
        `<td style="font-size: 1.1rem; font-weight: bold; color: #2563eb;">${celdaAccionHtml}</td>`
      ].join("");

      tbody.appendChild(fila);
    });
  } else {
    thead.innerHTML = [
      "<tr>",
      '<th style="width: 25%; text-align: left;">Producto</th>',
      '<th style="width: 20%; text-align: center;">Válidos</th>',
      '<th style="width: 18%; text-align: center;">Fallados</th>',
      '<th style="width: 17%; text-align: center; background-color: #1e293b; color: white;">Tiempo</th>',
      '<th style="width: 20%; text-align: center;">Total</th>',
      "</tr>"
    ].join("");

    tbody.innerHTML = "";

    const agrupadoSKU = {};
    histLecturasPRD.forEach(reg => {
      const skuClave = reg.sku ? String(reg.sku).trim() : "ERROR";
      if (!agrupadoSKU[skuClave]) {
        agrupadoSKU[skuClave] = { sku: skuClave, validos: 0, incidencias: 0, segundosAcumulados: 0 };
      }
      if (!reg.esAnulado) {
        if (reg.estadoDestino === "OK") agrupadoSKU[skuClave].validos++;
        else agrupadoSKU[skuClave].incidencias++;
        if ((reg.tiempoSegundos || 0) <= 1200) {
          agrupadoSKU[skuClave].segundosAcumulados += (reg.tiempoSegundos || 0);
        }
      }
    });

    const lista = Object.values(agrupadoSKU);
    if (lista.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px; color:#9ca3af;">No hay registros en este turno.</td></tr>';
      return;
    }

    lista.forEach(item => {
      const fila = document.createElement("tr");
      const totalItems = item.validos + item.incidencias;
      const minutosDecimales = (item.segundosAcumulados / 60).toFixed(1);
      fila.innerHTML = [
        `<td style="font-size: 1.0rem; text-align: left;"><strong style="color: #1e3a8a;">${item.sku}</strong></td>`,
        `<td style="text-align: center; color: #16a34a; font-weight: bold; font-size: 1.1rem;">${item.validos} u.</td>`,
        `<td style="text-align: center; color: ${item.incidencias > 0 ? '#ea580c' : '#9ca3af'}; font-weight: bold; font-size: 1.1rem;">${item.incidencias} u.</td>`,
        `<td style="text-align: center; font-weight: bold; color: #1e3a8a; background-color: #eff6ff; font-size: 1.1rem;">⏱️ ${minutosDecimales} min</td>`,
        `<td style="text-align: center; font-weight: bold; background-color: #f3f4f6; font-size: 1.1rem;">${totalItems} u.</td>`
      ].join("");
      tbody.appendChild(fila);
    });
  }
}

function obtenerMatrizSubtotalesJSON() {
  const agrupadoSKU = {};
  histLecturasPRD.forEach(reg => {
    const skuClave = reg.sku ? String(reg.sku).trim() : "ERROR";
    if (!agrupadoSKU[skuClave]) {
      agrupadoSKU[skuClave] = { sku: skuClave, validosDirectos: 0, validosRecuperados: 0, incidencias: 0, segundosAcumulados: 0 };
    }
    if (!reg.esAnulado) {
      if (reg.estadoDestino === "OK") {
        if ((reg.cantRev || 1) === 1) agrupadoSKU[skuClave].validosDirectos++;
        else agrupadoSKU[skuClave].validosRecuperados++;
      } else {
        agrupadoSKU[skuClave].incidencias++;
      }
      if ((reg.tiempoSegundos || 0) <= 7200) {
        agrupadoSKU[skuClave].segundosAcumulados += (reg.tiempoSegundos || 0);
      }
    }
  });

  return Object.values(agrupadoSKU).map(item => ({
    producto: item.sku,
    validosDirectos: item.validosDirectos,
    validosRecuperados: item.validosRecuperados,
    fallados: item.incidencias,
    tiempo: (item.segundosAcumulados / 60).toFixed(1),
    total: item.validosDirectos + item.validosRecuperados + item.incidencias
  }));
}

async function exportar() {
  const datosRaw = localStorage.getItem("historial_bodega_prd");
  if (!datosRaw || datosRaw === "[]") {
    alert("No hay registros en el historial local para exportar.");
    return;
  }

  const historial = JSON.parse(datosRaw);
  const encabezados = Object.keys(historial[0]);
  const filasCSV = [encabezados.join(";")];

  historial.forEach(registro => {
    const valoresFila = encabezados.map(col => {
      let val = registro[col] !== undefined ? registro[col] : "";
      if (typeof val === "string" && (val.includes(";") || val.includes("\n") || val.includes('"'))) {
        val = `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    });
    filasCSV.push(valoresFila.join(";"));
  });

  const blob = new Blob(["\uFEFF" + filasCSV.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const ahora = new Date();
  const fechaStr = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;
  const horaStr = ahora.toLocaleTimeString("es-ES", { hour12: false });

  link.href = url;
  link.download = `Respaldo_${urlPuesto}_${fechaStr}-----${horaStr.replace(/:/g, "-")}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  const payload = {
    accion: "CORREO",
    puesto: urlPuesto,
    fecha: fechaStr,
    hora: horaStr,
    datosRaw: histRezagadosPRD,
    datosPausas: histPausasPRD,
    resumen: obtenerMatrizSubtotalesJSON()
  };

  try {
    await Promise.all([
      fetch(URL_GOOGLE_APP, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(payload) }),
      fetch(URL_GOOGLE_CORREO, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(payload) })
    ]);
    alert("¡Archivo guardado localmente y reporte enviado!");
  } catch (err) {
    alert("Archivo guardado localmente (sin conexión para enviar correo).");
  }
}

// =========================================================================
// 8. COLA ASÍNCRONA FIFO Y UTILIDADES (AUDIO / SENSORES / STORAGE)
// =========================================================================
async function enviarAGoogleSheets(objetoRegistro) {
  if (!navigator.onLine) return;
  estaProcesandoCola = true;

  try {
    await fetch(URL_GOOGLE_APP, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(objetoRegistro)
    });

    objetoRegistro.sincronizado = true;
    objetoRegistro.evidenciaBase64 = "";
    guardarEnMemoriaLocal();
    actualizarTablaVista();
  } catch (err) {
    console.error("Fallo de red en transmisión, se reintentará:", err);
  } finally {
    estaProcesandoCola = false;
    sonarBip750Hz("587", "0.35");
    reprocesarColaPendiente();
  }
}

async function reprocesarColaPendiente() {
  if (!navigator.onLine || estaProcesandoCola) return;
  const atrapados = histLecturasPRD.filter(reg => !reg.sincronizado);
  if (atrapados.length > 0) {
    estaProcesandoCola = true;
    const siguiente = atrapados[atrapados.length - 1];
    await enviarAGoogleSheets(siguiente);
  }
}

window.addEventListener("online", reprocesarColaPendiente);

let miAudioContext = null;
function sonarBip750Hz(frec, dur) {
  try {
    if (!miAudioContext) miAudioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (miAudioContext.state === "suspended") miAudioContext.resume();

    const osc = miAudioContext.createOscillator();
    const gain = miAudioContext.createGain();
    osc.connect(gain);
    gain.connect(miAudioContext.destination);

    osc.type = "sine";
    osc.frequency.setValueAtTime(frec, miAudioContext.currentTime);
    gain.gain.setValueAtTime(0.9, miAudioContext.currentTime);

    osc.start();
    osc.stop(miAudioContext.currentTime + Number(dur));

    if ("vibrate" in navigator) navigator.vibrate((frec / 3).toFixed(0));
  } catch (e) {}
}

const UMBRAL_GOLPE = 15;
const UMBRAL_INCLINACION = 46;
let sensoresActivos = false;
let tiempoInicioSensores = 0;

function dispararCartelExito(textoorden, textosku, textoserie, esDefecto) {
  const modal = document.getElementById("modal-exito");
  document.getElementById("modal-orden").innerText = textoorden;
  document.getElementById("modal-sku").innerText = textosku;
  document.getElementById("modal-serie").innerText = textoserie;
  modal.classList.toggle("contenedor-naranja", esDefecto);
  modal.style.display = "flex";
  PresionaNaranja = esDefecto;

  tiempoInicioSensores = Date.now();
  sensoresActivos = false;

  try {
    if ("DeviceOrientationEvent" in window) {
      window.addEventListener("deviceorientation", manejarInclinacionOperario, false);
    }
    if ("DeviceMotionEvent" in window) {
      window.addEventListener("devicemotion", manejarGolpeOperario, false);
    }
    sensoresActivos = true;
  } catch (e) {
    setTimeout(() => { modal.style.display = "none"; }, 1500);
  }
}

function manejarInclinacionOperario(event) {
  if (!sensoresActivos || estaProcesandoCola || (Date.now() - tiempoInicioSensores < 1000)) return;
  if (Math.abs(event.beta) > UMBRAL_INCLINACION || Math.abs(event.gamma) > UMBRAL_INCLINACION) {
    pantallaVerdePresionada();
  }
}

function manejarGolpeOperario(event) {
  if (!sensoresActivos || estaProcesandoCola || (Date.now() - tiempoInicioSensores < 1000)) return;
  const acc = event.accelerationIncludingGravity;
  if (acc && Math.abs(acc.z - 9.8) > UMBRAL_GOLPE) {
    pantallaVerdePresionada();
  }
}

function pantallaVerdePresionada() {
  if (sensoresActivos) {
    sensoresActivos = false;
    window.removeEventListener("deviceorientation", manejarInclinacionOperario);
    window.removeEventListener("devicemotion", manejarGolpeOperario);
  }
  document.getElementById("modal-exito").style.display = "none";
  if (!PresionaNaranja) simularToggleCamara();
}

function guardarEnMemoriaLocal() {
  localStorage.setItem("historial_bodega_prd", JSON.stringify(histLecturasPRD));
  localStorage.setItem("historial_rezagados_prd", JSON.stringify(histRezagadosPRD));
  localStorage.setItem("historial_pausas_prd", JSON.stringify(histPausasPRD));
}

function limpiarPantallaCompleta() {
  if (confirm("¿Desea limpiar la sesión actual del panel?\n(Los tiempos guardados en Google Sheets no se borrarán)")) {
    histLecturasPRD = [];
    histRezagadosPRD = [];
    histPausasPRD = [];
    localStorage.removeItem("historial_bodega_prd");
    localStorage.removeItem("historial_rezagados_prd");
    localStorage.removeItem("historial_pausas_prd");
    matrizGantt = [];
    cargarMatrizGantt();
    ultimoHitoTime = Date.now();
    sincronizarRezagadosAlInicio();
    actualizarTablaVista();
  }
}

// =========================================================================
// 9. INICIALIZACIÓN AL ARRANCAR
// =========================================================================
window.onload = function () {
  document.getElementById("nombre-linea").innerText = " " + urlPuesto;
  cargarMatrizGantt();

  const localRezagados = localStorage.getItem("historial_rezagados_prd");
  if (localRezagados !== null && localRezagados !== undefined) {
    const rezagadosClonados = JSON.parse(localRezagados);
    histRezagadosPRD = rezagadosClonados.map(rez => {
      const lecturaVerdadera = histLecturasPRD.find(lec =>
        lec.qr === rez.qr && lec.esSucedido === rez.esSucedido && lec.cantRev === rez.cantRev
      );
      return lecturaVerdadera || rez;
    });
  } else {
    sincronizarRezagadosAlInicio();
  }

  actualizarTablaVista();
  reprocesarColaPendiente();
};
