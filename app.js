// ============================================================
//  Mi Caja (versión 3) - registradora para pequeños negocios
//  Todo se guarda en el teléfono (localStorage), sin internet.
//  Archivos: index.html, estilos.css, pdf.js, reporte.js, app.js, negocio.js
//  app.js = caja, inventario, historial, fiados, PDF y ajustes
//  negocio.js = gastos, resurtido, corte de caja y citas
// ============================================================

const CLAVE_DATOS = "miCajaDatos";

// Usuario de PayPal.Me para las donaciones voluntarias (enlace: paypal.me/USUARIO)
const PAYPAL_USUARIO = "LauraAlexandra97";
const MONTOS_DONACION = [20, 50, 100]; // en pesos mexicanos

const GIROS = [
  "Tienda de abarrotes",
  "Taller de motos",
  "Taller de carpintería",
  "Salón de uñas",
  "Otro"
];

// Temas de color. Para agregar uno nuevo, copia una línea y cambia los colores:
//   principal -> botones y encabezado | oscuro -> botón al presionarlo
//   claro     -> fondos suaves        | borde  -> bordes suaves | fondo -> fondo de la pantalla
const TEMAS = [
  { id: "profesional", nombre: "Profesional", detalle: "Verde fresco",
    principal: "#2e7d32", oscuro: "#1b5e20", claro: "#e8f5e9", borde: "#cfe5d1", fondo: "#f2f4f3" },
  { id: "clasico", nombre: "Clásico", detalle: "Azul de siempre",
    principal: "#1565c0", oscuro: "#0d47a1", claro: "#e3f0fc", borde: "#c3dbf5", fondo: "#f2f5f9" },
  { id: "formal", nombre: "Formal", detalle: "Gris sobrio",
    principal: "#37474f", oscuro: "#263238", claro: "#eceff1", borde: "#cfd8dc", fondo: "#f4f5f6" },
  { id: "elegante", nombre: "Elegante", detalle: "Vino y distinción",
    principal: "#6d1f3a", oscuro: "#4e1329", claro: "#f8eaef", borde: "#ebcdd7", fondo: "#faf6f7" },
  { id: "calidos", nombre: "Colores cálidos", detalle: "Naranja acogedor",
    principal: "#b84a0b", oscuro: "#8f3808", claro: "#fdeedd", borde: "#f4d3b0", fondo: "#fbf6f0" }
];

// Productos de ejemplo por tipo de negocio.
// Los precios son solo una referencia: se editan en Inventario.
const EJEMPLOS = {
  "Tienda de abarrotes": [
    { nombre: "Coca-Cola 600 ml", precio: 18, tipo: "pieza" },
    { nombre: "Sabritas", precio: 18, tipo: "pieza" },
    { nombre: "Galletas", precio: 12, tipo: "pieza" },
    { nombre: "Pan de caja", precio: 45, tipo: "pieza" },
    { nombre: "Leche 1 L", precio: 28, tipo: "pieza" },
    { nombre: "Huevo", precio: 48, tipo: "peso" },
    { nombre: "Tomate", precio: 25, tipo: "peso" },
    { nombre: "Cebolla", precio: 22, tipo: "peso" },
    { nombre: "Frijol", precio: 38, tipo: "peso" },
    { nombre: "Azúcar", precio: 32, tipo: "peso" }
  ],
  "Taller de motos": [
    { nombre: "Cambio de aceite", precio: 250, tipo: "pieza" },
    { nombre: "Afinación", precio: 600, tipo: "pieza" },
    { nombre: "Cambio de balatas", precio: 180, tipo: "pieza" },
    { nombre: "Ajuste de cadena", precio: 120, tipo: "pieza" },
    { nombre: "Reparación de llanta", precio: 80, tipo: "pieza" },
    { nombre: "Revisión general", precio: 150, tipo: "pieza" }
  ],
  "Taller de carpintería": [
    { nombre: "Hora de trabajo", precio: 150, tipo: "pieza" },
    { nombre: "Reparación de silla", precio: 200, tipo: "pieza" },
    { nombre: "Reparación de puerta", precio: 350, tipo: "pieza" },
    { nombre: "Instalación de bisagras", precio: 80, tipo: "pieza" },
    { nombre: "Corte de madera", precio: 60, tipo: "pieza" },
    { nombre: "Barniz (litro)", precio: 180, tipo: "pieza" }
  ],
  "Salón de uñas": [
    { nombre: "Manicure", precio: 150, tipo: "pieza" },
    { nombre: "Pedicure", precio: 200, tipo: "pieza" },
    { nombre: "Uñas acrílicas", precio: 350, tipo: "pieza" },
    { nombre: "Esmalte en gel", precio: 220, tipo: "pieza" },
    { nombre: "Diseño por uña", precio: 10, tipo: "pieza" },
    { nombre: "Retiro de acrílico", precio: 100, tipo: "pieza" }
  ],
  "Otro": []
};

// estado.config    -> datos del negocio
// estado.productos -> inventario
// estado.cuenta    -> artículos del cliente actual (aún sin guardar)
// estado.ventas    -> historial de cuentas guardadas
function estadoInicial() {
  return {
    config: {
      nombreNegocio: "",
      giro: GIROS[0],
      responsable: "",
      telefono: "",
      direccion: "",
      mensajePie: "¡Gracias por su preferencia!",
      tema: "profesional",
      fondoCaja: "",
      configurado: false
    },
    productos: [],
    cuenta: [],
    ventas: [],
    fiados: [],
    gastos: [],   // { id, concepto, categoria, monto, dia, fecha }
    cortes: [],   // { id, fecha, dia, fondo, ventas, cobros, gastos, otros, esperado, contado, diferencia, nota }
    citas: []     // { id, nombre, telefono, servicio, dia, hora, nota, estado: "pendiente" | "atendida" }
  };
}

// Si los datos vienen de una versión anterior, les faltan listas: se crean vacías
function asegurarListas() {
  ["productos", "cuenta", "ventas", "fiados", "gastos", "cortes", "citas"].forEach((clave) => {
    if (!Array.isArray(estado[clave])) estado[clave] = [];
  });
}

let estado = estadoInicial();

// ---------- Utilidades ----------
const $ = (id) => document.getElementById(id);

function dinero(numero) {
  return numero.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
}

function redondear(numero) {
  return Math.round(numero * 100) / 100;
}

function escapar(texto) {
  return String(texto).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// Devuelve el día en formato AAAA-MM-DD usando la hora local del teléfono
function diaLocal(fecha) {
  const f = new Date(fecha);
  const mes = String(f.getMonth() + 1).padStart(2, "0");
  const dia = String(f.getDate()).padStart(2, "0");
  return `${f.getFullYear()}-${mes}-${dia}`;
}

function nombreDelDia(claveDia) {
  const [anio, mes, dia] = claveDia.split("-").map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString("es-MX", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });
}

function cargarDatos() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_DATOS));
    if (guardado) {
      const base = estadoInicial();
      estado = { ...base, ...guardado, config: { ...base.config, ...(guardado.config || {}) } };
    }
    asegurarListas();
  } catch (error) {
    console.error("No se pudieron leer los datos", error);
  }
}

function guardarDatos() {
  try {
    localStorage.setItem(CLAVE_DATOS, JSON.stringify(estado));
  } catch (error) {
    preguntar({
      icono: "⚠️", titulo: "No se pudo guardar",
      mensaje: "Puede que el teléfono no tenga espacio disponible. Libera espacio y vuelve a intentarlo.",
      aceptar: "Entendido", cancelar: null, peligro: true
    });
  }
}

