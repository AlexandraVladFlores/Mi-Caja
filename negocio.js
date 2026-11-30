// ============================================================
//  Mi Caja · Herramientas del negocio (pestaña "Más")
//    1. Gastos y ganancia
//    2. Por resurtir
//    3. Corte de caja
//    4. Agenda de citas
//  Usa las funciones y el "estado" de app.js (se carga después de app.js).
//  La última línea arranca la app: iniciarApp().
// ============================================================

const hoyClave = () => diaLocal(new Date());

function nombreMes(numero) {
  const n = MESES[numero - 1];
  return n.charAt(0).toUpperCase() + n.slice(1);
}

// "15:30" -> "3:30 p.m."
function horaBonita(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
}

// "2026-11-28" -> "28 nov"
function diaCorto(clave) {
  const [a, m, d] = clave.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
}

// Abre WhatsApp con un texto ya escrito (con número o sin él, para elegir contacto)
function abrirWhatsApp(texto, telefono) {
  const digitos = String(telefono || "").replace(/\D/g, "");
  // Teléfonos de 10 dígitos: se les agrega la lada de México (52)
  const numero = digitos.length === 10 ? "52" + digitos : digitos;
  const url = "https://wa.me/" + numero + "?text=" + encodeURIComponent(texto);
  window.open(url, "_blank", "noopener");
}

// ============================================================
//  Navegación dentro de "Más"
// ============================================================
const PANELES = { gastos: "panelGastos", resurtir: "panelResurtir", corte: "panelCorte", citas: "panelCitas", informes: "panelInformes" };

function mostrarPanel(nombre) {
  $("masInicio").classList.toggle("oculto", !!nombre);
  Object.keys(PANELES).forEach((clave) => $(PANELES[clave]).classList.toggle("oculto", clave !== nombre));
  window.scrollTo(0, 0);
  dibujarNegocio();
}

$("masInicio").addEventListener("click", (e) => {
  const boton = e.target.closest("[data-panel]");
  if (boton) mostrarPanel(boton.dataset.panel);
});
document.querySelectorAll("[data-volver]").forEach((b) => b.addEventListener("click", () => mostrarPanel("")));

// Redibuja todo lo de esta pestaña (se llama desde app.js)
function dibujarNegocio() {
  dibujarHub();
  dibujarGastos();
  dibujarResurtir();
  dibujarCorte();
  dibujarCitas();
  dibujarInformes(); // informes.js
}

function dibujarHub() {
  const f = resumenFinanzas(new Date().getFullYear(), new Date().getMonth() + 1);
  $("hubGastos").textContent = f.gastos.length
    ? `Este mes: gastos ${dinero(f.totalGastos)} · ${f.ganancia >= 0 ? "ganancia" : "pérdida"} ${dinero(Math.abs(f.ganancia))}`
    : "Anota lo que gastas y mira cuánto ganas";

  const faltan = productosPorResurtir().length;
  $("hubResurtir").textContent = faltan
    ? `${faltan} ${faltan === 1 ? "producto" : "productos"} se ${faltan === 1 ? "está" : "están"} acabando`
    : "Todo en orden por ahora";
  $("badgeResurtir").textContent = faltan ? String(faltan) : "";

  const corteHoy = estado.cortes.filter((c) => c.dia === hoyClave()).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  $("hubCorte").textContent = corteHoy
    ? (corteHoy.diferencia === 0 ? "Hoy: cuadró ✅" : `Hoy: ${corteHoy.diferencia > 0 ? "sobraron" : "faltaron"} ${dinero(Math.abs(corteHoy.diferencia))}`)
    : "Cuenta tu efectivo al cerrar";

  const hoy = citasPendientesHoy().length;
  const proximas = estado.citas.filter((c) => c.dia > hoyClave() && c.estado === "pendiente").length;
  $("hubCitas").textContent = hoy || proximas
    ? `${hoy} hoy · ${proximas} ${proximas === 1 ? "próxima" : "próximas"}`
    : "Agenda a tus clientes";
  $("badgeCitas").textContent = hoy ? String(hoy) : "";

  // Puntito rojo en la pestaña si hay algo que atender
  $("puntoMas").classList.toggle("oculto", !(faltan || hoy));
}

