// ============================================================
//  Mi Caja · Informes y gráficas (pestaña Más → Informes)
//    - Ventas por día (barras)
//    - Gastos por tipo (dona)
//    - Productos más vendidos y de menor movimiento
//  datosInforme() también lo usa el reporte mensual en PDF.
//  Se carga después de app.js y antes de negocio.js.
// ============================================================

// Un color fijo por tipo de gasto (el color sigue al tipo, no a su posición)
const COLORES_GASTO = {
  mercancia: "#257de0",
  renta: "#f47230",
  servicios: "#00b894",
  sueldos: "#f2a600",
  transporte: "#ee7fac",
  otros: "#008a17"
};

const relleno2 = (n) => String(n).padStart(2, "0");

// ---------- Datos del mes ----------
function datosInforme(anio, mes) {
  const prefijo = `${anio}-${relleno2(mes)}-`;
  const ventas = estado.ventas.filter((v) => v.dia.startsWith(prefijo));

  // Un renglón por cada día del mes (también los que no tuvieron ventas)
  const diasEnMes = new Date(anio, mes, 0).getDate();
  const dias = [];
  for (let d = 1; d <= diasEnMes; d++) dias.push({ dia: d, cuentas: 0, total: 0 });
  ventas.forEach((v) => {
    const renglon = dias[Number(v.dia.slice(8, 10)) - 1];
    renglon.cuentas++;
    renglon.total = redondear(renglon.total + v.total);
  });

  const total = redondear(ventas.reduce((s, v) => s + v.total, 0));
  const conVentas = dias.filter((d) => d.total > 0);
  const promedioDia = conVentas.length ? redondear(total / conVentas.length) : 0;
  const mejor = conVentas.reduce((m, d) => (!m || d.total > m.total ? d : m), null);

  // Productos vendidos en el mes (se juntan los que tienen el mismo nombre)
  const mapa = {};
  ventas.forEach((v) => v.items.forEach((it) => {
    const clave = it.nombre.toLowerCase() + "|" + it.tipo;
    if (!mapa[clave]) mapa[clave] = { nombre: it.nombre, tipo: it.tipo, cantidad: 0, importe: 0 };
    mapa[clave].cantidad += it.cantidad;
    mapa[clave].importe = redondear(mapa[clave].importe + it.precio * it.cantidad);
  }));
  const productos = Object.values(mapa).sort((a, b) => b.importe - a.importe);
  const top = productos.slice(0, 10);

  // Menor movimiento: productos del inventario que NO están entre los más vendidos
  const vendidos = new Map(productos.map((p) => [p.nombre.toLowerCase(), p]));
  const enTop = new Set(top.map((p) => p.nombre.toLowerCase()));
  const bajos = estado.productos
    .filter((p) => !enTop.has(p.nombre.toLowerCase()))
    .map((p) => {
      const venta = vendidos.get(p.nombre.toLowerCase());
      return { nombre: p.nombre, tipo: p.tipo, cantidad: venta ? venta.cantidad : 0, importe: venta ? venta.importe : 0 };
    })
    .sort((a, b) => a.importe - b.importe || a.nombre.localeCompare(b.nombre, "es"))
    .slice(0, 5);

  return { anio, mes, dias, total, cuentas: ventas.length, promedioDia, mejor, productos, top, bajos };
}

// ---------- Ayudas para las gráficas ----------
// Escala "bonita" para el eje: 0, 500, 1,000...
function escalaBonita(maximo) {
  if (!(maximo > 0)) return { tope: 100, paso: 25 };
  const bruto = maximo / 4;
  const potencia = Math.pow(10, Math.floor(Math.log10(bruto)));
  const paso = [1, 2, 2.5, 5, 10].map((f) => f * potencia).find((p) => p >= bruto);
  return { tope: paso * Math.ceil(maximo / paso), paso };
}

function etiquetaEje(valor) {
  if (valor >= 10000) return (valor / 1000).toLocaleString("es-MX", { maximumFractionDigits: 1 }) + "K";
  return valor.toLocaleString("es-MX");
}

// Barra con la punta redondeada y la base recta (4 px)
function rutaBarra(x, y, ancho, alto, radio) {
  const r = Math.min(radio, ancho / 2, alto);
  return `M${x},${y + alto}V${y + r}Q${x},${y} ${x + r},${y}H${x + ancho - r}Q${x + ancho},${y} ${x + ancho},${y + r}V${y + alto}Z`;
}

