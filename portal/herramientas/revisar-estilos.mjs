// Revisa que la hoja de estilos del portal no vuelva a tener parches.
// Falla si aparece un selector que empiece por «html body» o «:root body»,
// o si el número de «!important» sube por encima del límite guardado.
// Uso: node portal/herramientas/revisar-estilos.mjs   (añade --contar para solo imprimir las cifras)
import { readFileSync } from 'node:fs';
const hoja = readFileSync(new URL('../css/regenerativo.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const limite = Number(readFileSync(new URL('../css/limite-important.txt', import.meta.url), 'utf8').trim());
const prefijos = (hoja.match(/(^|[,{}]\s*)(html\s+body|:root\s+body)\b/g) || []).length;
const importantes = (hoja.match(/!\s*important/g) || []).length;
console.log(`Selectores con «html body» o «:root body»: ${prefijos} (deben ser 0)`);
console.log(`«!important»: ${importantes} (límite ${limite}; solo puede bajar)`);
if (process.argv.includes('--contar')) process.exit(0);
let mal = false;
if (prefijos > 0) { console.error('Hay parches «html body» o «:root body»: cambia la regla original en vez de ponerle un prefijo.'); mal = true; }
if (importantes > limite) { console.error(`Subieron los «!important» (${importantes} > ${limite}): cambia la regla original en vez de forzarla.`); mal = true; }
process.exit(mal ? 1 : 0);