// ============================================================
//  1. GASTOS Y GANANCIA
// ============================================================
const CATEGORIAS_GASTO = [
  { id: "mercancia",  nombre: "Mercancía",   icono: "📦" },
  { id: "renta",      nombre: "Renta",       icono: "🏠" },
  { id: "servicios",  nombre: "Luz, agua, gas o internet", icono: "💡" },
  { id: "sueldos",    nombre: "Sueldos",     icono: "👷" },
  { id: "transporte", nombre: "Transporte",  icono: "🚚" },
  { id: "otros",      nombre: "Otros",       icono: "🧾" }
];

const periodoGastos = { anio: String(new Date().getFullYear()), mes: String(new Date().getMonth() + 1) };

function categoriaDe(id) {
  return CATEGORIAS_GASTO.find((c) => c.id === id) || CATEGORIAS_GASTO[CATEGORIAS_GASTO.length - 1];
}

// Ingresos (ventas + fiados cobrados) menos gastos de un mes
function resumenFinanzas(anio, mes) {
  const prefijo = `${anio}-${String(mes).padStart(2, "0")}-`;
  const delMes = (dia) => dia.startsWith(prefijo);

  const ventas = redondear(estado.ventas.filter((v) => delMes(v.dia)).reduce((s, v) => s + v.total, 0));
  let cobros = 0;
  estado.fiados.forEach((f) => (f.abonos || []).forEach((a) => { if (delMes(a.dia)) cobros += a.monto; }));
  cobros = redondear(cobros);

  const gastos = estado.gastos.filter((g) => delMes(g.dia)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const totalGastos = redondear(gastos.reduce((s, g) => s + g.monto, 0));

  const porCategoria = CATEGORIAS_GASTO.map((c) => ({
    id: c.id, nombre: c.nombre, icono: c.icono, color: COLORES_GASTO[c.id],
    monto: redondear(gastos.filter((g) => categoriaDe(g.categoria).id === c.id).reduce((s, g) => s + g.monto, 0))
  })).filter((c) => c.monto > 0).sort((a, b) => b.monto - a.monto);

  const ingresos = redondear(ventas + cobros);
  return { ventas, cobros, ingresos, gastos, totalGastos, porCategoria, ganancia: redondear(ingresos - totalGastos) };
}

function dibujarGastos() {
  $("gastoMes").innerHTML = MESES.map((m, i) => `<option value="${i + 1}">${nombreMes(i + 1)}</option>`).join("");
  $("gastoAnio").innerHTML = aniosConMovimientos().map((n) => `<option value="${n}">${n}</option>`).join("");
  $("gastoMes").value = periodoGastos.mes;
  $("gastoAnio").value = periodoGastos.anio;

  const anio = Number(periodoGastos.anio);
  const mes = Number(periodoGastos.mes);
  const f = resumenFinanzas(anio, mes);

  $("resumenGanancia").innerHTML = `
    <small class="chico">${f.ganancia >= 0 ? "Ganancia" : "Pérdida"} de ${nombreMes(mes).toLowerCase()} ${anio}</small>
    <div class="cifra-ganancia ${f.ganancia >= 0 ? "pos" : "neg"}">${dinero(f.ganancia)}</div>
    <div class="cifras-3">
      <div><small>Ingresos</small><strong>${dinero(f.ingresos)}</strong></div>
      <div><small>Gastos</small><strong class="gasto">${dinero(f.totalGastos)}</strong></div>
    </div>
    <small class="chico">Ingresos = ventas (${dinero(f.ventas)}) + fiados cobrados (${dinero(f.cobros)})</small>`;

  // Barras por tipo de gasto
  const desglose = $("desgloseGastos");
  desglose.classList.toggle("oculto", f.porCategoria.length === 0);
  desglose.innerHTML = "<h3>¿En qué se fue el dinero?</h3>" + f.porCategoria.map((c) => `
    <div class="barra-fila">
      <span>${c.icono} ${escapar(c.nombre)}</span><strong>${dinero(c.monto)}</strong>
      <div class="pista"><div class="relleno" style="width:${Math.max(4, Math.round(c.monto / f.totalGastos * 100))}%"></div></div>
    </div>`).join("");

  $("listaGastos").innerHTML = f.gastos.length === 0
    ? `<div class="tarjeta"><p class="vacio">No hay gastos en este mes.<br><small>Toca <b>Anotar gasto</b> para agregar el primero.</small></p></div>`
    : f.gastos.map((g) => {
        const cat = categoriaDe(g.categoria);
        return `<div class="fila-lista">
          <span class="icono-fila">${cat.icono}</span>
          <div class="info"><strong>${escapar(g.concepto)}</strong><small>${diaCorto(g.dia)} · ${escapar(cat.nombre)}</small></div>
          <strong class="gasto">− ${dinero(g.monto)}</strong>
          <button type="button" class="peligro mini" data-borrar-gasto="${g.id}" aria-label="Eliminar gasto">✕</button>
        </div>`;
      }).join("");
}

["gastoMes", "gastoAnio"].forEach((id) => $(id).addEventListener("change", () => {
  periodoGastos.mes = $("gastoMes").value;
  periodoGastos.anio = $("gastoAnio").value;
  dibujarGastos();
}));

$("btnPdfMes").addEventListener("click", () => generarPDFdelMes(Number(periodoGastos.anio), Number(periodoGastos.mes)));

$("btnNuevoGasto").addEventListener("click", () => {
  $("formGasto").reset();
  $("gastoCategoria").innerHTML = CATEGORIAS_GASTO.map((c) => `<option value="${c.id}">${c.icono} ${escapar(c.nombre)}</option>`).join("");
  $("gastoFecha").value = hoyClave();
  // Conceptos ya usados, para no volver a escribirlos
  const usados = [...new Set(estado.gastos.map((g) => g.concepto))];
  $("listaConceptos").innerHTML = usados.map((c) => `<option value="${escapar(c)}">`).join("");
  $("dlgGasto").showModal();
  $("gastoConcepto").focus();
});

// Al elegir un concepto ya usado, se pone su tipo de gasto
$("gastoConcepto").addEventListener("change", () => {
  const previo = estado.gastos.find((g) => g.concepto.toLowerCase() === $("gastoConcepto").value.trim().toLowerCase());
  if (previo) $("gastoCategoria").value = categoriaDe(previo.categoria).id;
});

$("btnCancelarGasto").addEventListener("click", () => $("dlgGasto").close());

$("formGasto").addEventListener("submit", (e) => {
  e.preventDefault();
  const concepto = $("gastoConcepto").value.trim().replace(/\s+/g, " ");
  const monto = redondear(parseFloat($("gastoMonto").value));
  const dia = $("gastoFecha").value || hoyClave();
  if (!concepto || !(monto > 0)) return;

  estado.gastos.unshift({
    id: Date.now(), concepto, categoria: $("gastoCategoria").value, monto, dia,
    fecha: new Date(dia + "T12:00:00").toISOString()
  });
  // Se muestra el mes del gasto que se acaba de anotar
  periodoGastos.anio = dia.slice(0, 4);
  periodoGastos.mes = String(Number(dia.slice(5, 7)));

  guardarDatos();
  $("dlgGasto").close();
  dibujarNegocio();
  dibujarCorte();
  avisar(`Gasto anotado: ${dinero(monto)} ✔`);
});

$("listaGastos").addEventListener("click", async (e) => {
  const boton = e.target.closest("[data-borrar-gasto]");
  if (!boton) return;
  const gasto = estado.gastos.find((g) => g.id === Number(boton.dataset.borrarGasto));
  if (!gasto) return;
  const acepta = await preguntar({
    icono: "🗑️", titulo: "Eliminar gasto",
    mensaje: `¿Eliminar "${gasto.concepto}" (${dinero(gasto.monto)})? Ya no se contará en tu ganancia.`,
    aceptar: "Eliminar", peligro: true
  });
  if (!acepta) return;
  estado.gastos = estado.gastos.filter((g) => g.id !== gasto.id);
  guardarDatos();
  dibujarNegocio();
});

// ============================================================
//  2. POR RESURTIR
//  Un producto con existencia anotada se marca cuando le quedan
//  igual o menos que su mínimo (por defecto 5 piezas o 2 kg).
// ============================================================
function minimoDe(producto) {
  const m = producto.minimo;
  if (m !== undefined && m !== null && m !== "" && !isNaN(m)) return Number(m);
  return producto.tipo === "peso" ? 2 : 5;
}

function estaPorResurtir(producto) {
  return producto.stock !== null && producto.stock !== undefined && producto.stock <= minimoDe(producto);
}

function productosPorResurtir() {
  return estado.productos.filter(estaPorResurtir).sort((a, b) => a.stock - b.stock);
}

function textoCantidad(producto) {
  return producto.stock + (producto.tipo === "peso" ? " kg" : "");
}

function textoListaCompras() {
  const lineas = productosPorResurtir().map((p) =>
    `• ${p.nombre} (${p.stock <= 0 ? "agotado" : "quedan " + textoCantidad(p)})`);
  return `🛒 Lista de compras${estado.config.nombreNegocio ? " - " + estado.config.nombreNegocio : ""}\n` +
    new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }) + "\n\n" +
    lineas.join("\n");
}