// Mensaje corto que aparece abajo unos segundos
let temporizadorAviso = null;
function avisar(texto) {
  const caja = $("aviso");
  caja.textContent = texto;
  caja.classList.add("visible");
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => caja.classList.remove("visible"), 2600);
}

// ---------- Ventanas de pregunta y de aviso (reemplazan a confirm y alert) ----------
// Devuelve una promesa: true si la persona acepta, false si cancela.
//   cancelar: null -> muestra solo el botón de aceptar (funciona como un aviso)
//   peligro: true  -> ventana roja, para acciones que borran cosas
function preguntar({ icono = "❓", titulo, mensaje, aceptar = "Aceptar", cancelar = "Cancelar", peligro = false }) {
  return new Promise((resolver) => {
    const ventana = $("dlgMensaje");
    if (ventana.open) { resolver(false); return; }

    $("msgIcono").textContent = icono;
    $("msgTitulo").textContent = titulo;
    $("msgTexto").textContent = mensaje;
    $("btnMsgAceptar").textContent = aceptar;
    $("btnMsgCancelar").textContent = cancelar || "";
    $("btnMsgCancelar").classList.toggle("oculto", cancelar === null);
    ventana.classList.toggle("peligro", peligro);

    const terminar = (respuesta) => {
      ventana.close();
      resolver(respuesta);
    };
    $("btnMsgAceptar").onclick = () => terminar(true);
    $("btnMsgCancelar").onclick = () => terminar(false);
    // Tecla Esc o botón "atrás" del teléfono = cancelar
    ventana.oncancel = (e) => { e.preventDefault(); terminar(false); };
    ventana.showModal();
  });
}

function llenarGiros(select) {
  select.innerHTML = GIROS.map((g) => `<option>${escapar(g)}</option>`).join("");
}

function descargarArchivo(contenido, nombre, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function dibujarTodo() {
  dibujarEncabezado();
  dibujarTemas();
  dibujarCaja();
  dibujarInventario();
  dibujarHistorial();
  dibujarFiados();
  dibujarNegocio(); // negocio.js
}

function dibujarEncabezado() {
  const nombre = estado.config.nombreNegocio || "Mi Caja";
  $("nombreNegocio").textContent = nombre;
  document.title = nombre;
  aplicarTema();
}

// ---------- Temas de color ----------
function temaActual() {
  return TEMAS.find((t) => t.id === estado.config.tema) || TEMAS[0];
}

// Cambia los colores de toda la app (las hojas de estilo usan estas variables)
function aplicarTema() {
  const t = temaActual();
  const raiz = document.documentElement.style;
  raiz.setProperty("--color-principal", t.principal);
  raiz.setProperty("--color-principal-oscuro", t.oscuro);
  raiz.setProperty("--color-claro", t.claro);
  raiz.setProperty("--color-borde", t.borde);
  raiz.setProperty("--color-fondo", t.fondo);
  // Color de la barra superior del teléfono
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", t.principal);
}

function dibujarTemas() {
  const elegido = temaActual().id;
  $("selectorTemas").innerHTML = TEMAS.map((t) => `
    <button type="button" class="tema ${t.id === elegido ? "elegido" : ""}" data-tema="${t.id}">
      <span class="muestra"><i style="background:${t.principal}"></i><i style="background:${t.claro}"></i></span>
      <strong>${escapar(t.nombre)}</strong>
      <small>${escapar(t.detalle)}</small>
    </button>`).join("");
}

$("selectorTemas").addEventListener("click", (e) => {
  const boton = e.target.closest("[data-tema]");
  if (!boton) return;
  estado.config.tema = boton.dataset.tema;
  guardarDatos();
  aplicarTema();
  dibujarTemas();
  avisar("Tema " + temaActual().nombre + " aplicado ✔");
});

// ---------- Navegación entre pantallas ----------
document.querySelectorAll(".tab").forEach((boton) => {
  boton.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("activa"));
    document.querySelectorAll(".vista").forEach((v) => v.classList.remove("activa"));
    boton.classList.add("activa");
    $("vista-" + boton.dataset.vista).classList.add("activa");
    if (boton.dataset.vista === "historial") {
      dibujarHistorial();
      dibujarFiados();
    }
    if (boton.dataset.vista === "caja") dibujarCaja();
    if (boton.dataset.vista === "mas") dibujarNegocio();
    if (boton.dataset.vista === "ajustes") llenarFormularioConfig();
    window.scrollTo(0, 0);
  });
});

// ============================================================
//  CAJA
// ============================================================
function ventasDeHoy() {
  const hoy = diaLocal(new Date());
  return estado.ventas.filter((v) => v.dia === hoy);
}

function totalCuenta() {
  return redondear(estado.cuenta.reduce((suma, it) => suma + it.precio * it.cantidad, 0));
}

function agregarACuenta(producto, cantidad) {
  // Si ya está en la cuenta, solo sumamos la cantidad
  const existente = producto.id
    ? estado.cuenta.find((it) => it.productoId === producto.id)
    : null;

  if (existente) {
    // Se redondea a 3 decimales para evitar errores de punto flotante
    existente.cantidad = Math.round((existente.cantidad + cantidad) * 1000) / 1000;
  } else {
    estado.cuenta.push({
      productoId: producto.id || null,
      nombre: producto.nombre,
      precio: producto.precio,
      tipo: producto.tipo || "pieza",
      cantidad: cantidad
    });
  }
  guardarDatos();
  dibujarCaja();
}

function dibujarCaja() {
  // Título: Cliente N (siguiente número del día)
  const hoy = ventasDeHoy();
  $("tituloCliente").textContent = "Cliente " + (hoy.length + 1);

  const totalHoy = hoy.reduce((s, v) => s + v.total, 0);
  let resumen = `Hoy: ${hoy.length} ${hoy.length === 1 ? "cuenta" : "cuentas"} · ${dinero(totalHoy)}`;
  const cobradoHoy = cobrosDeHoy();
  const deudaTotal = redondear(fiadosPendientes().reduce((s, f) => s + saldoDe(f), 0));
  if (cobradoHoy > 0) resumen += ` · Cobrado de fiados ${dinero(cobradoHoy)}`;
  if (deudaTotal > 0) resumen += ` · Te deben ${dinero(deudaTotal)}`;
  $("resumenDia").textContent = resumen;

  // Tarjeta grande con el resumen de hoy
  const fichas = [`${hoy.length} ${hoy.length === 1 ? "cuenta" : "cuentas"}`];
  if (cobradoHoy > 0) fichas.push(`💵 Cobrado de fiados ${dinero(cobradoHoy)}`);
  if (deudaTotal > 0) fichas.push(`📒 Te deben ${dinero(deudaTotal)}`);
  const citasHoy = citasPendientesHoy().length;
  if (citasHoy > 0) fichas.push(`🗓️ ${citasHoy} ${citasHoy === 1 ? "cita" : "citas"} hoy`);
  const faltantes = productosPorResurtir().length;
  if (faltantes > 0) fichas.push(`🛍️ ${faltantes} por resurtir`);
  $("heroDia").innerHTML = `<small>Vendido hoy</small>
    <div class="cifra">${dinero(totalHoy)}</div>
    <div class="fichas">${fichas.map((f) => `<span class="ficha">${f}</span>`).join("")}</div>`;

  // Lista de la cuenta actual
  const lista = $("listaCuenta");
  if (estado.cuenta.length === 0) {
    lista.innerHTML = `<li class="vacio">La cuenta está vacía.<br>
      <small>Toca un producto de abajo o agrega un artículo a mano.</small></li>`;
  } else {
    lista.innerHTML = estado.cuenta.map((it, i) => {
      const detalle = it.tipo === "peso"
        ? `${it.cantidad} kg × ${dinero(it.precio)}/kg`
        : `${it.cantidad} × ${dinero(it.precio)}`;
      const botonesCantidad = it.tipo === "pieza"
        ? `<button class="secundario mini" data-accion="menos" data-i="${i}">−</button>
           <button class="secundario mini" data-accion="mas" data-i="${i}">+</button>`
        : "";
      return `<li>
        <div class="info">${escapar(it.nombre)}<small>${detalle}</small></div>
        <span class="monto">${dinero(redondear(it.precio * it.cantidad))}</span>
        ${botonesCantidad}
        <button class="peligro mini" data-accion="quitar" data-i="${i}">✕</button>
      </li>`;
    }).join("");
  }
  $("totalCuenta").textContent = dinero(totalCuenta());

  dibujarCambio();
  dibujarRejilla();
}

