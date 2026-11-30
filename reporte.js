// ============================================================
//  Reporte de ventas de un día en PDF
//  Usa crearDocumentoPDF() de pdf.js
//
//  datos = {
//    config:     datos del negocio (nombreNegocio, giro, telefono...)
//    fechaTexto: "jueves, 26 de noviembre de 2026"
//    ventas:     cuentas del día, en orden de Cliente 1, 2, 3...
//    generadoEn: texto con la fecha y hora en que se creó el PDF
//    colores:    colores del tema elegido (principal, claro, fondo)
//    fiado:      { nuevos: [{ nombre, nota, monto }], cobros: [{ nombre, nota, monto }] }
//                fiados apuntados ese día y dinero cobrado de fiados ese día
//  }
// ============================================================

function crearReporteDia(datos) {
  const { config, fechaTexto, ventas, generadoEn } = datos;
  const doc = crearDocumentoPDF();

  const ANCHO_PAGINA = 595;
  const MARGEN = 40;
  const DERECHA = ANCHO_PAGINA - MARGEN;
  const LIMITE_Y = 780; // a partir de aquí empieza el pie de página
  const colores = datos.colores || { principal: "#2e7d32", claro: "#e8f5e9", fondo: "#f2f4f3" };
  const PRINCIPAL = colores.principal; // color principal del tema elegido
  const GRIS = "#666666";
  const FONDO = colores.fondo;
  const FONDO_TABLA = colores.claro;

  const redondear = (n) => Math.round(n * 100) / 100;
  const pesos = (n) =>
    "$" + redondear(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cantidadTexto = (cantidad, tipo) => {
    const c = Math.round(cantidad * 1000) / 1000;
    return tipo === "peso" ? c + " kg" : String(c);
  };

  // ---------- Cálculos ----------
  const total = redondear(ventas.reduce((suma, v) => suma + v.total, 0));
  const promedio = ventas.length ? total / ventas.length : 0;

  // Productos vendidos: se juntan los que tienen el mismo nombre
  const resumen = {};
  ventas.forEach((v) => {
    v.items.forEach((it) => {
      const clave = it.nombre.toLowerCase() + "|" + it.tipo;
      if (!resumen[clave]) resumen[clave] = { nombre: it.nombre, tipo: it.tipo, cantidad: 0, importe: 0 };
      resumen[clave].cantidad += it.cantidad;
      resumen[clave].importe += it.precio * it.cantidad;
    });
  });
  const productos = Object.values(resumen).sort((a, b) => b.importe - a.importe);

  // ---------- Página 1: encabezado del negocio ----------
  doc.nuevaPagina();
  doc.rectangulo(0, 0, ANCHO_PAGINA, 98, PRINCIPAL);
  doc.texto(MARGEN, 46, doc.recortar(config.nombreNegocio || "Mi negocio", 22, true, DERECHA - MARGEN),
    { tam: 22, negrita: true, color: "#ffffff" });

  const subtitulo = [config.giro, config.responsable && "Atiende: " + config.responsable]
    .filter(Boolean).join("   |   ");
  if (subtitulo) {
    doc.texto(MARGEN, 66, doc.recortar(subtitulo, 10, false, DERECHA - MARGEN), { tam: 10, color: FONDO_TABLA });
  }
  const contacto = [config.telefono && "Tel. " + config.telefono, config.direccion]
    .filter(Boolean).join("   |   ");
  if (contacto) {
    doc.texto(MARGEN, 82, doc.recortar(contacto, 9, false, DERECHA - MARGEN), { tam: 9, color: FONDO_TABLA });
  }

  // ---------- Título y resumen ----------
  let y = 130;
  doc.texto(MARGEN, y, "Reporte de ventas", { tam: 16, negrita: true });
  const fechaBonita = fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1);
  doc.texto(MARGEN, y + 17, fechaBonita, { tam: 11, color: GRIS });

  y = 172;
  const cajas = [
    ["Cuentas", String(ventas.length)],
    ["Total vendido", pesos(total)],
    ["Promedio por cuenta", pesos(promedio)]
  ];
  const anchoCaja = (DERECHA - MARGEN - 20) / 3;
  cajas.forEach((caja, i) => {
    const x = MARGEN + i * (anchoCaja + 10);
    doc.rectangulo(x, y, anchoCaja, 54, FONDO);
    doc.texto(x + 12, y + 18, caja[0], { tam: 9, color: GRIS });
    doc.texto(x + 12, y + 40, caja[1], { tam: 17, negrita: true, color: PRINCIPAL });
  });
  y += 54 + 28;

  // ---------- Tablas ----------
  function iniciarTabla(titulo, columnas) {
    doc.texto(MARGEN, y, titulo, { tam: 13, negrita: true });
    y += 10;
    doc.rectangulo(MARGEN, y, DERECHA - MARGEN, 20, FONDO_TABLA);
    columnas.forEach((c) => {
      doc.texto(c.x, y + 14, c.titulo, { tam: 9, negrita: true, color: PRINCIPAL, alinear: c.alinear });
    });
    y += 20;
  }

  function fila(tabla, valores, negrita) {
    if (y + 20 > LIMITE_Y) {
      doc.nuevaPagina();
      y = 50;
      iniciarTabla(tabla.titulo + " (continuación)", tabla.columnas);
    }
    tabla.columnas.forEach((c, i) => {
      const contenido = c.ancho ? doc.recortar(valores[i], 10, negrita, c.ancho) : valores[i];
      doc.texto(c.x, y + 13, contenido, { tam: 10, negrita: !!negrita, alinear: c.alinear });
    });
    doc.linea(MARGEN, y + 18, DERECHA, y + 18, "#e0e0e0", 0.5);
    y += 18;
  }

  // Tabla 1: detalle por cliente (cada cuenta con TODOS sus productos)
  const columnasDetalle = [
    { x: MARGEN + 16, titulo: "Producto" },
    { x: 370, titulo: "Cantidad", alinear: "der" },
    { x: 460, titulo: "Precio", alinear: "der" },
    { x: DERECHA - 8, titulo: "Importe", alinear: "der" }
  ];
  const TITULO_DETALLE = "Detalle por cliente";
  const ALTO_RENGLON = 16;
  const ALTO_BANDA = 22;

  // Franja gris con el cliente, la hora y el total de la cuenta
  function dibujarBandaCliente(v, continuacion) {
    const hora = new Date(v.fecha).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
    doc.rectangulo(MARGEN, y, DERECHA - MARGEN, ALTO_BANDA, FONDO);
    doc.texto(MARGEN + 8, y + 15, "Cliente " + v.numero + (continuacion ? " (continuación)" : ""),
      { tam: 11, negrita: true });
    if (!continuacion) doc.texto(MARGEN + 92, y + 15, hora, { tam: 9, color: GRIS });
    doc.texto(DERECHA - 8, y + 15, pesos(v.total), { tam: 11, negrita: true, color: PRINCIPAL, alinear: "der" });
    y += ALTO_BANDA;
  }

  function renglonProducto(v, it) {
    // Si ya no cabe, sigue en una hoja nueva repitiendo el cliente
    if (y + ALTO_RENGLON > LIMITE_Y) {
      doc.nuevaPagina();
      y = 50;
      iniciarTabla(TITULO_DETALLE + " (continuación)", columnasDetalle);
      dibujarBandaCliente(v, true);
    }
    const cantidad = cantidadTexto(it.cantidad, it.tipo);
    const precio = pesos(it.precio) + (it.tipo === "peso" ? "/kg" : "");
    doc.texto(MARGEN + 16, y + 12, doc.recortar(it.nombre, 10, false, 250), { tam: 10 });
    doc.texto(370, y + 12, cantidad, { tam: 10, alinear: "der" });
    doc.texto(460, y + 12, precio, { tam: 10, color: GRIS, alinear: "der" });
    doc.texto(DERECHA - 8, y + 12, pesos(it.precio * it.cantidad), { tam: 10, alinear: "der" });
    doc.linea(MARGEN + 8, y + ALTO_RENGLON, DERECHA - 8, y + ALTO_RENGLON, "#eeeeee", 0.5);
    y += ALTO_RENGLON;
  }

  iniciarTabla(TITULO_DETALLE, columnasDetalle);
  y += 6;
  if (ventas.length === 0) {
    doc.texto(MARGEN + 8, y + 16, "No hubo ventas este día.", { tam: 10, color: GRIS });
    y += 30;
  }
  ventas.forEach((v) => {
    // La franja del cliente nunca queda sola al final de una hoja
    const necesario = ALTO_BANDA + Math.min(v.items.length, 3) * ALTO_RENGLON;
    if (y + necesario > LIMITE_Y) {
      doc.nuevaPagina();
      y = 50;
      iniciarTabla(TITULO_DETALLE + " (continuación)", columnasDetalle);
      y += 6;
    }
    dibujarBandaCliente(v, false);
    v.items.forEach((it) => renglonProducto(v, it));

    // Si se registró con cuánto pagó, se muestra el cambio
    if (v.recibido !== undefined) {
      if (y + 14 > LIMITE_Y) { doc.nuevaPagina(); y = 50; }
      doc.texto(DERECHA - 8, y + 11, "Recibido " + pesos(v.recibido) + "  ·  Cambio " + pesos(v.cambio),
        { tam: 8, color: GRIS, alinear: "der" });
      y += 14;
    }
    y += 8; // espacio entre clientes
  });

  // Total del día
  if (y + 30 > LIMITE_Y) { doc.nuevaPagina(); y = 50; }
  doc.rectangulo(MARGEN, y, DERECHA - MARGEN, 26, PRINCIPAL);
  doc.texto(MARGEN + 8, y + 17, "Total del día (" + ventas.length + (ventas.length === 1 ? " cuenta)" : " cuentas)"),
    { tam: 11, negrita: true, color: "#ffffff" });
  doc.texto(DERECHA - 8, y + 17, pesos(total), { tam: 12, negrita: true, color: "#ffffff", alinear: "der" });
  y += 26;

  // Tabla 2: productos vendidos (solo si hubo ventas)
  if (productos.length > 0) dibujarTablaProductos();

  function dibujarTablaProductos() {
    y += 26;
    if (y + 90 > LIMITE_Y) {
      doc.nuevaPagina();
      y = 50;
    }
    const tablaProductos = {
      titulo: "Productos y servicios vendidos",
      columnas: [
        { x: MARGEN + 8, titulo: "Producto", ancho: 290 },
        { x: 410, titulo: "Cantidad", alinear: "der" },
        { x: DERECHA - 8, titulo: "Importe", alinear: "der" }
      ]
    };
    iniciarTabla(tablaProductos.titulo, tablaProductos.columnas);
    productos.forEach((p) => {
      fila(tablaProductos, [p.nombre, cantidadTexto(p.cantidad, p.tipo), pesos(p.importe)]);
    });
    fila(tablaProductos, ["Total", "", pesos(total)], true);
  }

  // ---------- Fiado del día (aparte del total vendido) ----------
  const fiado = datos.fiado || { nuevos: [], cobros: [] };

  function tablaDeFiado(titulo, filas, textoTotal) {
    y += 26;
    if (y + 70 > LIMITE_Y) {
      doc.nuevaPagina();
      y = 50;
    }
    const tabla = {
      titulo: titulo,
      columnas: [
        { x: MARGEN + 8, titulo: "Persona", ancho: 160 },
        { x: 220, titulo: "Nota", ancho: 230 },
        { x: DERECHA - 8, titulo: "Importe", alinear: "der" }
      ]
    };
    iniciarTabla(tabla.titulo, tabla.columnas);
    filas.forEach((f) => fila(tabla, [f.nombre, f.nota || "-", pesos(f.monto)]));
    fila(tabla, [textoTotal, "", pesos(filas.reduce((suma, f) => suma + f.monto, 0))], true);
  }

  if (fiado.nuevos.length > 0) {
    tablaDeFiado("Fiados apuntados hoy (aparte del total vendido)", fiado.nuevos, "Total fiado");
  }
  if (fiado.cobros.length > 0) {
    tablaDeFiado("Cobros de fiados del día (aparte del total vendido)", fiado.cobros, "Total cobrado");
  }

  // ---------- Pie de página en todas las hojas ----------
  const totalHojas = doc.totalPaginas();
  for (let i = 0; i < totalHojas; i++) {
    doc.irAPagina(i);
    doc.linea(MARGEN, 800, DERECHA, 800, "#cccccc", 0.5);
    if (config.mensajePie) {
      doc.texto(MARGEN, 814, doc.recortar(config.mensajePie, 9, false, 360), { tam: 9, color: GRIS });
    }
    doc.texto(MARGEN, 828, "Generado el " + generadoEn, { tam: 8, color: "#999999" });
    doc.texto(DERECHA, 828, "Página " + (i + 1) + " de " + totalHojas, { tam: 8, color: "#999999", alinear: "der" });
  }

  return doc.generar(
    "Reporte de ventas - " + (config.nombreNegocio || "Mi Caja") + " - " + fechaTexto
  );
}