function dibujarResurtir() {
  const lista = productosPorResurtir();
  const conControl = estado.productos.filter((p) => p.stock !== null && p.stock !== undefined).length;

  $("accionesResurtir").classList.toggle("oculto", lista.length === 0);
  $("resumenResurtir").innerHTML = lista.length
    ? `<p><b>${lista.length}</b> ${lista.length === 1 ? "producto necesita" : "productos necesitan"} resurtirse.</p>
       <p class="chico">Aparecen cuando su existencia llega al mínimo. Puedes cambiar el mínimo en Inventario → Editar.</p>`
    : (conControl === 0
        ? `<p class="vacio">Aún no llevas existencias.<br><small>En <b>Inventario</b> anota la existencia de tus productos y aquí te aviso cuándo se estén acabando.</small></p>`
        : `<p class="vacio">🎉 Todo en orden.<br><small>Ningún producto está por acabarse.</small></p>`);

  $("listaResurtir").innerHTML = lista.map((p) => `
    <div class="fila-lista">
      <span class="icono-fila">${p.stock <= 0 ? "🚫" : "⚠️"}</span>
      <div class="info"><strong>${escapar(p.nombre)}</strong>
        <small>${p.stock <= 0 ? '<span class="agotado-txt">Agotado</span>' : `<span class="pocas-txt">Quedan ${textoCantidad(p)}</span>`} · mínimo ${minimoDe(p)}${p.tipo === "peso" ? " kg" : ""}</small></div>
      <button type="button" class="secundario mini" data-resurtir="${p.id}">Ya lo compré</button>
    </div>`).join("");
}

