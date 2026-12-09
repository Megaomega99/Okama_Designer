# Plan Maestro: Okama Designer — Estudio Digital de Diseño en Mostacillas

> **Propósito de este documento:** Servir como especificación técnica, de producto y de UX para construir **Okama Designer** paso a paso con **Antigravity**, combinando precisión geométrica real con una experiencia ultra sencilla en español.

---

## 1. Investigación de Mercado y Análisis de Competencia (2026)

La idea **sí existe** en el mercado, lo cual valida que hay demanda real. Sin embargo, el ecosistema actual está dividido entre programas de escritorio anticuados y apps en inglés con curvas de aprendizaje altas, poco amigables para artesanas que solo usan el celular o computador para redes sociales.

### Comparativa de competidores actuales

| Herramienta | Plataforma | Precio aprox. | Fortalezas | Debilidades / Fricciones de UX |
| :--- | :--- | :--- | :--- | :--- |
| **BeadTool 4** | PC (Windows) | ~$49.95 pago único | Excelente biblioteca de colores (Miyuki, Toho, Preciosa) y precisión. | Solo PC, sin nube, sin soporte táctil, interfaz anticuada y en inglés. |
| **Beadographer** | Web (Navegador) | Freemium / ~$15-17/año | Funciona en navegador/tablet, soporta telar, peyote, brick y flecos. | El plan gratis **no deja guardar ni exportar PDF**. Interfaz utilitaria y en inglés. |
| **PlanBead** | Móvil / PC | Freemium + Suscripción | Vista 3D realista, modo tejido interactivo, foto a patrón. | Enfocado en Miyuki Delica; funciones clave tras suscripción y menú complejo. |
| **BeadApp** | Web (PWA) | Gratis / Pro $9.99/mes | +1,000 patrones gratis, acabados realistas, 3D. | En inglés; abrumador para usuarias con poca experiencia digital. |
| **Threadologie** | Móvil (Android/iOS) | Freemium + Compras | Traducida al español, soporta flecos y foto a patrón. | Pensada solo para móvil; editar lienzos grandes es incómodo. |

### Brecha de oportunidad y diferenciadores clave de Okama Designer
1. **Diseño "Cero Miedo" en español natural:** Interfaz bonita, limpia, con botones grandes, textos claros (sin anglicismos ni tecnicismos) y flujos guiados paso a paso.
2. **Precisión geométrica real (sin sacrificar simplicidad):** Las mostacillas no son cuadrados perfectos; la app respeta su forma real (cilindro u óvalo), su proporción ancho/alto y su dirección (horizontal, vertical o **en diagonal**).
3. **Cero confusión de colores ("Modo Pintar por Números"):** Cada color usado recibe automáticamente un **número fijo y un símbolo opcional** visible dentro de cada cuenta, ideal para distinguir tonos parecidos.
4. **Mi Caja de Mostacillas (Inventario visual):** Guardar los colores que la artesana *realmente tiene* en su mesa y diseñar o convertir imágenes usando solo esa paleta.
5. **Puente perfecto con el papel:** Exportación a PDF ultra limpia para imprimir (tamaño real estimado en cm, conteo exacto por color, cuadrícula numerada).

---

## 2. Principios de Diseño UX/UI (Público No Técnico)

> **Perfil de usuaria principal:** Señoras y artesanas que usan el celular o computador principalmente para WhatsApp, Facebook, Instagram o YouTube. Si la pantalla parece Photoshop o Excel, la cerrarán en 10 segundos.

### Reglas de oro de interfaz para Antigravity
1. **Botones grandes con ícono + texto siempre visible:** Nunca usar solo íconos abstractos. Ejemplo: `[Ícono Pincel] Pintar`, `[Ícono Borrador] Borrar`, `[Ícono Flecha] Deshacer`.
2. **Cero jerga técnica:**
   * En lugar de *"Aspect Ratio / Calibre"*, usar: **"Tipo de mostacilla"** (con dibujos claros de cada forma).
   * En lugar de *"Cuantización / Morfología"*, usar: **"Cantidad de colores"** y **"Limpiar puntitos sueltos"**.
   * En lugar de *"Exportar JSON"*, usar: **"Guardar copia de seguridad"**.
