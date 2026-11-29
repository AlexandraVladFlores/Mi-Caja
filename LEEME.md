# Mi Caja (versión 2.4)

Caja registradora para pequeños negocios: abarrotes, talleres, salones de uñas, etc.
Funciona sin internet y se instala en el teléfono como app (PWA).

## Archivos (todos van en la misma carpeta)
| Archivo | Para qué sirve |
|---|---|
| `index.html` | Pantallas de la app |
| `estilos.css` | Diseño |
| `app.js` | Lógica: caja, inventario, historial, ajustes, respaldo |
| `pdf.js` | Generador de PDF (sin librerías, funciona sin internet) |
| `reporte.js` | Diseño del reporte de ventas del día |
| `manifest.json`, `sw.js` | Instalación y modo sin internet |
| `icon-192.png`, `icon-512.png` | Iconos de la app |

## Probarla en la computadora
1. Abre la carpeta en VS Code e instala la extensión **Live Server**.
2. Clic derecho en `index.html` → *Open with Live Server*.
3. F12 → icono de celular para verla en tamaño móvil.

## Instalarla en el teléfono
1. Sube la carpeta completa a un hosting con HTTPS (GitHub Pages, Netlify, Vercel...).
2. Abre la dirección en Chrome del teléfono → menú ⋮ → **Instalar aplicación**.

## Al cambiar el código
Sube el número de `VERSION` en `sw.js` (por ejemplo `mi-caja-v3`). Si no, los teléfonos seguirán mostrando la versión vieja guardada. Si agregas un archivo nuevo, también agrégalo a la lista `ARCHIVOS` de `sw.js`.

## Qué incluye
- **Bienvenida** la primera vez (nombre y tipo de negocio) y **guía de uso** (botón ❓ o en Ajustes).
- **Caja:** cuenta por cliente, productos por pieza o por peso, artículos manuales, cálculo de cambio y "Cierre de hoy" en PDF.
- **Inventario:** precios, existencias que se descuentan solas y productos de ejemplo por tipo de negocio.
- **Historial:** por día, del más nuevo al más viejo, con total del día y botón PDF.
- **Ajustes:** datos del negocio (salen en el PDF), temas de color (Profesional, Clásico, Formal, Elegante, Colores cálidos), respaldo y restauración, borrar todo. Para crear un tema nuevo, copia una línea de la lista `TEMAS` en `app.js` y cambia los colores.
- **Reporte PDF:** encabezado del negocio, resumen del día, detalle de cada cliente con TODOS sus productos (cantidad, precio e importe, y el cambio si se registró) y un resumen de productos vendidos; se puede descargar o compartir.

## Fiados (vales)

- En **Caja**, el botón **📒 Se lo lleva fiado (vale)** apunta la cuenta a nombre de una persona (con nota opcional) y limpia la caja. Se descuenta el inventario.
- En **Historial → Fiados** se ve quién debe cuánto, agrupado por persona. Cada fiado se puede **abonar** o **pagar todo**; se puede buscar (sin importar acentos o mayúsculas) y filtrar por Pendientes / Pagados / Todos.
- Un fiado **no cuenta como venta** hasta que se cobra: el PDF del día lo muestra aparte ("Fiados apuntados hoy" y "Cobros de fiados del día"), sin mezclarlo con "Total vendido".
- Para cambiar el nombre del botón, busca `Se lo lleva fiado` en `index.html`.

## Buscador por fecha y reporte mensual

- En **Historial → Ventas** hay tres listas: **Día, Mes y Año**. Se pueden combinar (por ejemplo, solo el mes, o un día exacto) y arriba se ve cuántas cuentas y cuánto suman. **Quitar filtros** regresa a todo.
- Al elegir **mes y año** se activa **📊 Reporte mensual (PDF)**: total, cuentas, mejor día, ventas por día, productos vendidos y los fiados del mes (aparte del total vendido).

## Ventanas y donaciones
- Todas las ventanas comparten el mismo diseño (encabezado con el color del tema, animación suave) y no dependen de internet ni de librerías externas. Las preguntas de confirmación y los avisos usan la función `preguntar()` de `app.js`, en lugar de los cuadros feos del navegador. Las de borrar son rojas.
- El apartado **Apoya este proyecto** (en Ajustes) abre `paypal.me/LauraAlexandra97`. Para cambiar el usuario o los montos sugeridos, edita `PAYPAL_USUARIO` y `MONTOS_DONACION` al inicio de `app.js`. Abrir PayPal sí necesita internet.

## Notas
- Los datos viven en el teléfono (localStorage). Se pierden si se desinstala la app o se borran los datos del navegador, por eso existe el botón **Descargar respaldo** en Ajustes.
- Para un APK real en lugar de PWA se puede envolver esta misma carpeta con **Capacitor** (`npx cap init`, poner los archivos en `www/`, `npx cap add android`, `npx cap sync`, y compilar en Android Studio).