$("btnCopiarLista").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(textoListaCompras());
    avisar("Lista copiada ✔");
  } catch (error) {
    avisar("No se pudo copiar. Prueba con WhatsApp");
  }
});

$("btnListaWhatsApp").addEventListener("click", () => abrirWhatsApp(textoListaCompras(), ""));

let productoEnResurtido = null;

$("listaResurtir").addEventListener("click", (e) => {
  const boton = e.target.closest("[data-resurtir]");
  if (!boton) return;
  const producto = estado.productos.find((p) => p.id === Number(boton.dataset.resurtir));
  if (!producto) return;
  productoEnResurtido = producto;
  $("resNombre").textContent = producto.nombre;
  $("resActual").textContent = `Existencia actual: ${textoCantidad(producto)}`;
  $("resCantidad").value = "";
  $("dlgResurtir").showModal();
  $("resCantidad").focus();
});

$("btnCancelarRes").addEventListener("click", () => {
  productoEnResurtido = null;
  $("dlgResurtir").close();
});

$("formResurtir").addEventListener("submit", (e) => {
  e.preventDefault();
  const cantidad = parseFloat($("resCantidad").value);
  if (!productoEnResurtido || !(cantidad > 0)) return;
  productoEnResurtido.stock = Math.round((productoEnResurtido.stock + cantidad) * 1000) / 1000;
  const nombre = productoEnResurtido.nombre;
  const nueva = textoCantidad(productoEnResurtido);
  productoEnResurtido = null;
  guardarDatos();
  $("dlgResurtir").close();
  dibujarInventario();
  dibujarCaja();
  dibujarNegocio();
  avisar(`${nombre}: ahora hay ${nueva} ✔`);
});

