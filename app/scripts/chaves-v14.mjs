// Lista as chaves de tradução (textos em português) da interface v14 e diz quais faltam em cada idioma.
// Fontes: chamadas t('…'), tx('…') e plural(n, '…', '…') em src/percurso, src/screens e src/ui; os mapas de
// textos (src/percurso/textos.ts, DE_QUEM em Controles.tsx, rótulos dos componentes) e os títulos das páginas
// do plano (TIT_PAGINAS em src/plano/secoes.js). Grava ../i18n/v14_chaves.json e, com --faltam, imprime por
// idioma as chaves que os dicionários mesclados (src/i18n/<l>.json, gerados por scripts/i18n.mjs) não têm.
// Uso: node scripts/i18n.mjs && node scripts/chaves-v14.mjs --faltam
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arquivos = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? arquivos(p) : /\.(tsx?|js)$/.test(f) ? [p] : []; });
const fontes = ['src/percurso', 'src/screens', 'src/ui'].flatMap((d) => arquivos(join(APP, d))).filter((f) => !/Galeria/.test(f));

const chaves = new Set();
const lit = `'((?:[^'\\\\]|\\\\.)*)'`;
const reT = new RegExp(`\\b(?:t|tx)\\(\\s*${lit}`, 'g');
const rePlural = new RegExp(`\\bplural\\([^,]+,\\s*${lit}\\s*,\\s*${lit}`, 'g');
const limpa = (s) => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
// textos passados a t()/tx()/plural() são sempre de interface, mesmo uma palavra só ("e", "horas", "atual")
const deChamada = new Set();
for (const f of fontes) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(reT)) deChamada.add(limpa(m[1]));
  for (const m of src.matchAll(rePlural)) { deChamada.add(limpa(m[1])); deChamada.add(limpa(m[2])); }
}
deChamada.forEach((k) => chaves.add(k));
// mapas de textos: valores em aspas simples com letras (pares chave: 'valor')
const mapas = [
  ['src/percurso/textos.ts', null],
  ['src/percurso/Controles.tsx', /const DE_QUEM[\s\S]*?\n\};/],
  ['src/ui/Recommendation/Recommendation.tsx', /const PRIORITY_LABEL[^\n]*/],
  ['src/ui/RiskPill/RiskPill.tsx', /RISK_LABELS[^=]*=\s*\{[\s\S]*?\n\};/],
  ['src/ui/SourceTag/SourceTag.tsx', /ORIGIN_LABELS[^=]*=\s*\{[\s\S]*?\n\};/],
  ['src/ui/PlanPanel/PlanPanel.tsx', /const STATE_LABEL[\s\S]*?\n\};/],
  ['src/ui/ChapterNav/ChapterNav.tsx', /const MARK_LABEL[\s\S]*?\n\};/],
  ['src/ui/PilotSize/PilotSize.tsx', /const LABELS[^\n]*/],
  ['src/plano/secoes.js', /const TIT_PAGINAS[^\n]*/],
  ['src/screens/Percurso.tsx', /const TITULO_EXTRA[\s\S]*?\n\};/],
];
const reValor = new RegExp(`:\\s*${lit}`, 'g');
for (const [f, trecho] of mapas) {
  let src = readFileSync(join(APP, f), 'utf8');
  if (trecho) { const m = src.match(trecho); src = m ? m[0] : ''; }
  for (const m of src.matchAll(reValor)) { const v = limpa(m[1]); if (/[a-zà-ú]{2}/i.test(v) && !/^(pr-|pc-|var\(|#|\.\/)/.test(v)) chaves.add(v); }
}
// v020: catálogo da educação com e sem IA (nomes, ambientes, fases e as partes das contas, separadas por " + ")
{
  const src = readFileSync(join(APP, 'src/percurso/educacaoV20.ts'), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*\*[\s\S]*?\*\//g, '');
  for (const m of src.matchAll(new RegExp(lit, 'g'))) {
    const partes = limpa(m[1]).split(' + '), conta = partes.length > 1 || /^ \+ /.test(m[1]);
    for (const parte of partes) {
      const v = parte.trim();
      if (v && !v.includes('/') && !/^[A-Z]{2,4}$/.test(v) && /^[\p{L}\d]/u.test(v) && (conta || /\s/.test(v) || /^\p{Lu}/u.test(v))) chaves.add(v);
    }
  }
}
// fora: identificadores, rotas e textos sem letras
const lista = [...chaves].filter((k) => !/\n|\('|'\)/.test(k) && (deChamada.has(k) ? /\p{L}/u.test(k) : /\p{L}{2}/u.test(k) && !/^[a-z]+([-.][a-z]+)*$/.test(k)) && !/^#\//.test(k)).sort((a, b) => a.localeCompare(b, 'pt'));
writeFileSync(join(APP, '..', 'i18n', 'v14_chaves.json'), JSON.stringify(lista, null, 1) + '\n');
console.log(`${lista.length} chaves da interface v14 → i18n/v14_chaves.json`);

// relatório dinâmico (Modelo 9): o banco de conteúdo passa textos a t() por variável. A lista fica à parte,
// porque a regra é outra: inglês completo; nos demais idiomas o relatório avisa que ainda não foi traduzido.
{
  const pasta = join(APP, 'src/percurso/relatorio9');
  const arqs = [...arquivos(join(pasta, 'conteudo')), join(pasta, 'frases.ts')];
  const r9 = new Set();
  for (const f of arqs) {
    const src = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|import )/.test(l)).join('\n');
    for (const m of src.matchAll(new RegExp(lit, 'g'))) {
      const v = limpa(m[1]);
      if (!/\p{L}{2}/u.test(v) || /^https?:/.test(v) || /^[a-z0-9]+(\.[a-z0-9-]+)+$/.test(v) || /^[A-Z]{2,4}$/.test(v) || /^\d{4}-\d{2}/.test(v)) continue;
      if (/^[a-zA-Z0-9]+$/.test(v) && !/^\p{Lu}\p{Ll}/u.test(v)) continue; // chaves internas (rascunho, tabela, piloto, pl2338)
      r9.add(v);
    }
    // palavras soltas em minúsculas que são texto (objetivos do título, "ou"): pares chave: 'palavra' fora das chaves internas
    for (const m of src.matchAll(/(\w+):\s*'([a-zà-ú]+)'/g)) if (!/^(estado|k|fato|apos|id|classe|pais|via|fonte|formato|dado|frente|tipo|situacao)$/.test(m[1])) r9.add(m[2]);
  }
  const l9 = [...r9].sort((a, b) => a.localeCompare(b, 'pt'));
  writeFileSync(join(APP, '..', 'i18n', 'v14_chaves_relatorio9.json'), JSON.stringify(l9, null, 1) + '\n');
  console.log(`${l9.length} textos do relatório dinâmico → i18n/v14_chaves_relatorio9.json`);
}

if (process.argv.includes('--faltam')) {
  const saida = {};
  for (const l of ['en', 'es', 'fr', 'ar', 'zh', 'bm', 'zu', 'sw']) {
    const p = join(APP, 'src', 'i18n', `${l}.json`);
    const d = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {};
    const falta = lista.filter((k) => !(k in d));
    saida[l] = falta;
    console.log(`${l}: faltam ${falta.length}`);
  }
  if (process.argv.includes('--json')) writeFileSync(join(APP, '..', 'i18n', 'v14_faltam.json'), JSON.stringify(saida, null, 1) + '\n');
}