// ============================================================
//  Reporte mensual en PDF
//
//  datos = {
//    config, colores, generadoEn   (igual que el reporte del día)
//    mesTexto: "noviembre de 2026"
//    ventas:   todas las cuentas del mes
//    dias:     [{ texto: "Sábado 28", cuentas, total }]  (solo días con ventas)
//    fiado:    { personas: [{ nombre, apuntado, cobrado }], apuntado, cobrado, pendiente }
//    finanzas: { ventas, cobros, ingresos, totalGastos, ganancia, porCategoria: [{ nombre, monto }] }
//  }
// ============================================================
function crearReporteMes(datos) {
  const { config, mesTexto, ventas, dias, generadoEn } = datos;
  const doc = crearDocumentoPDF();

  const ANCHO_PAGINA = 595;
  const MARGEN = 40;
  const DERECHA = ANCHO_PAGINA - MARGEN;
  const LIMITE_Y = 780;
  const colores = datos.colores || { principal: "#2e7d32", claro: "#e8f5e9", fondo: "#f2f4f3" };
  const PRINCIPAL = colores.principal;
  const GRIS = "#666666";
  const FONDO = colores.fondo;
  const FONDO_TABLA = colores.claro;

  const redondear = (n) => Math.round(n * 100) / 100;
  const pesos = (n) =>
    "$" + redondear(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cantidadTexto = (cantidad, tipo) => {
    const c = Math.round(cantidad * 1000) / 1000;
    return tipo === "peso" ? c + " kg" : String(c);
  };

  // ---------- Cálculos ----------
  const total = redondear(ventas.reduce((s, v) => s + v.total, 0));
  const promedio = ventas.length ? total / ventas.length : 0;
  const mejorDia = dias.reduce((mejor, d) => (!mejor || d.total > mejor.total ? d : mejor), null);

  const resumen = {};
  ventas.forEach((v) => v.items.forEach((it) => {
    const clave = it.nombre.toLowerCase() + "|" + it.tipo;
    if (!resumen[clave]) resumen[clave] = { nombre: it.nombre, tipo: it.tipo, cantidad: 0, importe: 0 };
    resumen[clave].cantidad += it.cantidad;
    resumen[clave].importe += it.precio * it.cantidad;
  }));
  const productos = Object.values(resumen).sort((a, b) => b.importe - a.importe);

  // ---------- Encabezado del negocio ----------
  doc.nuevaPagina();
  doc.rectangulo(0, 0, ANCHO_PAGINA, 98, PRINCIPAL);
  doc.texto(MARGEN, 46, doc.recortar(config.nombreNegocio || "Mi negocio", 22, true, DERECHA - MARGEN),
    { tam: 22, negrita: true, color: "#ffffff" });
  const subtitulo = [config.giro, config.responsable && "Atiende: " + config.responsable]
    .filter(Boolean).join("   |   ");
  if (subtitulo) doc.texto(MARGEN, 66, doc.recortar(subtitulo, 10, false, DERECHA - MARGEN), { tam: 10, color: FONDO_TABLA });
  const contacto = [config.telefono && "Tel. " + config.telefono, config.direccion].filter(Boolean).join("   |   ");
  if (contacto) doc.texto(MARGEN, 82, doc.recortar(contacto, 9, false, DERECHA - MARGEN), { tam: 9, color: FONDO_TABLA });

  // ---------- Título y resumen ----------
  let y = 130;
  doc.texto(MARGEN, y, "Reporte mensual de ventas", { tam: 16, negrita: true });
  doc.texto(MARGEN, y + 17, mesTexto.charAt(0).toUpperCase() + mesTexto.slice(1), { tam: 11, color: GRIS });

  y = 172;
  const cajas = [
    ["Cuentas", String(ventas.length)],
    ["Total vendido", pesos(total)],
    ["Promedio por cuenta", pesos(promedio)]
  ];
  const anchoCaja = (DERECHA - MARGEN - 20) / 3;
  cajas.forEach((caja, i) => {
    const x = MARGEN + i * (anchoCaja + 10);
    doc.rectangulo(x, y, anchoCaja, 54, FONDO);
    doc.texto(x + 12, y + 18, caja[0], { tam: 9, color: GRIS });
    doc.texto(x + 12, y + 40, caja[1], { tam: 17, negrita: true, color: PRINCIPAL });
  });
  y += 54 + 14;
  if (mejorDia) {
    doc.texto(MARGEN, y + 10, "Mejor día: " + mejorDia.texto + " (" + pesos(mejorDia.total) + ")  ·  Días con ventas: " + dias.length,
      { tam: 10, color: GRIS });
  }
  y += 30;

  // ---------- Tablas ----------
  function iniciarTabla(titulo, columnas) {
    doc.texto(MARGEN, y, titulo, { tam: 13, negrita: true });
    y += 10;
    doc.rectangulo(MARGEN, y, DERECHA - MARGEN, 20, FONDO_TABLA);
    columnas.forEach((c) => doc.texto(c.x, y + 14, c.titulo, { tam: 9, negrita: true, color: PRINCIPAL, alinear: c.alinear }));
    y += 20;
  }
  function fila(tabla, valores, negrita) {
    if (y + 20 > LIMITE_Y) {
      doc.nuevaPagina();
      y = 50;
      iniciarTabla(tabla.titulo + " (continuación)", tabla.columnas);
    }
    tabla.columnas.forEach((c, i) => {
      const contenido = c.ancho ? doc.recortar(valores[i], 10, negrita, c.ancho) : valores[i];
      doc.texto(c.x, y + 13, contenido, { tam: 10, negrita: !!negrita, alinear: c.alinear });
    });
    doc.linea(MARGEN, y + 18, DERECHA, y + 18, "#e0e0e0", 0.5);
    y += 18;
  }
  function empezarTabla(tabla) {
    if (y + 70 > LIMITE_Y) { doc.nuevaPagina(); y = 50; }
    iniciarTabla(tabla.titulo, tabla.columnas);
  }

  // ---------- Ayudas para las gráficas ----------
  const inf = datos.informe;
  // Mezcla un color con blanco: t=0 blanco, t=1 el color original
  function aclarar(hex, t) {
    const n = parseInt(hex.slice(1), 16);
    const mezcla = (c) => Math.round(255 + (c - 255) * t).toString(16).padStart(2, "0");
    return "#" + mezcla(n >> 16) + mezcla((n >> 8) & 255) + mezcla(n & 255);
  }
  // Pasa a una hoja nueva si lo que sigue ya no cabe
  function espacio(alto) {
    if (y + alto > LIMITE_Y) { doc.nuevaPagina(); y = 50; }
  }
  function tituloGrafica(titulo, subtitulo) {
    doc.texto(MARGEN, y, titulo, { tam: 13, negrita: true });
    doc.texto(MARGEN, y + 14, subtitulo, { tam: 9, color: GRIS });
    y += 26;
  }
  const abreviar = (v) => (v >= 10000 ? (Math.round(v / 100) / 10) + "K" : v.toLocaleString("en-US"));

  // ---------- Gráfica: ventas por día (barras) ----------
  function dibujarGraficaDias() {
    if (!inf || !inf.mejor) return;
    espacio(240);
    y += 8;
    tituloGrafica("Ventas por día", "Cada barra es un día del mes. La más oscura es el mejor día.");
    const ALTO = 130, x0 = MARGEN + 38, ancho = DERECHA - x0;
    const arriba = y + 12, base = arriba + ALTO;
    const maximo = Math.max(...inf.dias.map((d) => d.total));
    const esc = escalaBonita(maximo);

    // Líneas guía finas y valores del eje
    for (let v = 0; v <= esc.tope + 0.001; v += esc.paso) {
      const yy = base - (v / esc.tope) * ALTO;
      doc.linea(x0, yy, DERECHA, yy, v === 0 ? "#b5b5b5" : "#e4e4e4", v === 0 ? 0.8 : 0.5);
      doc.texto(x0 - 6, yy + 3, "$" + abreviar(v), { tam: 7.5, color: GRIS, alinear: "der" });
    }
    // Barras
    const hueco = ancho / inf.dias.length;
    const anchoBarra = Math.min(hueco * 0.62, 12);
    inf.dias.forEach((d, i) => {
      const alto = (d.total / esc.tope) * ALTO;
      if (alto < 0.8) return;
      const x = x0 + hueco * i + (hueco - anchoBarra) / 2;
      const esMejor = d.dia === inf.mejor.dia;
      doc.rectanguloRedondo(x, base - alto, anchoBarra, alto, Math.min(3, anchoBarra / 2),
        esMejor ? PRINCIPAL : aclarar(PRINCIPAL, 0.42), { si: true, sd: true });
    });
    // Línea punteada del promedio
    const yProm = base - (inf.promedioDia / esc.tope) * ALTO;
    doc.linea(x0, yProm, DERECHA, yProm, "#555555", 0.75, true);
    // Leyenda del promedio arriba a la derecha (no tapa las barras)
    doc.linea(DERECHA - 118, arriba - 14, DERECHA - 104, arriba - 14, "#555555", 0.75, true);
    doc.texto(DERECHA, arriba - 11, "promedio " + pesos(inf.promedioDia), { tam: 7.5, color: "#555555", alinear: "der" });
    // Valor del mejor día
    const iMejor = inf.mejor.dia - 1;
    const xMejor = x0 + hueco * iMejor + hueco / 2;
    const altoMejor = (inf.mejor.total / esc.tope) * ALTO;
    doc.texto(Math.min(xMejor, DERECHA - 22), base - altoMejor - 4, pesos(inf.mejor.total),
      { tam: 7.5, negrita: true, alinear: "centro" });
    // Números de día debajo
    const marcas = [1, 5, 10, 15, 20, 25, inf.dias.length];
    marcas.forEach((n, k) => {
      if (k === marcas.length - 1 && inf.dias.length - 25 < 3) return;
      doc.texto(x0 + hueco * (n - 1) + hueco / 2, base + 12, String(n), { tam: 7.5, color: GRIS, alinear: "centro" });
    });
    y = base + 44;
  }

  // ---------- Gráfica: gastos por tipo (dona con leyenda) ----------
  function dibujarDona(fin) {
    const trozos = fin.porCategoria.filter((c) => c.monto > 0);
    if (trozos.length === 0) return;
    espacio(60 + Math.max(150, trozos.length * 22 + 40));
    tituloGrafica("Gastos por tipo", "Cómo se repartió lo que gastaste este mes.");
    const R = 66, r = 42, cx = MARGEN + 80, cy = y + 76;
    let angulo = -Math.PI / 2;
    trozos.forEach((c) => {
      const parte = (c.monto / fin.totalGastos) * Math.PI * 2;
      // Un pequeño hueco blanco separa cada trozo
      const hueco = trozos.length > 1 ? 0.03 : 0;
      doc.sectorAnillo(cx, cy, r, R, angulo + hueco, angulo + parte - hueco, c.color || "#257de0");
      angulo += parte;
    });
    doc.texto(cx, cy - 2, "Total", { tam: 8, color: GRIS, alinear: "centro" });
    doc.texto(cx, cy + 12, pesos(fin.totalGastos), { tam: 10, negrita: true, alinear: "centro" });
    // Leyenda: color, nombre, porcentaje e importe
    const lx = MARGEN + 190;
    let ly = cy - (trozos.length * 22) / 2 + 4;
    trozos.forEach((c) => {
      doc.rectanguloRedondo(lx, ly - 8, 10, 10, 2.5, c.color || "#257de0", { si: true, sd: true, ii: true, id: true });
      doc.texto(lx + 18, ly, doc.recortar(c.nombre.replace(/^[^A-Za-zÁÉÍÓÚáéíóúÑñ]+/, ""), 10, false, 170), { tam: 10 });
      doc.texto(DERECHA - 78, ly, Math.round((c.monto / fin.totalGastos) * 100) + "%", { tam: 10, color: GRIS, alinear: "der" });
      doc.texto(DERECHA - 8, ly, pesos(c.monto), { tam: 10, negrita: true, alinear: "der" });
      ly += 22;
    });
    y = Math.max(cy + R, ly) + 24;
  }

  // ---------- Ranking: productos más vendidos (barras horizontales) ----------
  function dibujarTop() {
    if (!inf || inf.top.length === 0) return;
    espacio(56 + inf.top.length * 24);
    tituloGrafica("Productos más vendidos", "Los " + inf.top.length + " que más dinero dejaron este mes.");
    const xNombre = MARGEN + 22, xBarra = MARGEN + 170, anchoMax = 200;
    const mayor = inf.top[0].importe || 1;
    inf.top.forEach((p, i) => {
      const yy = y + i * 24;
      doc.texto(MARGEN + 8, yy + 9, String(i + 1), { tam: 9, color: GRIS, alinear: "centro" });
      doc.texto(xNombre, yy + 9, doc.recortar(p.nombre, 10, false, 140), { tam: 10 });
      doc.rectanguloRedondo(xBarra, yy + 1, anchoMax, 10, 3, FONDO, { si: true, sd: true, ii: true, id: true });
      const ancho = Math.max(6, (p.importe / mayor) * anchoMax);
      doc.rectanguloRedondo(xBarra, yy + 1, ancho, 10, 3, i === 0 ? PRINCIPAL : aclarar(PRINCIPAL, 0.6),
        { sd: true, id: true });
      doc.texto(DERECHA - 70, yy + 9, cantidadTexto(p.cantidad, p.tipo) + (p.tipo === "peso" ? "" : " pzas"),
        { tam: 8.5, color: GRIS, alinear: "der" });
      doc.texto(DERECHA - 8, yy + 9, pesos(p.importe), { tam: 10, negrita: true, alinear: "der" });
    });
    y += inf.top.length * 24 + 22;
  }

  // ---------- Productos de menor movimiento ----------
  function dibujarBajos() {
    if (!inf || inf.bajos.length === 0 || ventas.length === 0) return;
    espacio(56 + inf.bajos.length * 20);
    tituloGrafica("Menor movimiento", "Productos de tu inventario que casi no se vendieron este mes.");
    inf.bajos.forEach((p, i) => {
      const yy = y + i * 20;
      doc.rectangulo(MARGEN, yy, DERECHA - MARGEN, 18, i % 2 === 0 ? FONDO : "#ffffff");
      doc.texto(MARGEN + 8, yy + 13, doc.recortar(p.nombre, 10, false, 260), { tam: 10 });
      const detalle = p.cantidad > 0 ? cantidadTexto(p.cantidad, p.tipo) + (p.tipo === "peso" ? "" : " pzas") + "  ·  " + pesos(p.importe) : "Sin ventas";
      doc.texto(DERECHA - 8, yy + 13, detalle, { tam: 9.5, color: p.cantidad > 0 ? "#222222" : GRIS, alinear: "der" });
    });
    y += inf.bajos.length * 20 + 26;
  }

  dibujarGraficaDias();

  // ---------- Ganancia del mes: ingresos menos gastos ----------
  const fin = datos.finanzas;
  if (fin && fin.totalGastos > 0) {
    const tablaResultado = {
      titulo: "Resultado del mes",
      columnas: [
        { x: MARGEN + 8, titulo: "Concepto", ancho: 300 },
        { x: DERECHA - 8, titulo: "Importe", alinear: "der" }
      ]
    };
    empezarTabla(tablaResultado);
    fila(tablaResultado, ["Ventas", pesos(fin.ventas)]);
    fila(tablaResultado, ["Fiados cobrados", pesos(fin.cobros)]);
    fila(tablaResultado, ["Gastos", "- " + pesos(fin.totalGastos)]);
    // Franja con la ganancia (o pérdida) final
    if (y + 30 > LIMITE_Y) { doc.nuevaPagina(); y = 50; }
    doc.rectangulo(MARGEN, y, DERECHA - MARGEN, 26, PRINCIPAL);
    doc.texto(MARGEN + 8, y + 17, fin.ganancia >= 0 ? "Ganancia del mes" : "Perdida del mes",
      { tam: 11, negrita: true, color: "#ffffff" });
    doc.texto(DERECHA - 8, y + 17, pesos(Math.abs(fin.ganancia)),
      { tam: 12, negrita: true, color: "#ffffff", alinear: "der" });
    y += 26 + 26;

    dibujarDona(fin);
    y += 26;
  }

  dibujarTop();
  dibujarBajos();

  if (dias.length > 0) {
    const tablaDias = {
      titulo: "Ventas por día",
      columnas: [
        { x: MARGEN + 8, titulo: "Día", ancho: 250 },
        { x: 410, titulo: "Cuentas", alinear: "der" },
        { x: DERECHA - 8, titulo: "Total", alinear: "der" }
      ]
    };
    empezarTabla(tablaDias);
    dias.forEach((d) => fila(tablaDias, [d.texto, String(d.cuentas), pesos(d.total)]));
    fila(tablaDias, ["Total del mes", String(ventas.length), pesos(total)], true);
    y += 26;
  } else {
    doc.texto(MARGEN + 8, y, "No hubo ventas este mes.", { tam: 10, color: GRIS });
    y += 26;
  }

  if (productos.length > 0) {
    const tablaProductos = {
      titulo: "Productos y servicios vendidos",
      columnas: [
        { x: MARGEN + 8, titulo: "Producto", ancho: 290 },
        { x: 410, titulo: "Cantidad", alinear: "der" },
        { x: DERECHA - 8, titulo: "Importe", alinear: "der" }
      ]
    };
    empezarTabla(tablaProductos);
    productos.forEach((p) => fila(tablaProductos, [p.nombre, cantidadTexto(p.cantidad, p.tipo), pesos(p.importe)]));
    fila(tablaProductos, ["Total", "", pesos(total)], true);
    y += 26;
  }

  // ---------- Fiados del mes (aparte del total vendido) ----------
  const fiado = datos.fiado || { personas: [], apuntado: 0, cobrado: 0, pendiente: 0 };
  if (fiado.personas.length > 0) {
    const tablaFiado = {
      titulo: "Fiados del mes (aparte del total vendido)",
      columnas: [
        { x: MARGEN + 8, titulo: "Persona", ancho: 220 },
        { x: 380, titulo: "Apuntado", alinear: "der" },
        { x: DERECHA - 8, titulo: "Cobrado", alinear: "der" }
      ]
    };
    empezarTabla(tablaFiado);
    fiado.personas.forEach((p) => fila(tablaFiado, [p.nombre, pesos(p.apuntado), pesos(p.cobrado)]));
    fila(tablaFiado, ["Total", pesos(fiado.apuntado), pesos(fiado.cobrado)], true);
    y += 8;
    if (y + 16 > LIMITE_Y) { doc.nuevaPagina(); y = 50; }
    doc.texto(MARGEN + 8, y + 12, "Pendiente por cobrar de todos los fiados al generar este reporte: " + pesos(fiado.pendiente),
      { tam: 9, color: GRIS });
  }

  // ---------- Pie de página en todas las hojas ----------
  const totalHojas = doc.totalPaginas();
  for (let i = 0; i < totalHojas; i++) {
    doc.irAPagina(i);
    doc.linea(MARGEN, 800, DERECHA, 800, "#cccccc", 0.5);
    if (config.mensajePie) doc.texto(MARGEN, 814, doc.recortar(config.mensajePie, 9, false, 360), { tam: 9, color: GRIS });
    doc.texto(MARGEN, 828, "Generado el " + generadoEn, { tam: 8, color: "#999999" });
    doc.texto(DERECHA, 828, "Página " + (i + 1) + " de " + totalHojas, { tam: 8, color: "#999999", alinear: "der" });
  }

  return doc.generar("Reporte mensual - " + (config.nombreNegocio || "Mi Caja") + " - " + mesTexto);
}