// ============================================================
//  3. CORTE DE CAJA
//  Debe haber = fondo inicial + ventas de hoy + fiados cobrados hoy
//               - gastos de hoy - lo cobrado con tarjeta o transferencia
// ============================================================
const DENOMINACIONES = [
  { valor: 1000, texto: "$1,000" }, { valor: 500, texto: "$500" }, { valor: 200, texto: "$200" },
  { valor: 100, texto: "$100" },    { valor: 50, texto: "$50" },   { valor: 20, texto: "$20" },
  { valor: 10, texto: "$10" },      { valor: 5, texto: "$5" },     { valor: 2, texto: "$2" },
  { valor: 1, texto: "$1" },        { valor: 0.5, texto: "50¢" }
];

// Se llama una sola vez al abrir la app (y otra vez si se restaura o borra todo)
function iniciarNegocio() {
  if (!$("denominaciones").children.length) {
    $("denominaciones").innerHTML = DENOMINACIONES.map((d) => `
      <label class="denom"><span>${d.texto}</span>
        <input type="number" min="0" step="1" inputmode="numeric" data-denom="${d.valor}" placeholder="0"></label>`).join("");
  }
  $("corteFondo").value = estado.config.fondoCaja ?? "";
  $("corteOtros").value = "";
  $("corteContado").value = "";
  $("corteNota").value = "";
  document.querySelectorAll("[data-denom]").forEach((i) => { i.value = ""; });
}

function numeroDe(id) {
  const n = parseFloat($(id).value);
  return isNaN(n) ? 0 : n;
}

function calcularCorte() {
  const hoy = hoyClave();
  const fondo = numeroDe("corteFondo");
  const otros = numeroDe("corteOtros");
  const ventas = redondear(ventasDeHoy().reduce((s, v) => s + v.total, 0));
  const cobros = cobrosDeHoy();
  const gastos = redondear(estado.gastos.filter((g) => g.dia === hoy).reduce((s, g) => s + g.monto, 0));
  const esperado = redondear(fondo + ventas + cobros - gastos - otros);
  return { fondo, otros, ventas, cobros, gastos, esperado };
}

function dibujarCorte() {
  dibujarListaCortes();
  const c = calcularCorte();
  const renglon = (texto, valor, signo) =>
    `<div class="renglon"><span>${signo} ${texto}</span><strong>${dinero(valor)}</strong></div>`;
  $("corteEsperado").innerHTML =
    renglon("Fondo inicial", c.fondo, "") +
    renglon("Ventas de hoy", c.ventas, "+") +
    renglon("Fiados cobrados hoy", c.cobros, "+") +
    renglon("Gastos de hoy", c.gastos, "−") +
    renglon("Tarjeta o transferencia", c.otros, "−") +
    `<div class="renglon total"><span>Debe haber en caja</span><span>${dinero(c.esperado)}</span></div>`;

  const texto = $("corteContado").value;
  const caja = $("corteResultado");
  if (texto === "" || isNaN(parseFloat(texto))) {
    caja.className = "resultado-corte";
    caja.textContent = "Cuenta tu efectivo para ver si cuadra";
    return;
  }
  const diferencia = redondear(parseFloat(texto) - c.esperado);
  if (diferencia === 0) {
    caja.className = "resultado-corte cuadra";
    caja.textContent = "✅ ¡Cuadra perfecto!";
  } else if (diferencia > 0) {
    caja.className = "resultado-corte sobra";
    caja.textContent = `Sobran ${dinero(diferencia)}`;
  } else {
    caja.className = "resultado-corte falta";
    caja.textContent = `Faltan ${dinero(-diferencia)}`;
  }
}

