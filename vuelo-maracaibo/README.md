# Vuelo sobre Maracaibo

App web para volar en dron sobre el centro de Maracaibo, alrededor de la Basílica de Chiquinquirá, y recorrerla por dentro. Hecha con Three.js y Vite.

## Usar en local

Requiere Node 22.12 o superior.

```bash
npm install
npm run dev
```

- `npm run build`: compila el sitio en `dist/`.
- `npm run portable`: genera `portable/Vuelo_Maracaibo.html`, un solo archivo que se abre con doble clic.

## Subir a GitHub

Crea un repositorio vacío y, dentro de esta carpeta:

```bash
git init -b main
git add .
git commit -m "Vuelo sobre Maracaibo"
git remote add origin https://github.com/USUARIO/REPOSITORIO.git
git push -u origin main
```

## Publicar en Netlify

En Netlify: **Add new project > Import an existing project**, y elige el repositorio. `netlify.toml` ya define el comando (`npm run build`) y la carpeta (`dist`). No hacen falta variables de entorno.

## Controles

| Tecla | Acción |
| --- | --- |
| W A S D | Volar |
| E / Q | Subir / bajar |
| Arrastrar o flechas | Mirar y girar |
| Shift | Más velocidad |
| 1 2 3 | Día, atardecer, noche |
| O / T | Órbita / recorrido |
| I | Entrar o salir de la Basílica |
| R | Volver a la Basílica |
| M / L | Música / nombres |
| F / U | Pantalla completa / ocultar controles |
| G | Efectos y calidad |

También funciona con mando y pantalla táctil.

## Interior de la Basílica

- Entrar: botón **Visitar el interior** (inicio), **Entrar a la Basílica**, tecla I, o volar hasta la puerta principal.
- Salir: botón **Salir a la plaza**, tecla I, o cruzar la puerta principal.
- **Recorrido** hace la visita guiada: nave central, altar mayor, cúpula, capillas y coro. **Vuelo libre** permite moverse sin atravesar muros, columnas ni bancos.
- Día, atardecer y noche cambian también la luz interior.
- Todo se modela y se pinta por código. Las fotos se usaron solo como referencia. Las medidas son estimadas y las imágenes de santos, vitrales y murales son versiones simplificadas.

## Efectos visuales

Cada uno se enciende o apaga en el panel **Efectos** (tecla G).

| Efecto | Dónde está |
| --- | --- |
| Texturas PBR y normal mapping | `src/pbr.js`, `src/shaders.js` |
| Instanciado procedural (azoteas, hierba) | `src/instancias.js` |
| Sombras direccionales suaves | `src/shaders.js` |
| Oclusión ambiental | `src/post.js` |
| Reflejos planares (lago y estanque) | `src/post.js`, `src/shaders.js` |
| Luz volumétrica | `src/post.js` |
| Subsurface scattering (hojas, hierba, agua, mármol) | `src/shaders.js` |
| Dispersión atmosférica | `src/atmosfera.js` |
| Nubes volumétricas | `src/atmosfera.js` |
| Partículas en GPU | `src/instancias.js` |
| Bloom emisivo y corrección de color | `src/post.js` |

La calidad automática baja o sube según los cuadros por segundo. Se puede fijar en el panel o con `?q=0` (baja) a `?q=3` (ultra) en la dirección.

## Estructura

- `src/`: código de la app. `basilica.js` contiene el modelo de la Basílica.
- `src/interior.js` y `src/pintura.js`: modelo del interior y sus pinturas, vitrales y relieves.
- `public/datos/ciudad.json`: edificios, calles, relieve, lago y puente.
- `public/audio/gaita.mp3`: música en bucle. Si la cambias, ajusta `PERIODO` en `src/main.js`.
- `public/miniatura.jpg`: imagen que se ve al compartir el enlace (1200×630). Sus etiquetas las añade `vite.config.js`.
- `herramientas/`: scripts para regenerar los datos. No hacen falta para compilar.

## Datos y límites

- Imagen satelital: Esri World Imagery (Esri, Airbus DS, Earthstar Geographics), cargada en vivo. Revisa los términos de Esri antes de un uso comercial o con mucho tráfico.
- Edificios y calles: OpenStreetMap, Overture Maps, Microsoft y Google. Los datos de OpenStreetMap usan licencia ODbL: conserva la atribución que aparece en pantalla.
- Relieve: Terrain Tiles de AWS.
- Las fachadas y casi todas las alturas son estimadas. Las texturas PBR, los tanques y equipos de azotea y la hierba se generan por código, no son fotos.
