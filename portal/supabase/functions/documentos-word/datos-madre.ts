// Datos madre en los documentos del encargo (contratos, cuentas de cobro, actas, adendas, otrosíes, informes y cartas).
// El portal recuerda dónde quedó cada dato del cliente y del encargo dentro del Word (el texto de antes y de después),
// así puede leerlo de vuelta si se cambió a mano y escribir ahí lo que cambie en el portal. Solo se toca el dato:
// el resto del documento, lo que se escribió a mano, queda igual.
import { desXml } from "./plantillas.ts";

const escXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const PARRAFO = "\u2029";          // separa los párrafos en el texto plano (un dato nunca lo cruza)
const MAX_DATO = 300;               // un dato más largo que esto no es un dato
const LETRA = /[\p{L}\p{N}@]/u;

type Seg = { k: string; i: number; len: number; attr: string; raw: string; txt: string };
export type Plano = { texto: string; seg: Int32Array; off: Int32Array; segs: Seg[] };
export type Ocu = { campo: string; antes: string; despues: string };

// Texto plano del Word (cuerpo, encabezados y pies), párrafo por párrafo, con el lugar de cada letra en el XML
export function plano(partes: Record<string, string>): Plano {
  const segs: Seg[] = []; let texto = ""; const seg: number[] = []; const off: number[] = [];
  const claves = Object.keys(partes).filter((k) => /^word\/(document|header\d*|footer\d*)\.xml$/.test(k)).sort((a, b) => (a === "word/document.xml" ? -1 : b === "word/document.xml" ? 1 : a.localeCompare(b)));
  for (const k of claves) {
    const xml = partes[k];
    const ts = [...xml.matchAll(/<w:t(\s[^>]*)?>([^<]*)<\/w:t>/g)];
    ts.forEach((m, n) => {
      const nuevoParrafo = n === 0 || /<\/w:p>|<w:p[ >]/.test(xml.slice(ts[n - 1].index! + ts[n - 1][0].length, m.index!));
      if (nuevoParrafo) { texto += PARRAFO; seg.push(-1); off.push(-1); }
      const s: Seg = { k, i: m.index!, len: m[0].length, attr: m[1] || "", raw: m[2], txt: desXml(m[2]) };
      const j = segs.push(s) - 1;
      for (let c = 0; c < s.txt.length; c++) { seg.push(j); off.push(c); }
      texto += s.txt;
    });
    texto += PARRAFO; seg.push(-1); off.push(-1);
  }
  return { texto, seg: Int32Array.from(seg), off: Int32Array.from(off), segs };
}

// Lugares donde están el texto de antes y el de después con un dato en medio (sin cruzar de párrafo)
function buscar(t: string, antes: string, despues: string) {
  const out: { s: number; e: number }[] = [];
  for (let a = t.indexOf(antes); a >= 0; a = t.indexOf(antes, a + 1)) {
    const s = a + antes.length; const d = t.indexOf(despues, s);
    if (d < 0) break;
    if (d - s > MAX_DATO || t.slice(s, d).includes(PARRAFO)) continue;
    out.push({ s, e: d });
  }
  return out;
}
const solo = (t: string, s: number, e: number) => (s === 0 || !LETRA.test(t[s - 1])) && (e >= t.length || !LETRA.test(t[e]));