// Muestra el cambio (o lo que falta) según lo que paga el cliente
function dibujarCambio() {
  const caja = $("cambio");
  const total = totalCuenta();
  const texto = $("recibido").value;
  const recibido = parseFloat(texto);

  if (texto === "" || isNaN(recibido) || total === 0) {
    caja.textContent = "";
    caja.className = "";
    return;
  }
  const diferencia = redondear(recibido - total);
  if (diferencia >= 0) {
    caja.textContent = "Cambio: " + dinero(diferencia);
    caja.className = "cambio-ok";
  } else {
    caja.textContent = "Faltan " + dinero(-diferencia);
    caja.className = "cambio-falta";
  }
}

$("recibido").addEventListener("input", dibujarCambio);

// Botones − + ✕ dentro de la cuenta
$("listaCuenta").addEventListener("click", (e) => {
  const boton = e.target.closest("button");
  if (!boton) return;
  const i = Number(boton.dataset.i);
  const item = estado.cuenta[i];
  if (boton.dataset.accion === "mas") item.cantidad += 1;
  if (boton.dataset.accion === "menos") {
    item.cantidad -= 1;
    if (item.cantidad <= 0) estado.cuenta.splice(i, 1);
  }
  if (boton.dataset.accion === "quitar") estado.cuenta.splice(i, 1);
  guardarDatos();
  dibujarCaja();
});

// Agregar artículo manual (ej. Tomate - 25)
$("formManual").addEventListener("submit", (e) => {
  e.preventDefault();
  const nombre = $("manualNombre").value.trim();
  const precio = parseFloat($("manualPrecio").value);
  if (!nombre || isNaN(precio)) return;

  let producto = { nombre, precio, tipo: "pieza" };

  if ($("manualGuardarInv").checked) {
    producto = { id: Date.now(), nombre, precio, tipo: "pieza", stock: null };
    estado.productos.push(producto);
    dibujarInventario();
  }

  agregarACuenta(producto, 1);
  $("formManual").reset();
});

// Guardar la cuenta como "Cliente N"
$("btnGuardarCuenta").addEventListener("click", async () => {
  if (estado.cuenta.length === 0) {
    avisar("Agrega al menos un artículo a la cuenta");
    return;
  }

  const total = totalCuenta();
  const textoRecibido = $("recibido").value;
  const recibido = textoRecibido === "" ? null : parseFloat(textoRecibido);
  const hayRecibido = recibido !== null && !isNaN(recibido);

  if (hayRecibido && recibido < total) {
    const guardarIgual = await preguntar({
      icono: "💵", titulo: "Pago incompleto",
      mensaje: "El monto recibido es menor al total. ¿Guardar la cuenta de todos modos?",
      aceptar: "Guardar igual", cancelar: "Revisar"
    });
    if (!guardarIgual) return;
  }

  const ahora = new Date();
  const venta = {
    id: Date.now(),
    fecha: ahora.toISOString(),
    dia: diaLocal(ahora),
    numero: ventasDeHoy().length + 1,
    items: estado.cuenta.map((it) => ({ ...it })),
    total: total
  };
  if (hayRecibido && recibido >= total) {
    venta.recibido = recibido;
    venta.cambio = redondear(recibido - total);
  }

  descontarExistencias(estado.cuenta);

  estado.ventas.unshift(venta); // el más nuevo primero
  estado.cuenta = [];
  $("recibido").value = "";
  guardarDatos();
  dibujarCaja();
  dibujarInventario();
  avisar(`Cliente ${venta.numero} guardado · ${dinero(total)}`);
});

$("btnVaciar").addEventListener("click", async () => {
  if (estado.cuenta.length === 0) return;
  const acepta = await preguntar({
    icono: "🧹", titulo: "Vaciar cuenta",
    mensaje: "Se quitarán todos los artículos de la cuenta actual. ¿Continuar?",
    aceptar: "Vaciar", peligro: true
  });
  if (acepta) {
    estado.cuenta = [];
    $("recibido").value = "";
    guardarDatos();
    dibujarCaja();
  }
});

$("btnCierreHoy").addEventListener("click", () => generarPDFdelDia(diaLocal(new Date())));

// ---------- Productos en la pantalla de caja ----------
function dibujarRejilla() {
  const texto = $("buscar").value.trim().toLowerCase();
  const productos = estado.productos.filter((p) => p.nombre.toLowerCase().includes(texto));
  const contenedor = $("rejillaProductos");

  if (estado.productos.length === 0) {
    contenedor.innerHTML = `<p class="vacio" style="grid-column:1/-1">Aún no tienes productos.<br>
      Agrégalos en <b>Inventario</b> o escribe los artículos a mano arriba.</p>`;
    return;
  }
  if (productos.length === 0) {
    contenedor.innerHTML = '<p class="vacio" style="grid-column:1/-1">Sin resultados</p>';
    return;
  }

  contenedor.innerHTML = productos.map((p) => {
    const sinStock = p.stock !== null && p.stock !== undefined && p.stock <= 0;
    const unidad = p.tipo === "peso" ? "/kg" : "";
    return `<button class="producto ${sinStock ? "agotado" : ""}" data-id="${p.id}">
      <strong>${escapar(p.nombre)}</strong>
      <span>${dinero(p.precio)}${unidad}${sinStock ? " · agotado" : ""}</span>
    </button>`;
  }).join("");
}

$("buscar").addEventListener("input", dibujarRejilla);

let productoPendiente = null; // producto por peso esperando cantidad

$("rejillaProductos").addEventListener("click", (e) => {
  const boton = e.target.closest(".producto");
  if (!boton) return;
  const producto = estado.productos.find((p) => p.id === Number(boton.dataset.id));
  if (!producto) return;

  if (producto.tipo === "peso") {
    productoPendiente = producto;
    $("dlgTitulo").textContent = producto.nombre;
    $("dlgPrecio").textContent = dinero(producto.precio) + " por kilo";
    $("dlgValor").value = "";
    dibujarSubtotalPeso();
    $("dlgCantidad").showModal();
    $("dlgValor").focus();
  } else {
    agregarACuenta(producto, 1);
  }
});

$("formCantidad").addEventListener("submit", (e) => {
  e.preventDefault();
  const cantidad = parseFloat($("dlgValor").value);
  if (productoPendiente && cantidad > 0) agregarACuenta(productoPendiente, cantidad);
  productoPendiente = null;
  $("dlgCantidad").close();
});

$("dlgCancelar").addEventListener("click", () => {
  productoPendiente = null;
  $("dlgCantidad").close();
});

// Muestra cuánto cuesta lo que se está pesando
function dibujarSubtotalPeso() {
  const kilos = parseFloat($("dlgValor").value);
  const subtotal = productoPendiente && kilos > 0 ? redondear(kilos * productoPendiente.precio) : 0;
  $("dlgSubtotal").textContent = dinero(subtotal);
}