function dibujarListaCortes() {
  const cortes = [...estado.cortes].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 15);
  $("listaCortes").innerHTML = cortes.length === 0
    ? `<div class="tarjeta"><p class="vacio">Todavía no has guardado ningún corte.</p></div>`
    : cortes.map((c) => {
        const clase = c.diferencia === 0 ? "cuadra" : (c.diferencia > 0 ? "sobra" : "falta");
        const etiqueta = c.diferencia === 0 ? "Cuadró ✅" : `${c.diferencia > 0 ? "Sobran" : "Faltan"} ${dinero(Math.abs(c.diferencia))}`;
        const hora = new Date(c.fecha).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
        return `<div class="fila-lista">
          <span class="icono-fila">🧮</span>
          <div class="info"><strong>${diaCorto(c.dia)} · ${hora}</strong>
            <small>Debía haber ${dinero(c.esperado)} · contaste ${dinero(c.contado)}${c.nota ? " · " + escapar(c.nota) : ""}</small></div>
          <span class="etiqueta-dif ${clase}">${etiqueta}</span>
          <button type="button" class="peligro mini" data-borrar-corte="${c.id}" aria-label="Eliminar corte">✕</button>
        </div>`;
      }).join("");
}

["corteFondo", "corteOtros", "corteContado"].forEach((id) => $(id).addEventListener("input", dibujarCorte));

// Al contar billetes y monedas, el total se calcula solo
$("denominaciones").addEventListener("input", () => {
  let total = 0;
  let algo = false;
  document.querySelectorAll("[data-denom]").forEach((i) => {
    if (i.value !== "") algo = true;
    total += (parseFloat(i.value) || 0) * Number(i.dataset.denom);
  });
  $("corteContado").value = algo ? redondear(total) : "";
  dibujarCorte();
});

$("btnLimpiarCorte").addEventListener("click", () => {
  $("corteContado").value = "";
  $("corteOtros").value = "";
  $("corteNota").value = "";
  document.querySelectorAll("[data-denom]").forEach((i) => { i.value = ""; });
  dibujarCorte();
});

$("btnGuardarCorte").addEventListener("click", () => {
  const texto = $("corteContado").value;
  if (texto === "" || isNaN(parseFloat(texto))) {
    avisar("Primero cuenta tu efectivo");
    return;
  }
  const c = calcularCorte();
  const contado = redondear(parseFloat(texto));
  const ahora = new Date();
  estado.cortes.unshift({
    id: Date.now(), fecha: ahora.toISOString(), dia: diaLocal(ahora),
    fondo: c.fondo, ventas: c.ventas, cobros: c.cobros, gastos: c.gastos, otros: c.otros,
    esperado: c.esperado, contado: contado, diferencia: redondear(contado - c.esperado),
    nota: $("corteNota").value.trim()
  });
  estado.config.fondoCaja = c.fondo || "";   // se recuerda el fondo para el siguiente día
  guardarDatos();
  $("corteNota").value = "";
  dibujarNegocio();
  avisar("Corte guardado ✔");
});

$("listaCortes").addEventListener("click", async (e) => {
  const boton = e.target.closest("[data-borrar-corte]");
  if (!boton) return;
  const acepta = await preguntar({
    icono: "🗑️", titulo: "Eliminar corte",
    mensaje: "¿Eliminar este corte de caja de la lista?", aceptar: "Eliminar", peligro: true
  });
  if (!acepta) return;
  estado.cortes = estado.cortes.filter((c) => c.id !== Number(boton.dataset.borrarCorte));
  guardarDatos();
  dibujarNegocio();
});

// ============================================================
//  4. AGENDA DE CITAS
//  Cada cita: { id, nombre, telefono, servicio, dia, hora, nota, estado }
// ============================================================
let filtroCitas = "hoy";
let idCitaEditando = null;