3. **Máximo 1 decisión por pantalla al empezar (Asistente visual):**
   * Al crear un proyecto nuevo, mostrar tarjetas grandes con dibujos:
     1. *¿Qué quieres hacer?* (Manilla/Pulsera, Arete, Collar, Diseño Libre).
     2. *¿Cómo vas a tejerlo?* (Telar recto, Ladrillo/Peyote, Espiga/Diagonal).
     3. *¿Empezar desde cero, usar una plantilla o subir una foto?*
4. **Botón de "Deshacer" siempre gigante y accesible:** Reduce el miedo a equivocarse o "dañar" el diseño.
5. **Guardado automático silencioso:** Nunca perder un diseño por cerrar la pestaña sin darle a "Guardar".
6. **Alto contraste y tipografía legible:** Letras mínimo de `16px`, colores suaves y cálidos en el entorno (estética de taller artesanal moderno, no software industrial gris) para que resalten los colores vivos de las mostacillas.

---

## 3. Visión del Consumidor (Qué necesita el artesano)

### Antes de tejer (Diseño y Planeación)
* **Empezar sin miedo:** Elegir entre un lienzo en blanco o una plantilla base (tira de pulsera, rombo, gota, arete de flecos, flor) y solo cambiar colores.
* **Saber el tamaño real:** Ver al instante: *"Esta pulsera medirá aprox. 16.5 cm de largo x 2.1 cm de ancho"*.
* **Mezclar tamaños / piedras:** Marcar si en el centro o borde va una piedra más grande, un murano o un canutillo.
* **Partir de una foto o dibujo:** Subir una imagen, elegir el tipo de pieza y recibir un borrador limpio en cuadrícula para pulirlo a mano.
* **Lista de material:** Ver cuántas mostacillas exactas lleva de cada color antes de empezar.

### Durante el tejido (En la mesa de trabajo)
* **Opción A (Papel):** Imprimir una hoja clara con los cuadritos numerados, la leyenda de colores y el número de fila en los bordes.
* **Opción B (Pantalla / Modo Taller):** Abrir el diseño en el celular o tablet, que la pantalla no se apague, y poder ir **resaltando la fila actual** con botones grandes de *"Fila anterior"* y *"Siguiente fila"*.
* **Simetría sin esfuerzo:** Activar espejo horizontal o vertical para dibujar una mitad del arete/collar y que la otra se dibuje sola.

---

## 4. Arquitectura y Módulos (Visión del Programador)

> **Arquitectura recomendada:** Aplicación Web Progresiva (**PWA**) en React + TypeScript con arquitectura modular (**Modular Monolith / Client-Side Services**). Costo de servidor cercano a **$0** en lanzamiento y lista para escalar a la nube en Fase 3.

### 4.1. `GeometryAndStitchEngine` (Motor Geométrico Parametrizado)
Para igualar la calidad de herramientas profesionales sin duplicar código por cada tipo de puntada, **los datos lógicos del patrón se desacoplan completamente de su geometría de renderizado**.

* **Perfiles físicos de cuenta (`BeadProfile`):**
  Cada cuenta tiene dimensiones físicas reales en milímetros $(w, h)$ y forma (`cylinder` para Delica/cilíndrica, `oval` para rocalla/mostacilla checa, `bugle` para canutillo, `round` para piedra focal):
  * Ejemplo Miyuki Delica 11/0: $w = 1.6\text{ mm}$, $h = 1.3\text{ mm}$ (relación $\approx 1.23:1$).
  * Ejemplo Mostacilla Checa 10/0: $w = 2.3\text{ mm}$, $h = 1.8\text{ mm}$ (forma ovalada).
  * Ejemplo Mostacilla 8/0: $w = 3.0\text{ mm}$, $h = 2.2\text{ mm}$.