$("dlgValor").addEventListener("input", dibujarSubtotalPeso);

// Botones rápidos: ¼, ½, 1 y 2 kg
$("dlgAtajos").addEventListener("click", (e) => {
  const boton = e.target.closest("[data-kilos]");
  if (!boton) return;
  $("dlgValor").value = boton.dataset.kilos;
  dibujarSubtotalPeso();
});

// ============================================================
//  INVENTARIO
// ============================================================
let idEditando = null;

function dibujarInventario() {
  const lista = $("listaInventario");
  if (estado.productos.length === 0) {
    lista.innerHTML = '<li class="vacio">Sin productos todavía.<br><small>Usa el formulario de arriba para agregar el primero.</small></li>';
  } else {
    const ordenados = [...estado.productos].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    lista.innerHTML = ordenados.map((p) => {
      const unidad = p.tipo === "peso" ? "/kg" : "";
      const existencia = (p.stock === null || p.stock === undefined)
        ? "Sin control de existencia"
        : `Existencia: ${p.stock}${p.tipo === "peso" ? " kg" : ""}${estaPorResurtir(p) ? " · ⚠️ por resurtir" : ""}`;
      return `<li>
        <div class="info">${escapar(p.nombre)}<small>${dinero(p.precio)}${unidad} · ${existencia}</small></div>
        <button class="secundario mini" data-accion="editar" data-id="${p.id}">Editar</button>
        <button class="peligro mini" data-accion="borrar" data-id="${p.id}">✕</button>
      </li>`;
    }).join("");
  }
  dibujarRejilla();
}

function limpiarFormularioInventario() {
  idEditando = null;
  $("formInventario").reset();
  $("tituloFormInv").textContent = "Nuevo producto";
  $("btnCancelarEdicion").classList.add("oculto");
}

$("formInventario").addEventListener("submit", (e) => {
  e.preventDefault();
  const nombre = $("invNombre").value.trim();
  const precio = parseFloat($("invPrecio").value);
  const tipo = $("invTipo").value;
  const textoStock = $("invStock").value;
  const stock = textoStock === "" ? null : parseFloat(textoStock);
  const textoMinimo = $("invMinimo").value;
  const minimo = textoMinimo === "" ? null : parseFloat(textoMinimo);
  if (!nombre || isNaN(precio)) return;

  if (idEditando) {
    const prod = estado.productos.find((p) => p.id === idEditando);
    Object.assign(prod, { nombre, precio, tipo, stock, minimo });
  } else {
    estado.productos.push({ id: Date.now(), nombre, precio, tipo, stock, minimo });
  }

  guardarDatos();
  limpiarFormularioInventario();
  dibujarInventario();
  dibujarNegocio();
  avisar("Producto guardado ✔");
});

$("btnCancelarEdicion").addEventListener("click", limpiarFormularioInventario);