function citasPendientesHoy() {
  return estado.citas.filter((c) => c.dia === hoyClave() && c.estado === "pendiente");
}

function citasSegunFiltro() {
  const hoy = hoyClave();
  const orden = (a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora);
  if (filtroCitas === "hoy") return estado.citas.filter((c) => c.dia === hoy).sort(orden);
  if (filtroCitas === "proximas") return estado.citas.filter((c) => c.dia > hoy).sort(orden);
  return estado.citas.filter((c) => c.dia < hoy).sort((a, b) => orden(b, a));
}

function tarjetaCita(c) {
  const hoy = hoyClave();
  const sinMarcar = c.estado === "pendiente" && c.dia < hoy;
  const detalle = [c.servicio, c.nota].filter(Boolean).map(escapar).join(" · ");
  return `<div class="cita ${c.estado}">
    <div class="cita-cab">
      <div class="cita-hora">${horaBonita(c.hora)}</div>
      <div class="cita-info"><strong>${escapar(c.nombre)}</strong>
        ${detalle ? `<small>${detalle}</small>` : ""}
        ${c.telefono ? `<small>📞 ${escapar(c.telefono)}</small>` : ""}</div>
      ${c.estado === "atendida" ? '<span class="etiqueta-cita">Atendida ✔</span>' : (sinMarcar ? '<span class="etiqueta-cita aviso">Sin marcar</span>' : "")}
    </div>
    <div class="cita-botones">
      ${c.telefono && c.estado === "pendiente" ? `<button type="button" class="secundario" data-cita-wa="${c.id}">💬 Recordar</button>` : ""}
      ${c.estado === "pendiente"
        ? `<button type="button" class="primario" data-cita-ok="${c.id}">✅ Atendida</button>`
        : `<button type="button" class="secundario" data-cita-reabrir="${c.id}">↩️ Reabrir</button>`}
      <button type="button" class="secundario" data-cita-editar="${c.id}">✏️ Editar</button>
      <button type="button" class="peligro" data-cita-borrar="${c.id}" aria-label="Eliminar cita">🗑️</button>
    </div>
  </div>`;
}

function dibujarCitas() {
  const hoy = hoyClave();
  const cuenta = {
    hoy: estado.citas.filter((c) => c.dia === hoy).length,
    proximas: estado.citas.filter((c) => c.dia > hoy).length,
    anteriores: estado.citas.filter((c) => c.dia < hoy).length
  };
  const nombres = { hoy: "Hoy", proximas: "Próximas", anteriores: "Anteriores" };
  $("filtroCitas").innerHTML = Object.keys(nombres).map((k) =>
    `<button type="button" class="chip ${k === filtroCitas ? "elegido" : ""}" data-filtro-cita="${k}">${nombres[k]}${cuenta[k] ? " (" + cuenta[k] + ")" : ""}</button>`).join("");

  const lista = citasSegunFiltro();
  if (lista.length === 0) {
    const vacio = {
      hoy: "No tienes citas para hoy.",
      proximas: "No hay citas próximas.",
      anteriores: "No hay citas anteriores."
    };
    $("listaCitas").innerHTML = `<div class="tarjeta"><p class="vacio">${vacio[filtroCitas]}<br><small>Toca <b>Nueva cita</b> para agendar una.</small></p></div>`;
    return;
  }

  // En "Hoy" no hace falta repetir el día; en las demás se agrupa por día
  let html = "";
  let diaAnterior = "";
  lista.forEach((c) => {
    if (filtroCitas !== "hoy" && c.dia !== diaAnterior) {
      html += `<div class="dia-citas">${nombreDelDia(c.dia)}</div>`;
      diaAnterior = c.dia;
    }
    html += tarjetaCita(c);
  });
  $("listaCitas").innerHTML = html;
}

$("filtroCitas").addEventListener("click", (e) => {
  const boton = e.target.closest("[data-filtro-cita]");
  if (!boton) return;
  filtroCitas = boton.dataset.filtroCita;
  dibujarCitas();
});