function nombreDia(anio, mes, dia) {
  const texto = new Date(anio, mes - 1, dia).toLocaleDateString("es-MX", { weekday: "long", day: "numeric" });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function textoCantidadInforme(cantidad, tipo) {
  const c = Math.round(cantidad * 1000) / 1000;
  return tipo === "peso" ? `${c} kg` : `${c} ${c === 1 ? "pieza" : "piezas"}`;
}

// ---------- Gráfica 1: ventas por día ----------
function svgBarrasDias(inf) {
  const W = 340, H = 186, izq = 42, der = 8, arriba = 12, abajo = 160;
  const n = inf.dias.length;
  const esc = escalaBonita(Math.max(...inf.dias.map((d) => d.total)));
  const anchoPlano = W - izq - der, altoPlano = abajo - arriba;
  const ranura = anchoPlano / n;
  const anchoBarra = Math.min(18, ranura - 3);   // 2-3 px de aire entre barras

  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ventas por día de ${nombreMes(inf.mes).toLowerCase()} de ${inf.anio}">`;

  // Cuadrícula fina y etiquetas del eje
  for (let v = 0; v <= esc.tope + 0.001; v += esc.paso) {
    const y = abajo - (v / esc.tope) * altoPlano;
    s += `<line class="g-linea" x1="${izq}" x2="${W - der}" y1="${y}" y2="${y}"/>` +
         `<text class="g-eje" x="${izq - 6}" y="${y + 3}" text-anchor="end">${etiquetaEje(v)}</text>`;
  }

  // Barras (el mejor día en color pleno, los demás más suaves)
  inf.dias.forEach((d, i) => {
    if (d.total <= 0) return;
    const alto = Math.max(2, (d.total / esc.tope) * altoPlano);
    const x = izq + i * ranura + (ranura - anchoBarra) / 2;
    const mejor = inf.mejor && d.dia === inf.mejor.dia ? " mejor" : "";
    s += `<path class="g-barra${mejor}" data-i="${i}" d="${rutaBarra(x, abajo - alto, anchoBarra, alto, 4)}"/>`;
  });

  // Línea del promedio por día con ventas
  if (inf.promedioDia > 0) {
    const yProm = abajo - (inf.promedioDia / esc.tope) * altoPlano;
    s += `<line class="g-prom" x1="${izq}" x2="${W - der}" y1="${yProm}" y2="${yProm}"/>` +
         `<text class="g-prom-txt" x="${W - der}" y="${yProm - 4}" text-anchor="end">promedio</text>`;
  }

  // Días en el eje horizontal: 1, 5, 10, 15, 20, 25 y el último
  const marcas = [1, 5, 10, 15, 20, 25, n].filter((d, i, a) => d <= n && a.indexOf(d) === i && !(d === 25 && n - 25 < 3 && n !== 25));
  marcas.forEach((d) => {
    s += `<text class="g-eje" x="${izq + (d - 0.5) * ranura}" y="${abajo + 14}" text-anchor="middle">${d}</text>`;
  });

  // Zonas de toque (más anchas que la barra)
  inf.dias.forEach((d, i) => {
    s += `<rect class="g-toque" data-i="${i}" x="${izq + i * ranura}" y="${arriba}" width="${ranura}" height="${altoPlano}"/>`;
  });
  return s + "</svg>";
}

function textoLecturaDia(inf, i) {
  const d = inf.dias[i];
  if (d.total <= 0) return `<span class="lectura-dia">${nombreDia(inf.anio, inf.mes, d.dia)}</span> · sin ventas`;
  return `<span class="lectura-dia">${nombreDia(inf.anio, inf.mes, d.dia)}</span> · <strong>${dinero(d.total)}</strong> · ${d.cuentas} ${d.cuentas === 1 ? "cuenta" : "cuentas"}`;
}

// ---------- Gráfica 2: gastos por tipo (dona) ----------
function datosDona(anio, mes) {
  const f = resumenFinanzas(anio, mes);
  // Se dibujan en el mismo orden fijo de los tipos, no por tamaño
  const items = CATEGORIAS_GASTO
    .map((c) => ({ id: c.id, nombre: c.nombre, icono: c.icono, color: COLORES_GASTO[c.id],
                   monto: (f.porCategoria.find((x) => x.id === c.id) || { monto: 0 }).monto }))
    .filter((c) => c.monto > 0);
  return { items, total: f.totalGastos };
}

function svgDona(dona) {
  const C = 80, R = 74, r = 48;
  let s = `<svg viewBox="0 0 160 160" role="img" aria-label="Gastos por tipo">`;
  if (dona.items.length === 1) {
    const it = dona.items[0];
    s += `<path class="g-trozo" data-i="0" fill="${it.color}" fill-rule="evenodd" d="M${C - R},${C}a${R},${R} 0 1 0 ${2 * R},0a${R},${R} 0 1 0 ${-2 * R},0ZM${C - r},${C}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z"/>`;
  } else {
    let a0 = -Math.PI / 2;
    dona.items.forEach((it, i) => {
      const a1 = a0 + (it.monto / dona.total) * Math.PI * 2;
      const grande = a1 - a0 > Math.PI ? 1 : 0;
      const p = (rad, a) => `${(C + rad * Math.cos(a)).toFixed(2)},${(C + rad * Math.sin(a)).toFixed(2)}`;
      s += `<path class="g-trozo" data-i="${i}" fill="${it.color}" d="M${p(R, a0)}A${R},${R} 0 ${grande} 1 ${p(R, a1)}L${p(r, a1)}A${r},${r} 0 ${grande} 0 ${p(r, a0)}Z"/>`;
      a0 = a1;
    });
  }
  s += `<text id="donaTitulo" class="g-dona-chico" x="${C}" y="${C - 6}" text-anchor="middle">Gastos del mes</text>` +
       `<text id="donaValor" class="g-dona-grande" x="${C}" y="${C + 14}" text-anchor="middle">${dinero(dona.total)}</text></svg>`;
  return s;
}

// ---------- Gráfica 3: productos más vendidos ----------
function htmlRanking(inf) {
  if (inf.top.length === 0) return `<p class="vacio">Aún no hay ventas en este mes.</p>`;
  const maximo = inf.top[0].importe;
  const totalMes = inf.total || 1;
  return inf.top.map((p, i) => `
    <div class="rank-fila">
      <span class="rank-n">${i + 1}</span>
      <div class="rank-cuerpo">
        <div class="rank-linea"><strong>${escapar(p.nombre)}</strong><span>${dinero(p.importe)}</span></div>
        <div class="rank-pista"><div class="rank-barra" style="width:${Math.max(2, Math.round(p.importe / maximo * 100))}%"></div></div>
        <small>${textoCantidadInforme(p.cantidad, p.tipo)} · ${Math.round(p.importe / totalMes * 100)}% de las ventas</small>
      </div>
    </div>`).join("");
}

function htmlBajos(inf) {
  return inf.bajos.map((p) => `
    <div class="fila-lista">
      <span class="icono-fila">🐢</span>
      <div class="info"><strong>${escapar(p.nombre)}</strong>
        <small>${p.cantidad > 0 ? `${textoCantidadInforme(p.cantidad, p.tipo)} · ${dinero(p.importe)}` : "Sin ventas este mes"}</small></div>
    </div>`).join("");
}

// ---------- Tabla alterna (para quien prefiere números) ----------
function htmlTablaDias(inf) {
  const filas = inf.dias.filter((d) => d.total > 0).map((d) =>
    `<tr><td>${nombreDia(inf.anio, inf.mes, d.dia)}</td><td>${d.cuentas}</td><td>${dinero(d.total)}</td></tr>`).join("");
  return filas ? `<table class="tabla-datos"><thead><tr><th>Día</th><th>Cuentas</th><th>Total</th></tr></thead><tbody>${filas}</tbody></table>` : "";
}

// ============================================================
//  Panel
// ============================================================
const periodoInformes = { anio: String(new Date().getFullYear()), mes: String(new Date().getMonth() + 1) };
let informeActual = null;
let donaActual = null;

function dibujarInformes() {
  $("informeMes").innerHTML = MESES.map((m, i) => `<option value="${i + 1}">${nombreMes(i + 1)}</option>`).join("");
  $("informeAnio").innerHTML = aniosConMovimientos().map((n) => `<option value="${n}">${n}</option>`).join("");
  $("informeMes").value = periodoInformes.mes;
  $("informeAnio").value = periodoInformes.anio;

  const anio = Number(periodoInformes.anio), mes = Number(periodoInformes.mes);
  const inf = datosInforme(anio, mes);
  informeActual = inf;

  // Texto de la tarjeta del menú (con el mes actual)
  const hoy = datosInforme(new Date().getFullYear(), new Date().getMonth() + 1);
  $("hubInformes").textContent = hoy.cuentas
    ? `${nombreMes(new Date().getMonth() + 1)}: ${dinero(hoy.total)} en ${hoy.cuentas} ${hoy.cuentas === 1 ? "cuenta" : "cuentas"}`
    : "Gráficas de ventas, gastos y productos";

  // Resumen
  $("informeResumen").innerHTML = `
    <div class="tile tile-grande"><small>Vendido en ${nombreMes(mes).toLowerCase()}</small><strong>${dinero(inf.total)}</strong></div>
    <div class="tile"><small>Cuentas</small><strong>${inf.cuentas}</strong></div>
    <div class="tile"><small>Promedio por día</small><strong>${dinero(inf.promedioDia)}</strong></div>`;

  // Ventas por día
  const hayVentas = inf.cuentas > 0;
  $("graficaDias").innerHTML = hayVentas ? svgBarrasDias(inf) : `<p class="vacio">No hay ventas en este mes.</p>`;
  $("lecturaDias").classList.toggle("oculto", !hayVentas);
  if (hayVentas) {
    $("lecturaDias").innerHTML = inf.mejor
      ? `🏆 Mejor día: ${textoLecturaDia(inf, inf.mejor.dia - 1)}`
      : "";
  }
  $("tablaDias").innerHTML = hayVentas ? `<details class="vista-tabla"><summary>Ver en tabla</summary>${htmlTablaDias(inf)}</details>` : "";

  // Gastos por tipo
  donaActual = datosDona(anio, mes);
  const hayGastos = donaActual.items.length > 0;
  $("tarjetaDona").classList.toggle("oculto", !hayGastos);
  if (hayGastos) {
    $("graficaDona").innerHTML = svgDona(donaActual);
    $("leyendaDona").innerHTML = donaActual.items.map((it, i) => `
      <li data-i="${i}"><span class="muestra-color" style="background:${it.color}"></span>
        <span class="nombre">${it.icono} ${escapar(it.nombre)}</span>
        <span class="pct">${Math.round(it.monto / donaActual.total * 100)}%</span>
        <strong>${dinero(it.monto)}</strong></li>`).join("");
  }

  // Productos
  $("graficaTop").innerHTML = htmlRanking(inf);
  $("tarjetaBajos").classList.toggle("oculto", inf.bajos.length === 0 || inf.cuentas === 0);
  $("listaBajos").innerHTML = htmlBajos(inf);
}

// Al tocar o pasar el dedo sobre un día, se muestra su detalle
function elegirDia(i) {
  if (!informeActual) return;
  document.querySelectorAll("#graficaDias .g-barra").forEach((b) => b.classList.toggle("sel", Number(b.dataset.i) === i));
  $("lecturaDias").innerHTML = textoLecturaDia(informeActual, i);
}
["pointerover", "click"].forEach((tipo) => $("graficaDias").addEventListener(tipo, (e) => {
  const zona = e.target.closest("[data-i]");
  if (zona) elegirDia(Number(zona.dataset.i));
}));

// Al tocar un trozo de la dona (o su renglón), el centro muestra ese tipo de gasto
function elegirTrozo(i) {
  if (!donaActual || !donaActual.items[i]) return;
  const it = donaActual.items[i];
  document.querySelectorAll("#graficaDona .g-trozo").forEach((t) => t.classList.toggle("tenue", Number(t.dataset.i) !== i));
  document.querySelectorAll("#leyendaDona li").forEach((l) => l.classList.toggle("elegido", Number(l.dataset.i) === i));
  $("donaTitulo").textContent = it.nombre.length > 16 ? it.nombre.slice(0, 15) + "…" : it.nombre;
  $("donaValor").textContent = dinero(it.monto);
}
function quitarTrozo() {
  document.querySelectorAll("#graficaDona .g-trozo").forEach((t) => t.classList.remove("tenue"));
  document.querySelectorAll("#leyendaDona li").forEach((l) => l.classList.remove("elegido"));
  if (donaActual && $("donaTitulo")) {
    $("donaTitulo").textContent = "Gastos del mes";
    $("donaValor").textContent = dinero(donaActual.total);
  }
}
["#graficaDona", "#leyendaDona"].forEach((selector) => {
  const caja = document.querySelector(selector);
  caja.addEventListener("pointerover", (e) => {
    const parte = e.target.closest("[data-i]");
    if (parte) elegirTrozo(Number(parte.dataset.i));
  });
  caja.addEventListener("click", (e) => {
    const parte = e.target.closest("[data-i]");
    if (parte) elegirTrozo(Number(parte.dataset.i));
  });
  caja.addEventListener("pointerleave", quitarTrozo);
});

["informeMes", "informeAnio"].forEach((id) => $(id).addEventListener("change", () => {
  periodoInformes.mes = $("informeMes").value;
  periodoInformes.anio = $("informeAnio").value;
  dibujarInformes();
}));

$("btnPdfInforme").addEventListener("click", () =>
  generarPDFdelMes(Number(periodoInformes.anio), Number(periodoInformes.mes)));