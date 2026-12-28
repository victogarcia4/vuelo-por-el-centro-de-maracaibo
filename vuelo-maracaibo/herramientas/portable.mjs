// Genera portable/Vuelo_Maracaibo.html: un solo archivo que se abre con doble clic.
import { build } from 'vite';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const lee = f => readFile(new URL(`../${f}`, import.meta.url), 'utf8');
const r = await build({ configFile: false, logLevel: 'warn', publicDir: false, build: { write: false, target: 'es2022', lib: { entry: 'src/main.js', formats: ['iife'], name: 'Vuelo' } } });
const js = [r].flat()[0].output[0].code.replaceAll('</script', '<\\/script');
const audio = (await readFile(new URL('../public/audio/gaita.mp3', import.meta.url))).toString('base64');
const datos = await lee('public/datos/ciudad.json'), css = await lee('src/estilo.css');
const html = (await lee('index.html'))
  .replace('<link rel="stylesheet" href="./src/estilo.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="./src/inicio.js"></script>', () => `<script>if(innerWidth<700||matchMedia('(pointer:coarse)').matches)document.body.classList.remove('help');window.CIUDAD=${datos};window.GAITA='data:audio/mpeg;base64,${audio}';</script>\n<script>${js}</script>`);
await mkdir(new URL('../portable/', import.meta.url), { recursive: true });
await writeFile(new URL('../portable/Vuelo_Maracaibo.html', import.meta.url), html);
console.log('portable/Vuelo_Maracaibo.html', (html.length / 1e6).toFixed(1), 'MB');