$("listaInventario").addEventListener("click", async (e) => {
  const boton = e.target.closest("button");
  if (!boton) return;
  const id = Number(boton.dataset.id);
  const prod = estado.productos.find((p) => p.id === id);

  if (boton.dataset.accion === "editar") {
    idEditando = id;
    $("invNombre").value = prod.nombre;
    $("invPrecio").value = prod.precio;
    $("invTipo").value = prod.tipo;
    $("invStock").value = prod.stock ?? "";
    $("invMinimo").value = prod.minimo ?? "";
    $("tituloFormInv").textContent = "Editar producto";
    $("btnCancelarEdicion").classList.remove("oculto");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (boton.dataset.accion === "borrar") {
    const acepta = await preguntar({
      icono: "🗑️", titulo: "Borrar producto",
      mensaje: `¿Borrar "${prod.nombre}" del inventario?`,
      aceptar: "Borrar", peligro: true
    });
    if (!acepta) return;
    estado.productos = estado.productos.filter((p) => p.id !== id);
    guardarDatos();
    dibujarInventario();
  }
});

// Agrega los productos de ejemplo del giro (sin repetir los que ya existen)
function cargarEjemplos(giro) {
  const ejemplos = EJEMPLOS[giro] || [];
  const existentes = new Set(estado.productos.map((p) => p.nombre.toLowerCase()));
  let agregados = 0;
  ejemplos.forEach((ej, i) => {
    if (existentes.has(ej.nombre.toLowerCase())) return;
    estado.productos.push({ id: Date.now() + i, nombre: ej.nombre, precio: ej.precio, tipo: ej.tipo, stock: null });
    agregados++;
  });
  return agregados;
}

// ============================================================
//  HISTORIAL (por día, del más nuevo al más viejo)
// ============================================================
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
  "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// Lo que la persona eligió en el buscador (vacío = todos)
const filtroFecha = { dia: "", mes: "", anio: "" };

// ¿Este día "2026-11-28" cumple con el buscador?
function cumpleFecha(clave) {
  const [anio, mes, dia] = clave.split("-");
  if (filtroFecha.anio && Number(anio) !== Number(filtroFecha.anio)) return false;
  if (filtroFecha.mes && Number(mes) !== Number(filtroFecha.mes)) return false;
  if (filtroFecha.dia && Number(dia) !== Number(filtroFecha.dia)) return false;
  return true;
}

// Años que tienen movimientos (ventas, fiados o cobros), del más nuevo al más viejo
function aniosConMovimientos() {
  const anios = new Set([new Date().getFullYear()]);
  estado.ventas.forEach((v) => anios.add(Number(v.dia.slice(0, 4))));
  estado.gastos.forEach((g) => anios.add(Number(g.dia.slice(0, 4))));
  estado.fiados.forEach((f) => {
    anios.add(Number(f.dia.slice(0, 4)));
    (f.abonos || []).forEach((a) => anios.add(Number(a.dia.slice(0, 4))));
  });
  return [...anios].sort((x, y) => y - x);
}

function llenarFiltrosFecha() {
  const opciones = (lista) => lista.map(([valor, texto]) => `<option value="${valor}">${texto}</option>`).join("");
  const dias = [["", "Todos"]];
  for (let d = 1; d <= 31; d++) dias.push([d, d]);
  const meses = [["", "Todos"]].concat(MESES.map((m, i) => [i + 1, m.charAt(0).toUpperCase() + m.slice(1)]));
  const anios = [["", "Todos"]].concat(aniosConMovimientos().map((n) => [n, n]));
  $("filtroDia").innerHTML = opciones(dias);
  $("filtroMes").innerHTML = opciones(meses);
  $("filtroAnio").innerHTML = opciones(anios);
  $("filtroDia").value = filtroFecha.dia;
  $("filtroMes").value = filtroFecha.mes;
  $("filtroAnio").value = filtroFecha.anio;
}

["filtroDia", "filtroMes", "filtroAnio"].forEach((id) => {
  $(id).addEventListener("change", () => {
    filtroFecha.dia = $("filtroDia").value;
    filtroFecha.mes = $("filtroMes").value;
    filtroFecha.anio = $("filtroAnio").value;
    // Si elige mes sin año, se usa el año actual para no confundir
    if (filtroFecha.mes && !filtroFecha.anio) filtroFecha.anio = String(new Date().getFullYear());
    dibujarHistorial();
  });
});

$("btnLimpiarFecha").addEventListener("click", () => {
  filtroFecha.dia = filtroFecha.mes = filtroFecha.anio = "";
  dibujarHistorial();
});

function dibujarHistorial() {
  const contenedor = $("contenedorHistorial");
  llenarFiltrosFecha();

  const hayFiltro = !!(filtroFecha.dia || filtroFecha.mes || filtroFecha.anio);
  const mesCompleto = !!(filtroFecha.mes && filtroFecha.anio);
  $("btnLimpiarFecha").classList.toggle("oculto", !hayFiltro);
  $("btnReporteMes").disabled = !mesCompleto;
  $("ayudaReporteMes").classList.toggle("oculto", mesCompleto);
  $("resumenFiltro").classList.toggle("oculto", !hayFiltro);

  if (estado.ventas.length === 0) {
    $("resumenFiltro").classList.add("oculto");
    contenedor.innerHTML = `<div class="tarjeta"><p class="vacio">Todavía no hay cuentas guardadas.<br>
      <small>Cuando guardes la primera cuenta en Caja, aparecerá aquí.</small></p></div>`;
    return;
  }

  const ventasVisibles = estado.ventas.filter((v) => cumpleFecha(v.dia));
  if (hayFiltro) {
    const suma = redondear(ventasVisibles.reduce((s, v) => s + v.total, 0));
    $("resumenFiltro").textContent = `${ventasVisibles.length} ${ventasVisibles.length === 1 ? "cuenta" : "cuentas"} · ${dinero(suma)}`;
  }
  if (ventasVisibles.length === 0) {
    contenedor.innerHTML = `<div class="tarjeta"><p class="vacio">No hay cuentas en esa fecha.<br>
      <small>Prueba con otro día, mes o año.</small></p></div>`;
    return;
  }

  // Agrupar por día
  const porDia = {};
  ventasVisibles.forEach((v) => {
    (porDia[v.dia] = porDia[v.dia] || []).push(v);
  });

  // Días ordenados del más nuevo al más viejo
  const dias = Object.keys(porDia).sort().reverse();

  contenedor.innerHTML = dias.map((dia) => {
    const ventas = porDia[dia].sort((a, b) => b.fecha.localeCompare(a.fecha));
    const totalDia = redondear(ventas.reduce((s, v) => s + v.total, 0));

    const tarjetas = ventas.map((v) => {
      const hora = new Date(v.fecha).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
      const detalle = v.items.map((it) => {
        const cant = it.tipo === "peso" ? `${it.cantidad} kg ×` : `${it.cantidad} ×`;
        return `<li>
          <div class="info">${escapar(it.nombre)}<small>${cant} ${dinero(it.precio)}</small></div>
          <span class="monto">${dinero(redondear(it.precio * it.cantidad))}</span>
        </li>`;
      }).join("");
      const pagado = v.recibido !== undefined
        ? `<p class="chico pagado">Recibido ${dinero(v.recibido)} · Cambio ${dinero(v.cambio)}</p>`
        : "";

      return `<details class="venta">
        <summary>
          <span><strong>Cliente ${v.numero}</strong><span class="hora">${hora}</span></span>
          <strong>${dinero(v.total)}</strong>
        </summary>
        <ul class="lista">${detalle}</ul>
        ${pagado}
        <div class="botones"><button class="peligro" data-borrar="${v.id}">Eliminar cuenta</button></div>
      </details>`;
    }).join("");

    return `<div class="dia">
      <div class="dia-cabecera">
        <div>
          <span class="dia-nombre">${nombreDelDia(dia)}</span>
          <small>${ventas.length} ${ventas.length === 1 ? "cuenta" : "cuentas"} · ${dinero(totalDia)}</small>
        </div>
        <button class="secundario mini" data-pdf="${dia}">📄 PDF</button>
      </div>
      ${tarjetas}
    </div>`;
  }).join("");
}

$("contenedorHistorial").addEventListener("click", async (e) => {
  const botonPdf = e.target.closest("[data-pdf]");
  if (botonPdf) {
    generarPDFdelDia(botonPdf.dataset.pdf);
    return;
  }

  const botonBorrar = e.target.closest("[data-borrar]");
  if (botonBorrar) {
    const acepta = await preguntar({
      icono: "🗑️", titulo: "Eliminar cuenta",
      mensaje: "¿Eliminar esta cuenta del historial? Ya no aparecerá en los reportes.",
      aceptar: "Eliminar", peligro: true
    });
    if (!acepta) return;
    estado.ventas = estado.ventas.filter((v) => v.id !== Number(botonBorrar.dataset.borrar));
    guardarDatos();
    dibujarHistorial();
    dibujarCaja();
  }
});

// ============================================================
//  FIADOS (cuentas pendientes: el "vale" o "la libreta")
//  Cada fiado: { id, nombre, nota, fecha, dia, items, total, abonos: [{ id, fecha, dia, monto }] }
//  No cuenta como venta del día: el dinero entra cuando la persona abona o paga.
// ============================================================

// Descuenta de la existencia lo que sale de la tienda (venta o fiado)
function descontarExistencias(items) {
  items.forEach((it) => {
    const prod = estado.productos.find((p) => p.id === it.productoId);
    if (prod && prod.stock !== null && prod.stock !== undefined) {
      prod.stock = Math.max(0, Math.round((prod.stock - it.cantidad) * 1000) / 1000);
    }
  });
}

// "Don Pedro", "don pedro" y "DON PEDRO" cuentan como la misma persona (sin importar acentos)
function claveNombre(nombre) {
  return String(nombre).trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function totalAbonado(fiado) {
  return redondear((fiado.abonos || []).reduce((suma, a) => suma + a.monto, 0));
}

function saldoDe(fiado) {
  return Math.max(0, redondear(fiado.total - totalAbonado(fiado)));
}

function fiadosPendientes() {
  return estado.fiados.filter((f) => saldoDe(f) > 0);
}

// Dinero que se cobró hoy de fiados anteriores
function cobrosDeHoy() {
  const hoy = diaLocal(new Date());
  let suma = 0;
  estado.fiados.forEach((f) => (f.abonos || []).forEach((a) => { if (a.dia === hoy) suma += a.monto; }));
  return redondear(suma);
}

// ---------- Apuntar un fiado desde la Caja ----------
$("btnFiar").addEventListener("click", () => {
  if (estado.cuenta.length === 0) {
    avisar("Agrega al menos un artículo a la cuenta");
    return;
  }
  $("formFiado").reset();
  const cantidad = estado.cuenta.length;
  $("fiadoResumen").textContent = `${cantidad} ${cantidad === 1 ? "artículo" : "artículos"}`;
  $("fiadoTotal").textContent = dinero(totalCuenta());

  // Nombres que ya se han usado, para elegirlos sin volver a escribirlos
  const nombres = [...new Set(estado.fiados.map((f) => f.nombre))];
  $("listaNombresFiado").innerHTML = nombres.map((n) => `<option value="${escapar(n)}">`).join("");

  $("dlgFiado").showModal();
  $("fiadoNombre").focus();
});

$("btnCancelarFiado").addEventListener("click", () => $("dlgFiado").close());

$("formFiado").addEventListener("submit", (e) => {
  e.preventDefault();
  const nombre = $("fiadoNombre").value.trim().replace(/\s+/g, " ");
  if (!nombre) return;

  // Si la persona ya existe, se conserva cómo se escribió su nombre la primera vez
  const existente = estado.fiados.find((f) => claveNombre(f.nombre) === claveNombre(nombre));
  const ahora = new Date();
  estado.fiados.unshift({
    id: Date.now(),
    nombre: existente ? existente.nombre : nombre,
    nota: $("fiadoNota").value.trim(),
    fecha: ahora.toISOString(),
    dia: diaLocal(ahora),
    items: estado.cuenta.map((it) => ({ ...it })),
    total: totalCuenta(),
    abonos: []
  });

  descontarExistencias(estado.cuenta);
  estado.cuenta = [];
  $("recibido").value = "";
  guardarDatos();
  $("dlgFiado").close();
  dibujarCaja();
  dibujarInventario();
  dibujarFiados();
  avisar(`Fiado apuntado a ${nombre} ✔`);
});

// ---------- Pestañas del Historial: Ventas / Fiados ----------
$("subHistorial").addEventListener("click", (e) => {
  const boton = e.target.closest("[data-sub]");
  if (!boton) return;
  document.querySelectorAll("#subHistorial button").forEach((b) => b.classList.toggle("activo", b === boton));
  const verFiados = boton.dataset.sub === "fiados";
  $("panelVentas").classList.toggle("oculto", verFiados);
  $("contenedorFiados").classList.toggle("oculto", !verFiados);
  if (verFiados) dibujarFiados();
});

let filtroFiados = "pendientes";

$("filtroFiados").addEventListener("click", (e) => {
  const boton = e.target.closest("[data-filtro]");
  if (!boton) return;
  filtroFiados = boton.dataset.filtro;
  document.querySelectorAll("#filtroFiados .chip").forEach((b) => b.classList.toggle("elegido", b === boton));
  dibujarFiados();
});

$("buscarFiado").addEventListener("input", dibujarFiados);

// ---------- Lista de fiados, agrupada por persona ----------
function tarjetaFiado(f) {
  const saldo = saldoDe(f);
  const formato = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" };
  const cuando = new Date(f.fecha).toLocaleString("es-MX", formato);

  const productos = f.items.map((it) => {
    const cant = it.tipo === "peso" ? `${it.cantidad} kg ×` : `${it.cantidad} ×`;
    return `<li>
      <div class="info">${escapar(it.nombre)}<small>${cant} ${dinero(it.precio)}</small></div>
      <span class="monto">${dinero(redondear(it.precio * it.cantidad))}</span>
    </li>`;
  }).join("");

  const abonos = (f.abonos || []).map((a) => `<li>
      <div class="info">Abono<small>${new Date(a.fecha).toLocaleString("es-MX", formato)}</small></div>
      <span class="monto">− ${dinero(a.monto)}</span>
    </li>`).join("");

  return `<details class="venta">
    <summary>
      <span><strong>${cuando}</strong>${f.nota ? `<small class="nota-fiado">${escapar(f.nota)}</small>` : ""}</span>
      <strong class="${saldo > 0 ? "debe" : "saldada"}">${saldo > 0 ? dinero(saldo) : "Pagado ✔"}</strong>
    </summary>
    <ul class="lista">${productos}</ul>
    ${abonos ? `<p class="chico etiqueta">Abonos recibidos</p><ul class="lista">${abonos}</ul>` : ""}
    <p class="chico pagado">Total ${dinero(f.total)} · Abonado ${dinero(totalAbonado(f))} · Debe ${dinero(saldo)}</p>
    <div class="botones">
      ${saldo > 0 ? `<button class="primario" data-abonar="${f.id}">💵 Abonar o cobrar</button>` : ""}
      <button class="peligro" data-borrar-fiado="${f.id}">Eliminar</button>
    </div>
  </details>`;
}

function dibujarFiados() {
  const pendientes = fiadosPendientes();
  const deuda = redondear(pendientes.reduce((suma, f) => suma + saldoDe(f), 0));
  const personas = new Set(pendientes.map((f) => claveNombre(f.nombre))).size;
  $("badgeFiados").textContent = pendientes.length ? String(pendientes.length) : "";

  $("resumenFiados").innerHTML = deuda > 0
    ? `<small class="chico">Te deben</small>
       <div class="deuda-total">${dinero(deuda)}</div>
       <small class="chico">${personas} ${personas === 1 ? "persona" : "personas"} ·
         ${pendientes.length} ${pendientes.length === 1 ? "fiado pendiente" : "fiados pendientes"}</small>`
    : `<p class="vacio" style="padding:4px 0">🎉 No tienes fiados pendientes.</p>`;

  const busqueda = claveNombre($("buscarFiado").value);
  const lista = estado.fiados.filter((f) => {
    const debe = saldoDe(f) > 0;
    if (filtroFiados === "pendientes" && !debe) return false;
    if (filtroFiados === "pagados" && debe) return false;
    return !busqueda || claveNombre(f.nombre).includes(busqueda) || claveNombre(f.nota || "").includes(busqueda);
  });

  if (lista.length === 0) {
    const mensaje = estado.fiados.length === 0
      ? `Todavía no hay fiados.<br><small>En Caja, arma la cuenta y toca <b>📒 Se lo lleva fiado</b>.</small>`
      : "No hay fiados con ese filtro.";
    $("listaFiados").innerHTML = `<div class="tarjeta"><p class="vacio">${mensaje}</p></div>`;
    return;
  }

  // Juntar los fiados de cada persona (la lista ya viene del más nuevo al más viejo)
  const grupos = new Map();
  lista.forEach((f) => {
    const clave = claveNombre(f.nombre);
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(f);
  });

  $("listaFiados").innerHTML = [...grupos.values()].map((fiados) => {
    const saldo = redondear(fiados.reduce((suma, f) => suma + saldoDe(f), 0));
    return `<div class="persona">
      <div class="persona-cab">
        <div>
          <strong class="persona-nombre">${escapar(fiados[0].nombre)}</strong>
          <small>${fiados.length} ${fiados.length === 1 ? "fiado" : "fiados"}</small>
        </div>
        <strong class="${saldo > 0 ? "debe" : "saldada"}">${saldo > 0 ? dinero(saldo) : "Pagado ✔"}</strong>
      </div>
      ${fiados.map(tarjetaFiado).join("")}
    </div>`;
  }).join("");
}

// ---------- Abonar o cobrar ----------
let fiadoEnAbono = null;

function abrirAbono(id) {
  const fiado = estado.fiados.find((f) => f.id === id);
  if (!fiado) return;
  fiadoEnAbono = fiado;
  const saldo = saldoDe(fiado);
  $("abonoNombre").textContent = fiado.nombre;
  $("abonoSaldo").textContent = "Debe " + dinero(saldo);
  $("abonoTodo").textContent = "Pagar todo · " + dinero(saldo);
  $("abonoMonto").max = saldo;
  $("abonoMonto").value = "";
  $("dlgAbono").showModal();
  $("abonoMonto").focus();
}

$("abonoTodo").addEventListener("click", () => {
  if (fiadoEnAbono) $("abonoMonto").value = saldoDe(fiadoEnAbono);
});

$("btnCancelarAbono").addEventListener("click", () => {
  fiadoEnAbono = null;
  $("dlgAbono").close();
});

$("formAbono").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!fiadoEnAbono) return;
  const saldo = saldoDe(fiadoEnAbono);
  const monto = redondear(parseFloat($("abonoMonto").value));
  if (!(monto > 0) || monto > saldo) return;

  const ahora = new Date();
  fiadoEnAbono.abonos = fiadoEnAbono.abonos || [];
  fiadoEnAbono.abonos.push({ id: Date.now(), fecha: ahora.toISOString(), dia: diaLocal(ahora), monto: monto });

  const nombre = fiadoEnAbono.nombre;
  const quedaPorPagar = saldoDe(fiadoEnAbono);
  fiadoEnAbono = null;
  guardarDatos();
  $("dlgAbono").close();
  dibujarFiados();
  dibujarCaja();
  avisar(quedaPorPagar > 0
    ? `Abono registrado ✔ · ${nombre} aún debe ${dinero(quedaPorPagar)}`
    : `¡${nombre} pagó este fiado por completo! 🎉`);
});