* **Función de Teselación (`StitchLayoutEngine`):**
  Mapea cada celda lógica $(r, c)$ a su representación geométrica exacta en el plano $(x, y, w, h, \theta, \text{forma})$:
  1. **Telar / Cuadrícula recta (`loom`):** Rejilla ortogonal con $\theta = 0^\circ$ (o $90^\circ$ según orientación del hilo) respetando $(w, h)$ reales.
  2. **Peyote y Ladrillo (`peyote` / `brick`):** Desplazamiento (*offset*) de $0.5$ unidades en columnas alternas (*peyote*) o filas alternas (*brick*).
  3. **Diagonal / Espiga (`herringbone` / `diagonal`):** Permite asignar un ángulo de rotación $\theta_{r,c}$ por celda (por ejemplo, $\pm 30^\circ$ o $\pm 45^\circ$ alternando en pares para puntada espiga, o rotación global de $45^\circ$ para tejidos en diagonal/rombo), ajustando el centroide $(x, y)$ para que las cuentas encajen sin solaparse.
  4. **Cuentas de distinto tamaño (`multi-cell span`):** Piedras focales o canutillos que ocupan múltiples celdas (ej. $2 \times 2$ o $1 \times 3$) con detección de colisiones.

### 4.2. `CanvasEngine` (Motor de Renderizado e Interacción)
* **Renderizado HTML5 `<canvas>` a 60fps** con soporte táctil (zoom con pellizco y arrastre con dos dedos) y ratón.
* **Hit-testing inverso:** Al tocar o hacer clic en $(x_{screen}, y_{screen})$, el motor transforma la coordenada considerando el zoom, el desplazamiento y el ángulo $\theta$ de las celdas para seleccionar la mostacilla exacta (incluso en diseños diagonales).
* **Dos modos de vista instantáneos:**
  * *Modo Trabajo:* Forma limpia + color plano + número/símbolo centrado con contraste automático (texto blanco en tonos oscuros, negro en claros).
  * *Modo Realista:* Gradientes cilíndricos u ovalados rotados según $\theta$ que simulan brillo, volumen y agujero del hilo.
* **Herramientas:** Pincel, borrador, bote de pintura (*flood fill*), cuentagotas, espejo horizontal/vertical, y pila de `Undo/Redo`.

### 4.3. `PaletteAndMetricsService` (Paletas, Números y Cálculo Físico)
* Asignación automática de ID numérico (`1, 2, 3...`) y símbolo opcional a cada color activo.
* Cálculo en tiempo real del tamaño físico real (ancho y alto en `cm` y `mm` usando el *bounding box* geométrico real del diseño) y conteo exacto de cuentas por color.
* Módulo **"Mi Caja de Mostacillas"** guardado en `IndexedDB`.

### 4.4. `ImageToBeadService` (Conversor de Imagen en Web Worker)
* **Remuestreo geométrico real:** En lugar de pixelar en cuadrados y deformar la imagen, muestrea la foto directamente sobre las coordenadas físicas $(x, y)$ de los centroides generados por `StitchLayoutEngine` (respetando la proporción real y si la puntada es recta, peyote o diagonal).
* **Pipeline determinista (con controles simples para la usuaria):**
  1. Presets de pieza (*Arete pequeño*, *Manilla*, *Dije*, *Personalizado*).
  2. Cuantización cromática (K-Means en espacio CIELAB) a `N` colores o mapeo directo a *"Mi Caja"*.
  3. Limpieza morfológica: eliminación de motas aisladas (componentes conectados de 1-2 cuentas), apertura/cierre suave y refuerzo opcional de contornos.
  4. Abre el resultado directamente en el editor para retoque manual.

### 4.5. `WeavingModeService` (Modo Taller Interactivo)
* Resaltado de la fila/columna activa (oscureciendo el resto).
* Botones extra grandes de *"Fila anterior"* y *"Siguiente fila"*.
* **Guía leída (Word Chart):** Traduce la fila actual a texto simple (ej. `Fila 4: 2 del #1 (Negro), 3 del #2 (Dorado), 1 del #3 (Rojo)`).
* `Screen Wake Lock` para que el celular/tablet no se apague mientras teje.

### 4.6. `ExportAndPrintService` (PDF, Imagen y Compartir)
* **PDF imprimible (`jsPDF`):**
  * Página 1: Vista realista + Ficha técnica (medidas en cm, tipo de mostacilla, tabla de leyenda con Color + Número + Cantidad).
  * Página 2+: Gráfico numerado a gran escala con paginación automática si el patrón es largo.
