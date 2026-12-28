import { defineConfig } from 'vite';

// Dirección del sitio: la da Netlify al compilar. Los enlaces compartidos necesitan una imagen con dirección completa.
const { CONTEXT, URL: sitio, DEPLOY_PRIME_URL } = process.env;
const url = (CONTEXT && CONTEXT != 'production' ? DEPLOY_PRIME_URL : sitio) || 'https://vuelo-por-el-centro-de-maracaibo.netlify.app';
const titulo = 'Vuelo sobre Maracaibo', texto = 'Vuelo interactivo sobre el centro de Maracaibo, alrededor de la Basílica de Chiquinquirá.';
const og = { type: 'website', locale: 'es_VE', url: `${url}/`, title: titulo, description: texto, image: `${url}/miniatura.jpg`, 'image:type': 'image/jpeg', 'image:width': '1200', 'image:height': '630', 'image:alt': 'Vista aérea de la Basílica de Chiquinquirá y el centro de Maracaibo' };
const miniatura = { name: 'miniatura', transformIndexHtml: () => [
  ...Object.entries(og).map(([k, content]) => ({ tag: 'meta', attrs: { property: `og:${k}`, content }, injectTo: 'head' })),
  { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' },
] };

export default defineConfig({ base: './', plugins: [miniatura], build: { target: 'es2022', chunkSizeWarningLimit: 1200 } });
