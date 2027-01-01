// Lo que comparten los robots: cargar los niveles y jugar.
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '..') + '/'; require(D + 'nucleo.js'); require(D + 'niveles.js'); require(D + 'gente.js');
for (const f of fs.readdirSync(D + 'niveles').filter(f => f.endsWith('.js')).sort()) require(D + 'niveles/' + f); if (process.env.EXTRA) require(require('path').resolve(process.env.EXTRA)); // EXTRA=archivo.js: un nivel de prueba suelto
const { crea, clona, paso, PASOS, DT } = Nucleo;
function nivel(id) { const d = Niveles.lista.find(d => d.id === id); if (!d) { console.error('No existe el nivel', id, '. Hay:', Niveles.lista.map(d => d.id).join(' ')); process.exit(2); } return Niveles.compila(d); }
let sem = 7; const azar = () => (sem = (sem * 16807) % 2147483647) / 2147483647, semilla = n => { sem = n * 7919 % 2147483646 + 1; for (let i = 0; i < 3; i++) azar(); }, gauss = () => Math.sqrt(-2 * Math.log(azar() + 1e-12)) * Math.cos(6.283185 * azar());
// juega como una persona con «ms» milésimas de error (está en gente.js)
const persona = (nv, ms, n0 = 0, m = crea(nv), hasta = 1e9) => Gente.juega(nv, ms, { m, hasta, az: azar });
module.exports = { D, fs, path, nivel, crea, clona, paso, PASOS, DT, persona, semilla, gauss, azar };