* **PNG limpio** de la vista realista (listo para enviar por WhatsApp o subir a Instagram).

---

## 5. Stack Tecnológico Recomendado

* **Frontend:** React 18+ con TypeScript y Vite.
* **Estilos y UI:** Tailwind CSS + `lucide-react` (interfaz cálida, botones grandes, 100% en español).
* **Lienzo:** HTML5 `<canvas>` nativo con capa geométrica parametrizada.
* **Estado Global:** `Zustand` (con soporte `Undo/Redo`).
* **Procesamiento de Imágenes:** Web Worker nativo en TypeScript.
* **PDF:** `jsPDF`.
* **Almacenamiento Local (Offline-First):** `IndexedDB` (`Dexie.js`).
* **PWA:** `vite-plugin-pwa`.

---

## 6. Hoja de Ruta por Fases

### Fase 1: MVP Funcional (Validación real con tu madre)
- [ ] Asistente de inicio simple (tipo de pieza + puntada + plantilla o lienzo en blanco).
- [ ] `GeometryAndStitchEngine` soportando **Telar**, **Peyote/Ladrillo** y **Diagonal/Espiga**, con perfiles de mostacilla real (cilindro/óvalo y proporción real).
- [ ] `CanvasEngine` con vista de trabajo (números) y vista realista, pincel, borrador, bote de pintura, espejo y botón gigante de Deshacer.
- [ ] Paleta numerada + cálculo automático de medidas en `cm` y conteo de cuentas.
- [ ] Guardado automático local (`IndexedDB`) + Exportación a PDF imprimible y PNG.
- [ ] 5 plantillas base precargadas.

### Fase 2: Diferenciación (Conversor y Taller)
- [ ] `ImageToBeadService` con remuestreo geométrico real, presets de tamaño y limpieza morfológica.
- [ ] Modo Taller interactivo (resaltado fila por fila, *Word Chart*, pantalla encendida).
- [ ] Soporte para piedras focales / canutillos (celdas combinadas).
- [ ] Módulo *"Mi Caja de Mostacillas"*.

### Fase 3: Escalabilidad y Monetización
- [ ] Sincronización en la nube (Supabase) y cuentas de usuario opcionales.
- [ ] Modelo **Freemium** (gratis para empezar y probar; Pro para PDF sin marca de agua, nube, conversor avanzado e inventario ilimitado).
- [ ] Catálogo de paquetes de patrones curados listos para tejer.

---

## 7. Prompt Inicial para Antigravity

Copia y pega este bloque junto con el archivo `plan_app_mostacillas_antigravity.md` al iniciar el proyecto en Antigravity:

> **Rol:** Actúa como arquitecto de software senior y diseñador UI/UX especializado en accesibilidad.
> **Objetivo:** Construir la **Fase 1 (MVP)** de **Okama Designer**, una aplicación web PWA en español para diseñar patrones de bisutería en mostacillas, siguiendo estrictamente este documento (`plan_app_mostacillas_antigravity.md`).
> **Reglas críticas de UX y Arquitectura:**
> 1. **Público no técnico:** Toda la interfaz debe estar en español cálido y sencillo, con botones grandes (ícono + texto siempre visible), cero jerga técnica y un asistente visual muy simple al crear un diseño nuevo.
> 2. **Motor geométrico real:** Desacopla los datos del patrón de la geometría. Implementa `GeometryAndStitchEngine` soportando proporciones reales $(w, h)$, formas (cilindro/óvalo) y orientaciones (Telar recto, Peyote/Ladrillo y Diagonal/Espiga con ángulo $\theta$).
> 3. **Cero confusión de color:** En el modo trabajo, cada cuenta debe mostrar su número de color con contraste automático.
> **Primer paso:** Crea la estructura modular (`src/modules/geometry`, `src/modules/canvas`, `src/modules/palette`, `src/modules/export`, `src/modules/templates`, `src/store`), configura React + TypeScript + Tailwind + Zustand, e implementa primero `GeometryAndStitchEngine` y `CanvasEngine` con vista de trabajo/realista y el asistente inicial.