// Dónde está cada dato hoy: cada vez que aparece completo, con texto de antes y de después que lo ubique sin confusión
export function registrar(pl: Plano, valores: Record<string, string>, soloEscritura: Set<string> = new Set()): Ocu[] {
  const t = pl.texto; const tomados: [number, number][] = []; const out: Ocu[] = []; const vistos = new Set<string>();
  const campos = Object.entries(valores).filter(([, v]) => v && v.trim().length >= 4).sort((a, b) => b[1].length - a[1].length || (soloEscritura.has(a[0]) ? 1 : 0) - (soloEscritura.has(b[0]) ? 1 : 0));
  for (const [campo, v] of campos) {
    for (let s = t.indexOf(v); s >= 0; s = t.indexOf(v, s + 1)) {
      const e = s + v.length;
      if (!solo(t, s, e) || tomados.some(([a, b]) => s < b && e > a)) continue;
      let ocu: Ocu | null = null;
      for (let L = 10; L <= 80 && !ocu; L += 6) {
        const antes = t.slice(Math.max(0, s - L), s), despues = t.slice(e, e + L);
        if (!antes || !despues) break;
        const m = buscar(t, antes, despues);
        if (m.length && m.every((x) => t.slice(x.s, x.e) === v) && m.some((x) => x.s === s)) ocu = { campo, antes, despues };
        if (s - L <= 0 && e + L >= t.length) break;
      }
      if (!ocu) continue;
      tomados.push([s, e]);
      const llave = `${campo}\u0000${ocu.antes}\u0000${ocu.despues}`;
      if (!vistos.has(llave)) { vistos.add(llave); out.push(ocu); }
    }
  }
  return out;
}

// Lo que dice hoy el Word en cada lugar de cada dato (null: ya no se encuentra el lugar)
export function leer(pl: Plano, ocus: Ocu[]) {
  return ocus.map((o) => { const m = buscar(pl.texto, o.antes, o.despues); return m.length ? m.map((x) => pl.texto.slice(x.s, x.e)) : null; });
}

// Escribe los datos nuevos en sus lugares. Devuelve solo las partes del Word que cambiaron.
export function escribir(partes: Record<string, string>, pl: Plano, ocus: Ocu[], nuevos: Record<string, string>) {
  const t = pl.texto;
  const ed = new Map<number, { at: number; del: number; ins: string }[]>();
  const editar = (j: number, x: { at: number; del: number; ins: string }) => { if (!ed.has(j)) ed.set(j, []); ed.get(j)!.push(x); };
  const hechos = new Set<number>();
  for (const o of ocus) {
    if (!(o.campo in nuevos)) continue;
    const nuevo = nuevos[o.campo];
    for (const { s, e } of buscar(t, o.antes, o.despues)) {
      if (hechos.has(s) || t.slice(s, e) === nuevo) continue;
      hechos.add(s);
      if (s === e) {   // el dato estaba vacío: va pegado a la letra de antes (o a la de después)
        if (pl.seg[s - 1] >= 0) editar(pl.seg[s - 1], { at: pl.off[s - 1] + 1, del: 0, ins: nuevo });
        else if (pl.seg[s] >= 0) editar(pl.seg[s], { at: pl.off[s], del: 0, ins: nuevo });
        continue;
      }
      let c = s, primero = true;
      while (c < e) {
        const j = pl.seg[c]; let f = c; while (f < e && pl.seg[f] === j) f++;
        editar(j, { at: pl.off[c], del: f - c, ins: primero ? nuevo : "" }); primero = false; c = f;
      }
    }
  }
  if (!ed.size) return {};
  const txt = new Map<number, string>();
  for (const [j, l] of ed) { let s = pl.segs[j].txt; for (const x of l.sort((a, b) => b.at - a.at)) s = s.slice(0, x.at) + x.ins + s.slice(x.at + x.del); txt.set(j, s); }
  const out: Record<string, string> = {};
  const porParte = new Map<string, number[]>();
  for (const j of txt.keys()) { const k = pl.segs[j].k; if (!porParte.has(k)) porParte.set(k, []); porParte.get(k)!.push(j); }
  for (const [k, js] of porParte) {
    const xml = partes[k]; let res = "", ult = 0;
    for (const j of js.sort((a, b) => pl.segs[a].i - pl.segs[b].i)) {
      const s = pl.segs[j];
      res += xml.slice(ult, s.i) + `<w:t${/xml:space=/.test(s.attr) ? s.attr : s.attr + ' xml:space="preserve"'}>${escXml(txt.get(j)!)}</w:t>`;
      ult = s.i + s.len;
    }
    out[k] = res + xml.slice(ult);
  }
  return out;
}