// ---------- Eliminar un fiado ----------
$("listaFiados").addEventListener("click", async (e) => {
  const botonAbonar = e.target.closest("[data-abonar]");
  if (botonAbonar) {
    abrirAbono(Number(botonAbonar.dataset.abonar));
    return;
  }

  const botonBorrar = e.target.closest("[data-borrar-fiado]");
  if (botonBorrar) {
    const id = Number(botonBorrar.dataset.borrarFiado);
    const fiado = estado.fiados.find((f) => f.id === id);
    if (!fiado) return;
    const acepta = await preguntar({
      icono: "🗑️", titulo: "Eliminar fiado",
      mensaje: `¿Eliminar este fiado de ${fiado.nombre} (${dinero(fiado.total)})? Ya no aparecerá en la lista ni en los reportes.`,
      aceptar: "Eliminar", peligro: true
    });
    if (!acepta) return;
    estado.fiados = estado.fiados.filter((f) => f.id !== id);
    guardarDatos();
    dibujarFiados();
    dibujarCaja();
  }
});

// ============================================================
//  REPORTE EN PDF
// ============================================================
let urlPdfActual = null;
let archivoPdfActual = null;

function generarPDFdelDia(dia) {
  // En el reporte van en orden: Cliente 1, 2, 3...
  const ventas = estado.ventas
    .filter((v) => v.dia === dia)
    .sort((a, b) => a.numero - b.numero);

  // Fiados apuntados ese día y dinero cobrado de fiados ese día
  const fiadosNuevos = estado.fiados
    .filter((f) => f.dia === dia)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((f) => ({ nombre: f.nombre, nota: f.nota, monto: f.total }));
  const cobros = [];
  estado.fiados.forEach((f) => (f.abonos || []).forEach((a) => {
    if (a.dia === dia) cobros.push({ nombre: f.nombre, nota: f.nota, monto: a.monto, fecha: a.fecha });
  }));
  cobros.sort((a, b) => a.fecha.localeCompare(b.fecha));

  if (ventas.length === 0 && fiadosNuevos.length === 0 && cobros.length === 0) {
    avisar("No hay movimientos guardados en ese día");
    return;
  }

  try {
    const blob = crearReporteDia({
      config: estado.config,
      fechaTexto: nombreDelDia(dia),
      ventas: ventas,
      colores: temaActual(),
      fiado: { nuevos: fiadosNuevos, cobros: cobros },
      generadoEn: new Date().toLocaleString("es-MX")
    });
    const totalDia = redondear(ventas.reduce((suma, v) => suma + v.total, 0));
    let resumen = `${ventas.length} ${ventas.length === 1 ? "cuenta" : "cuentas"} · ${dinero(totalDia)}`;
    if (fiadosNuevos.length) resumen += ` · ${fiadosNuevos.length} ${fiadosNuevos.length === 1 ? "fiado" : "fiados"}`;
    mostrarPDF(blob, `reporte-ventas-${dia}.pdf`, nombreDelDia(dia), resumen);
  } catch (error) {
    console.error(error);
    preguntar({
      icono: "⚠️", titulo: "No se pudo generar el PDF",
      mensaje: "Intenta de nuevo. Si el problema sigue, cierra y vuelve a abrir la app.",
      aceptar: "Entendido", cancelar: null, peligro: true
    });
  }
}

