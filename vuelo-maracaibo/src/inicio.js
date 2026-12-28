// Carga los datos de la ciudad y luego arranca la app.
if (innerWidth < 700 || matchMedia('(pointer:coarse)').matches) document.body.classList.remove('help');
const base = import.meta.env.BASE_URL;
window.GAITA = `${base}audio/gaita.mp3`;
try {
  const r = await fetch(`${base}datos/ciudad.json`);
  if (!r.ok) throw new Error(`ciudad.json: ${r.status}`);
  window.CIUDAD = await r.json();
  await import('./main.js');
} catch (e) {
  console.error(e);
  document.querySelector('#home p').textContent = 'No se pudo iniciar la vista 3D. Revisa tu conexión y usa Chrome o Edge con la aceleración por hardware activada.';
}
