// ============================================================
//  Generador de PDF mínimo (sin librerías, funciona sin internet)
//  Solo texto, líneas y rectángulos con la letra Helvetica.
//  Medidas en puntos (hoja A4 = 595 x 842).
//  La coordenada Y se mide desde ARRIBA de la hoja.
// ============================================================

// Anchos de los caracteres ASCII 32..126 en Helvetica (milésimas de punto)
const ANCHOS_HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584
];

function crearDocumentoPDF() {
  const ANCHO = 595;
  const ALTO = 842;
  const paginas = [];   // cada página es una lista de comandos de dibujo
  let actual = -1;

  // El PDF usa codificación WinAnsi: solo caracteres hasta el código 255
  function limpiar(texto) {
    return String(texto)
      .replace(/[  ]/g, " ")
      .replace(/[^\x00-\xff]/g, "?");
  }

  // Escapa los caracteres especiales para escribirlos dentro de ( )
  function escapar(texto) {
    let salida = "";
    for (const c of limpiar(texto)) {
      const codigo = c.charCodeAt(0);
      if (c === "\\" || c === "(" || c === ")") salida += "\\" + c;
      else if (codigo < 32 || codigo > 126) salida += "\\" + codigo.toString(8).padStart(3, "0");
      else salida += c;
    }
    return salida;
  }

  function anchoTexto(texto, tam, negrita) {
    let total = 0;
    for (const c of limpiar(texto)) {
      const codigo = c.charCodeAt(0);
      total += (codigo >= 32 && codigo <= 126) ? ANCHOS_HELVETICA[codigo - 32] : 556;
    }
    return (total * tam / 1000) * (negrita ? 1.06 : 1);
  }

  // Recorta el texto con "..." si no cabe en el ancho máximo
  function recortar(texto, tam, negrita, maximo) {
    let t = limpiar(texto);
    if (anchoTexto(t, tam, negrita) <= maximo) return t;
    while (t.length > 1 && anchoTexto(t + "...", tam, negrita) > maximo) t = t.slice(0, -1);
    return t + "...";
  }

  // "#2e7d32" -> "0.180 0.490 0.196"
  function color(hex) {
    const n = parseInt(hex.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
      .map((v) => (v / 255).toFixed(3))
      .join(" ");
  }

  function agregar(comando) {
    paginas[actual].push(comando);
  }

  function nuevaPagina() {
    paginas.push([]);
    actual = paginas.length - 1;
    return actual;
  }

  function irAPagina(i) { actual = i; }
  function totalPaginas() { return paginas.length; }

  // alinear: "izq" (por defecto), "der" o "centro"
  function texto(x, y, contenido, opciones = {}) {
    const { tam = 10, negrita = false, alinear = "izq", color: col = "#222222" } = opciones;
    let posX = x;
    const ancho = anchoTexto(contenido, tam, negrita);
    if (alinear === "der") posX = x - ancho;
    if (alinear === "centro") posX = x - ancho / 2;
    agregar(
      `${color(col)} rg BT /${negrita ? "F2" : "F1"} ${tam} Tf ` +
      `${posX.toFixed(2)} ${(ALTO - y).toFixed(2)} Td (${escapar(contenido)}) Tj ET`
    );
  }

  function rectangulo(x, y, ancho, alto, relleno) {
    agregar(
      `${color(relleno)} rg ${x.toFixed(2)} ${(ALTO - y - alto).toFixed(2)} ` +
      `${ancho.toFixed(2)} ${alto.toFixed(2)} re f`
    );
  }

  function linea(x1, y1, x2, y2, col = "#cccccc", grosor = 0.5, punteada = false) {
    agregar(
      `q ${punteada ? "[3 3] 0 d " : ""}${color(col)} RG ${grosor} w ${x1.toFixed(2)} ${(ALTO - y1).toFixed(2)} m ` +
      `${x2.toFixed(2)} ${(ALTO - y2).toFixed(2)} l S Q`
    );
  }

  // Figura cerrada a partir de puntos [x, y] (y medida desde arriba)
  function trazo(puntos) {
    return puntos
      .map((pt, i) => `${pt[0].toFixed(2)} ${(ALTO - pt[1]).toFixed(2)} ${i === 0 ? "m" : "l"}`)
      .join(" ") + " h";
  }

  // Relleno de una figura; con "borde" se dibuja también el contorno (sirve de separación blanca)
  function poligono(puntos, relleno, borde, grosor = 1.5) {
    if (borde) agregar(`${color(relleno)} rg ${color(borde)} RG ${grosor} w ${trazo(puntos)} B`);
    else agregar(`${color(relleno)} rg ${trazo(puntos)} f`);
  }

  // Rectángulo con las esquinas que se elijan redondeadas:
  // esquinas = { si: sup. izquierda, sd: sup. derecha, ii: inf. izquierda, id: inf. derecha }
  function rectanguloRedondo(x, y, ancho, alto, radio, relleno, esquinas = {}) {
    const r = Math.max(0, Math.min(radio, ancho / 2, alto / 2));
    const k = 0.5523 * r; // constante de la curva de Bézier para un cuarto de círculo
    const e = { si: false, sd: false, ii: false, id: false, ...esquinas };
    const P = (px, py) => `${px.toFixed(2)} ${(ALTO - py).toFixed(2)}`;
    let d = `${P(x + (e.si ? r : 0), y)} m ${P(x + ancho - (e.sd ? r : 0), y)} l `;
    if (e.sd) d += `${P(x + ancho - r + k, y)} ${P(x + ancho, y + r - k)} ${P(x + ancho, y + r)} c `;
    d += `${P(x + ancho, y + alto - (e.id ? r : 0))} l `;
    if (e.id) d += `${P(x + ancho, y + alto - r + k)} ${P(x + ancho - r + k, y + alto)} ${P(x + ancho - r, y + alto)} c `;
    d += `${P(x + (e.ii ? r : 0), y + alto)} l `;
    if (e.ii) d += `${P(x + r - k, y + alto)} ${P(x, y + alto - r + k)} ${P(x, y + alto - r)} c `;
    d += `${P(x, y + (e.si ? r : 0))} l `;
    if (e.si) d += `${P(x, y + r - k)} ${P(x + r - k, y)} ${P(x + r, y)} c `;
    agregar(`${color(relleno)} rg ${d}h f`);
  }

  // Pedazo de una dona (ángulos en radianes; 0 = derecha, crece en el sentido del reloj)
  function sectorAnillo(cx, cy, rInterior, rExterior, a0, a1, relleno, borde) {
    const pasos = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.05));
    const puntos = [];
    for (let i = 0; i <= pasos; i++) {
      const a = a0 + (a1 - a0) * i / pasos;
      puntos.push([cx + rExterior * Math.cos(a), cy + rExterior * Math.sin(a)]);
    }
    for (let i = pasos; i >= 0; i--) {
      const a = a0 + (a1 - a0) * i / pasos;
      puntos.push([cx + rInterior * Math.cos(a), cy + rInterior * Math.sin(a)]);
    }
    poligono(puntos, relleno, borde);
  }

  // Círculo completo (para una dona de un solo color: círculo y hueco blanco encima)
  function circulo(cx, cy, radio, relleno) {
    const puntos = [];
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      puntos.push([cx + radio * Math.cos(a), cy + radio * Math.sin(a)]);
    }
    poligono(puntos, relleno);
  }

  // Arma el archivo PDF completo (todo en ASCII, por eso longitud = bytes)
  function generarBytes(titulo) {
    const objetos = [];
    const idsPaginas = paginas.map((_, i) => 5 + i * 2);

    objetos[0] = "<< /Type /Catalog /Pages 2 0 R >>";
    objetos[1] = `<< /Type /Pages /Kids [${idsPaginas.map((id) => id + " 0 R").join(" ")}] /Count ${paginas.length} >>`;
    objetos[2] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objetos[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";

    paginas.forEach((comandos, i) => {
      const flujo = comandos.join("\n");
      objetos[4 + i * 2] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`;
      objetos[5 + i * 2] = `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`;
    });

    let pdf = "%PDF-1.4\n";
    const posiciones = [];
    objetos.forEach((contenido, i) => {
      posiciones.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${contenido}\nendobj\n`;
    });

    const inicioXref = pdf.length;
    pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
    posiciones.forEach((p) => { pdf += String(p).padStart(10, "0") + " 00000 n \n"; });
    pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R /Info << /Title (${escapar(titulo)}) >> >>\n`;
    pdf += `startxref\n${inicioXref}\n%%EOF`;

    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 255;
    return bytes;
  }

  function generar(titulo) {
    return new Blob([generarBytes(titulo)], { type: "application/pdf" });
  }

  return {
    nuevaPagina, irAPagina, totalPaginas,
    texto, rectangulo, linea, poligono, rectanguloRedondo, sectorAnillo, circulo,
    anchoTexto, recortar,
    generar
  };
}