// ---------- Reporte mensual ----------
function generarPDFdelMes(anio, mes) {
  const prefijo = `${anio}-${String(mes).padStart(2, "0")}-`;
  const delMes = (dia) => dia.startsWith(prefijo);
  const mesTexto = `${MESES[mes - 1]} de ${anio}`;

  const ventas = estado.ventas.filter((v) => delMes(v.dia));

  // Ventas por día (del 1 al 31)
  const porDia = {};
  ventas.forEach((v) => {
    porDia[v.dia] = porDia[v.dia] || { dia: v.dia, cuentas: 0, total: 0 };
    porDia[v.dia].cuentas++;
    porDia[v.dia].total = redondear(porDia[v.dia].total + v.total);
  });
  const dias = Object.values(porDia).sort((x, y) => x.dia.localeCompare(y.dia)).map((d) => {
    const [aa, mm, dd] = d.dia.split("-").map(Number);
    const texto = new Date(aa, mm - 1, dd).toLocaleDateString("es-MX", { weekday: "long", day: "numeric" });
    return { texto: texto.charAt(0).toUpperCase() + texto.slice(1), cuentas: d.cuentas, total: d.total };
  });

  // Fiados del mes por persona: lo apuntado y lo cobrado
  const personas = new Map();
  const persona = (nombre) => {
    const clave = claveNombre(nombre);
    if (!personas.has(clave)) personas.set(clave, { nombre: nombre, apuntado: 0, cobrado: 0 });
    return personas.get(clave);
  };
  estado.fiados.forEach((f) => {
    if (delMes(f.dia)) persona(f.nombre).apuntado = redondear(persona(f.nombre).apuntado + f.total);
    (f.abonos || []).forEach((ab) => {
      if (delMes(ab.dia)) persona(f.nombre).cobrado = redondear(persona(f.nombre).cobrado + ab.monto);
    });
  });
  const listaPersonas = [...personas.values()].sort((x, y) => y.apuntado - x.apuntado);
  const pendiente = redondear(fiadosPendientes().reduce((s, f) => s + saldoDe(f), 0));

  const finanzas = resumenFinanzas(anio, mes); // negocio.js

  if (ventas.length === 0 && listaPersonas.length === 0 && finanzas.gastos.length === 0) {
    avisar("No hay movimientos guardados en ese mes");
    return;
  }

  try {
    const blob = crearReporteMes({
      config: estado.config,
      mesTexto: mesTexto,
      ventas: ventas,
      dias: dias,
      fiado: {
        personas: listaPersonas,
        apuntado: redondear(listaPersonas.reduce((s, p) => s + p.apuntado, 0)),
        cobrado: redondear(listaPersonas.reduce((s, p) => s + p.cobrado, 0)),
        pendiente: pendiente
      },
      finanzas: finanzas,
      informe: datosInforme(anio, mes), // informes.js: datos de las gráficas
      colores: temaActual(),
      generadoEn: new Date().toLocaleString("es-MX")
    });
    const total = redondear(ventas.reduce((s, v) => s + v.total, 0));
    mostrarPDF(blob, `reporte-mensual-${anio}-${String(mes).padStart(2, "0")}.pdf`,
      mesTexto.charAt(0).toUpperCase() + mesTexto.slice(1),
      `${ventas.length} ${ventas.length === 1 ? "cuenta" : "cuentas"} · ${dinero(total)}`);
  } catch (error) {
    console.error(error);
    preguntar({
      icono: "⚠️", titulo: "No se pudo generar el PDF",
      mensaje: "Intenta de nuevo. Si el problema sigue, cierra y vuelve a abrir la app.",
      aceptar: "Entendido", cancelar: null, peligro: true
    });
  }
}

$("btnReporteMes").addEventListener("click", () => {
  if (filtroFecha.mes && filtroFecha.anio) generarPDFdelMes(Number(filtroFecha.anio), Number(filtroFecha.mes));
});