function abrirFormularioCita(cita) {
  idCitaEditando = cita ? cita.id : null;
  $("formCita").reset();
  $("citaTitulo").textContent = cita ? "Editar cita" : "Nueva cita";
  // Los servicios de tu inventario aparecen como sugerencia
  $("listaServicios").innerHTML = [...new Set(estado.productos.map((p) => p.nombre))]
    .map((n) => `<option value="${escapar(n)}">`).join("");
  if (cita) {
    $("citaNombre").value = cita.nombre;
    $("citaTelefono").value = cita.telefono || "";
    $("citaServicio").value = cita.servicio || "";
    $("citaFecha").value = cita.dia;
    $("citaHora").value = cita.hora;
    $("citaNota").value = cita.nota || "";
  } else {
    $("citaFecha").value = hoyClave();
    $("citaHora").value = "10:00";
  }
  $("dlgCita").showModal();
  $("citaNombre").focus();
}

$("btnNuevaCita").addEventListener("click", () => abrirFormularioCita(null));
$("btnCancelarCita").addEventListener("click", () => $("dlgCita").close());

$("formCita").addEventListener("submit", (e) => {
  e.preventDefault();
  const datos = {
    nombre: $("citaNombre").value.trim().replace(/\s+/g, " "),
    telefono: $("citaTelefono").value.trim(),
    servicio: $("citaServicio").value.trim(),
    dia: $("citaFecha").value,
    hora: $("citaHora").value,
    nota: $("citaNota").value.trim()
  };
  if (!datos.nombre || !datos.dia || !datos.hora) return;

  if (idCitaEditando) {
    Object.assign(estado.citas.find((c) => c.id === idCitaEditando), datos);
  } else {
    estado.citas.push({ id: Date.now(), ...datos, estado: "pendiente" });
  }

  // Se muestra la lista donde quedó la cita
  const hoy = hoyClave();
  filtroCitas = datos.dia === hoy ? "hoy" : (datos.dia > hoy ? "proximas" : "anteriores");

  guardarDatos();
  $("dlgCita").close();
  dibujarNegocio();
  dibujarCaja();
  avisar(`Cita guardada: ${datos.nombre}, ${diaCorto(datos.dia)} ${horaBonita(datos.hora)} ✔`);
});

$("listaCitas").addEventListener("click", async (e) => {
  const boton = e.target.closest("button");
  if (!boton) return;
  const id = Number(boton.dataset.citaWa || boton.dataset.citaOk || boton.dataset.citaReabrir ||
                    boton.dataset.citaEditar || boton.dataset.citaBorrar);
  const cita = estado.citas.find((c) => c.id === id);
  if (!cita) return;

  if (boton.dataset.citaWa) {
    const negocio = estado.config.nombreNegocio || "nuestro negocio";
    const cuando = nombreDelDia(cita.dia) + " a las " + horaBonita(cita.hora);
    const que = cita.servicio ? ` (${cita.servicio})` : "";
    abrirWhatsApp(`Hola ${cita.nombre}, te recordamos tu cita en ${negocio}${que} el ${cuando}\n¡Te esperamos!`, cita.telefono);
    return;
  }
  if (boton.dataset.citaOk || boton.dataset.citaReabrir) {
    cita.estado = boton.dataset.citaOk ? "atendida" : "pendiente";
    guardarDatos();
    dibujarNegocio();
    dibujarCaja();
    return;
  }
  if (boton.dataset.citaEditar) {
    abrirFormularioCita(cita);
    return;
  }
  if (boton.dataset.citaBorrar) {
    const acepta = await preguntar({
      icono: "🗑️", titulo: "Eliminar cita",
      mensaje: `¿Eliminar la cita de ${cita.nombre}?`, aceptar: "Eliminar", peligro: true
    });
    if (!acepta) return;
    estado.citas = estado.citas.filter((c) => c.id !== id);
    guardarDatos();
    dibujarNegocio();
    dibujarCaja();
  }
});

// ============================================================
//  Arranque de la app (todos los archivos ya están cargados)
// ============================================================
iniciarApp();