function mostrarPDF(blob, nombre, fechaTexto, resumen) {
  if (urlPdfActual) URL.revokeObjectURL(urlPdfActual);
  archivoPdfActual = new File([blob], nombre, { type: "application/pdf" });
  urlPdfActual = URL.createObjectURL(archivoPdfActual);

  $("enlacePDF").href = urlPdfActual;
  $("enlacePDF").download = nombre;
  $("pdfNombre").textContent = nombre;
  $("pdfTamano").textContent = Math.max(1, Math.round(blob.size / 1024)) + " KB · PDF";
  $("pdfResumen").textContent = fechaTexto + " · " + resumen;

  const puedeCompartir = !!(navigator.canShare && navigator.canShare({ files: [archivoPdfActual] }));
  $("btnCompartir").classList.toggle("oculto", !puedeCompartir);
  $("dlgPdf").showModal();
}

$("btnCompartir").addEventListener("click", async () => {
  if (!archivoPdfActual) return;
  try {
    await navigator.share({ files: [archivoPdfActual], title: archivoPdfActual.name });
  } catch (error) {
    // La persona canceló el menú de compartir: no pasa nada
  }
});

$("btnCerrarPdf").addEventListener("click", () => $("dlgPdf").close());

// ============================================================
//  AJUSTES, BIENVENIDA Y AYUDA
// ============================================================
function llenarFormularioConfig() {
  const c = estado.config;
  $("cfgNombre").value = c.nombreNegocio;
  $("cfgGiro").value = c.giro;
  $("cfgResponsable").value = c.responsable;
  $("cfgTelefono").value = c.telefono;
  $("cfgDireccion").value = c.direccion;
  $("cfgMensaje").value = c.mensajePie;
}

$("formConfig").addEventListener("submit", (e) => {
  e.preventDefault();
  estado.config = {
    ...estado.config,
    nombreNegocio: $("cfgNombre").value.trim(),
    giro: $("cfgGiro").value,
    responsable: $("cfgResponsable").value.trim(),
    telefono: $("cfgTelefono").value.trim(),
    direccion: $("cfgDireccion").value.trim(),
    mensajePie: $("cfgMensaje").value.trim(),
    configurado: true
  };
  guardarDatos();
  dibujarEncabezado();
  avisar("Datos del negocio guardados ✔");
});

// Guía de uso
$("btnAyuda").addEventListener("click", () => $("dlgGuia").showModal());
$("btnVerGuia").addEventListener("click", () => $("dlgGuia").showModal());
$("btnCerrarGuia").addEventListener("click", () => $("dlgGuia").close());

// Bienvenida (solo la primera vez)
$("dlgBienvenida").addEventListener("cancel", (e) => e.preventDefault());

$("formBienvenida").addEventListener("submit", (e) => {
  e.preventDefault();
  estado.config.nombreNegocio = $("bienNombre").value.trim();
  estado.config.giro = $("bienGiro").value;
  estado.config.configurado = true;
  if ($("bienEjemplos").checked && estado.productos.length === 0) cargarEjemplos(estado.config.giro);
  guardarDatos();
  dibujarTodo();
  llenarFormularioConfig();
  $("dlgBienvenida").close();
  $("dlgGuia").showModal();
});

$("btnBienOmitir").addEventListener("click", () => {
  estado.config.configurado = true;
  guardarDatos();
  dibujarTodo();
  $("dlgBienvenida").close();
});

$("btnEjemplos").addEventListener("click", () => {
  const giro = estado.config.giro;
  if ((EJEMPLOS[giro] || []).length === 0) {
    avisar("Para este tipo de negocio no hay ejemplos");
    return;
  }
  const agregados = cargarEjemplos(giro);
  guardarDatos();
  dibujarInventario();
  avisar(agregados ? `Se agregaron ${agregados} productos de ejemplo` : "Los ejemplos ya estaban en tu inventario");
});

// Donaciones voluntarias por PayPal
const ENLACE_PAYPAL = "https://www.paypal.me/" + PAYPAL_USUARIO;

function dibujarDonar() {
  const montos = MONTOS_DONACION.map((m) =>
    `<a class="chip" href="${ENLACE_PAYPAL}/${m}MXN" target="_blank" rel="noopener noreferrer">$${m}</a>`
  ).join("");
  $("donarMontos").innerHTML = montos +
    `<a class="chip" href="${ENLACE_PAYPAL}" target="_blank" rel="noopener noreferrer">Otra cantidad</a>`;
}

$("btnDonar").addEventListener("click", () => $("dlgDonar").showModal());
$("btnCerrarDonar").addEventListener("click", () => $("dlgDonar").close());

$("btnCopiarEnlace").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(ENLACE_PAYPAL);
    avisar("Enlace copiado ✔");
  } catch (error) {
    avisar(ENLACE_PAYPAL);
  }
});

// Respaldo y restauración
$("btnRespaldar").addEventListener("click", () => {
  descargarArchivo(
    JSON.stringify(estado, null, 2),
    `respaldo-micaja-${diaLocal(new Date())}.json`,
    "application/json"
  );
  avisar("Respaldo descargado ✔");
});

$("btnRestaurar").addEventListener("click", () => $("archivoRespaldo").click());

$("archivoRespaldo").addEventListener("change", async (e) => {
  const archivo = e.target.files[0];
  if (!archivo) return;
  try {
    const datos = JSON.parse(await archivo.text());
    if (!Array.isArray(datos.productos) || !Array.isArray(datos.ventas)) throw new Error("formato");

    const mensaje = `Se reemplazarán los datos actuales por los del respaldo ` +
      `(${datos.ventas.length} cuentas y ${datos.productos.length} productos). ¿Continuar?`;
    const acepta = await preguntar({
      icono: "💾", titulo: "Restaurar respaldo", mensaje,
      aceptar: "Restaurar", peligro: true
    });
    if (!acepta) return;

    const base = estadoInicial();
    estado = { ...base, ...datos, config: { ...base.config, ...(datos.config || {}), configurado: true } };
    asegurarListas();
    guardarDatos();
    dibujarTodo();
    llenarFormularioConfig();
    iniciarNegocio();
    avisar("Respaldo restaurado ✔");
  } catch (error) {
    await preguntar({
      icono: "⚠️", titulo: "Archivo no válido",
      mensaje: "El archivo no es un respaldo válido de Mi Caja.",
      aceptar: "Entendido", cancelar: null, peligro: true
    });
  } finally {
    e.target.value = "";
  }
});

// Borrar todo
$("btnBorrarTodo").addEventListener("click", async () => {
  const primera = await preguntar({
    icono: "⚠️", titulo: "Borrar todos los datos",
    mensaje: "Se borrarán TODOS los datos: productos, ventas y datos del negocio. ¿Seguro?",
    aceptar: "Sí, continuar", peligro: true
  });
  if (!primera) return;
  const segunda = await preguntar({
    icono: "🛑", titulo: "Última confirmación",
    mensaje: "Esta acción no se puede deshacer. ¿Borrar todo definitivamente?",
    aceptar: "Borrar todo", peligro: true
  });
  if (!segunda) return;
  estado = estadoInicial();
  guardarDatos();
  iniciarNegocio();
  dibujarTodo();
  llenarFormularioConfig();
  $("bienNombre").value = "";
  $("dlgBienvenida").showModal();
});

// ============================================================
//  Inicio
// ============================================================
// Se llama desde la última línea de negocio.js, cuando ya se cargaron todos los archivos
function iniciarApp() {
  cargarDatos();
  iniciarNegocio(); // negocio.js
  llenarGiros($("cfgGiro"));
  llenarGiros($("bienGiro"));
  dibujarDonar();
  $("fechaHoy").textContent = new Date().toLocaleDateString("es-MX", {
    weekday: "long", day: "numeric", month: "long"
  });
  dibujarTodo();
  llenarFormularioConfig();

  if (!estado.config.configurado) $("dlgBienvenida").showModal();

  // Pide al teléfono que no borre los datos de la app si le falta espacio
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
}