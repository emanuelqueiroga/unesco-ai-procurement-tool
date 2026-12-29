// Relatório dinâmico: montar(fatos, regras, conteúdo) escolhe os textos do banco, testa as condições, preenche os
// marcadores com números do motor e devolve capítulos → seções → blocos. Puro: a mesma entrada gera a mesma saída.
// O mesmo código monta qualquer desafio; o que muda entre eles está no banco de conteúdo e nos marcadores de cada um.
import { t } from '../textos';
import type { Fatos, Regras, ConteudoDesafio, ConteudoPais, ConteudoOpcao, Condicao, Bloco, SecaoModelo, CapituloModelo, ModeloRelatorio, IdDesafio, OpcaoFato, BlocoTexto, SecaoExtra } from './tipos';
import { ID, ORDEM as ORDEM_D, PILOTO_MINIMO, DEPENDENCIAS } from './regras';
import { frase } from './frases';
import { FONTES } from './conteudo/fontes';
import { ROT, MODULOS_CURSO, BLOCOS, RES, FIN, OBJETIVO, SENS } from './conteudo/rotulos';
import { CTX, IMP, ANX } from './conteudo/capitulos';
import { DESAFIOS_GOV_V016, DESAFIOS_LIT_V023 } from '../../domain/catalogo_v016.js';
import { frase as fraseX, type Extra } from './frases';
import { DESAFIOS } from './conteudo/desafios';
import { OPCOES } from './conteudo/opcoes';
import { PAISES } from './conteudo/paises/BRA';
import { CATEGORIAS } from '../../domain/catalogo_v016.js';
import { chaveOpcao } from '../custosV017';
import { LOC } from '../../domain';

export interface Fmt { /** moeda sem centavos e moeda abreviada por extenso (2,6 bilhões) */ m0?: (v: number) => string; ml?: (v: number) => string; m: (v: number) => string; mc: (v: number) => string; n: (v: number) => string; nc: (v: number) => string; pct: (v: number) => string }
export interface Opcoes { F: Fmt; modo?: 'rascunho' | 'final'; /** capítulos a montar (ids de regras.capitulos); ausente = todos os que já têm motor */ so?: string[] }
type Vars = Record<string, string>;

/* ------------------------------------------------------------------ utilidades */
/** preenche os marcadores depois da tradução; marcador sem valor fica visível (os testes recusam) */
export function preencher(txt: string, v: Vars): string { return t(txt).replace(/\{([\w.]+)\}/g, (m, k) => (k in v ? v[k] : m)); }
/** custo por unidade (por estudante, professor, escola): uma regra só em todo o relatório. Abaixo de R$ 100, com
 * centavos; a partir de R$ 100, sem centavos; abaixo de um centavo, null (quem chama troca a medida ou diz "menos de"). */
export function porUnidade(v: number, F: Fmt): string | null {
  if (!(v > 0)) return F.m(0);
  if (v < 0.01) return null;
  return v < 100 ? F.m(Math.round(v * 100) / 100) : (F.m0 || F.m)(Math.round(v));
}
const menosDeUmCentavo = (F: Fmt) => preencher(ROT.menosDe, { v: F.m(0.01) });
/** valor em dinheiro de um texto já formatado pelo motor ("R$ 1.008.010,84", "$1,008,010.84"); null se não for dinheiro */
export function lerMoeda(txt: string): number | null {
  const x = String(txt || '').replace(/[^\d.,-]/g, ''); if (!/\d/.test(x)) return null;
  const m = /[.,](\d{2})$/.exec(x), inteiro = (m ? x.slice(0, -3) : x).replace(/[.,]/g, '');
  const v = Number(inteiro + (m ? '.' + m[1] : '')); return Number.isFinite(v) ? v : null;
}
/** linhas do exemplo "como o custo é calculado": cada parte do custo, de modo que a soma seja o total da opção.
 * Formação: as partes do curso. Equipe: cada papel e os demais componentes da conta (curadoria, catálogo…).
 * O que a conta não detalha entra numa linha "Outros componentes", para a soma sempre fechar. */
function linhasExemplo(o: OpcaoFato, F: Fmt): string[][] {
  const tot = o.total || 0, linhas: string[][] = []; let soma = 0;
  const add = (rot: string, txt: string, v: number) => { linhas.push([rot, txt, F.m(v)]); soma = Math.round((soma + v) * 100) / 100; };
  if (o.formacao) for (const p of o.formacao.partes) add(t(p.rotulo), '', p.valor);
  else {
    for (const p of o.equipe) add(t(p.papel), preencher(FIN.papelTexto, { q: F.n(p.qtd), d: F.n(Math.round(p.dedicacao * 100)), m: F.n(p.meses) }), p.custo);
    // componentes da conta marcados pela classe, menos o agregado da equipe já detalhado acima
    const comps = o.conta.filter(c => /\((OpEx|CapEx|uso)\)\s*$/i.test(c.rotulo) && !(o.equipe.length && /^Equipe de referência|^Reference team/i.test(c.rotulo)))
      .map(c => ({ c, v: lerMoeda(c.valor) })).filter(x => x.v !== null) as { c: OpcaoFato['conta'][number]; v: number }[];
    const somaC = comps.reduce((n, x) => n + x.v, 0);
    if (comps.length && Math.abs(soma + somaC - tot) < 0.02) for (const x of comps) add(x.c.rotulo.replace(/\s*\((OpEx|CapEx|uso)\)\s*$/i, ''), x.c.texto, x.v);
  }
  const resto = Math.round((tot - soma) * 100) / 100;
  if (Math.abs(resto) >= 0.01) add(t(FIN.outrosComponentes), '', resto);
  // QA: o que se lê também soma o total. Valores arredondados na moeda (sem centavos, por exemplo) podem diferir
  // em uma unidade; a diferença vai para a maior linha (método dos maiores restos, como nos anexos)
  const vis = linhas.map(l => lerMoeda(l[2]) || 0), totVis = lerMoeda(F.m(tot));
  if (totVis !== null && linhas.length) {
    const dif = Math.round((totVis - vis.reduce((n, x) => n + x, 0)) * 100) / 100;
    if (Math.abs(dif) >= 0.005) { const i = vis.indexOf(Math.max(...vis)); linhas[i][2] = F.m(Math.round((vis[i] + dif) * 100) / 100); }
  }
  return linhas;
}
/** a primeira variante que o motor consegue preencher por inteiro (a última serve de reserva) */
function primeira(l: string[], v: Vars): string { for (const x of l) { const r = preencher(x, v); if (!/\{[\w.]+\}/.test(r)) return r; } return l.length ? preencherOu(l[l.length - 1], v, t(ROT.aDefinir)) : ''; }
/** preenche; se sobrar marcador (valor que o motor não tem, como horas de um curso sem preço), usa a alternativa */
function preencherOu(txt: string, v: Vars, alt: string): string { const r = preencher(txt, v); return /\{[\w.]+\}/.test(r) ? alt : r; }
/** Rodada 2 (R2): o passo de uma opção no cronograma do motor. Barra principal: elaboração (ou operação, quando não
 *  há elaboração); segunda barra: operação contínua até o fim do plano ou acompanhamento da equipe. */
export interface PassoRel { de: number; elabAte: number | null; ate: number; tipo: 'elaboracao' | 'operacao' | 'acompanhamento'; seg: { de: number; ate: number; tipo: 'operacao' | 'acompanhamento' } | null; excede: boolean }
export function passoOpcao(o: OpcaoFato, M: number): PassoRel {
  const de = Math.min(o.passo?.de ?? 1, M), ea = o.passo ? o.passo.elabAte : o.elaborar ? de + o.elaborar - 1 : null, elabAte = ea === null ? null : Math.min(ea, M);
  const operaDe = o.passo ? o.passo.operaDe : (o.continuo || o.uso > 0 ? de : null), excede = !!o.passo?.excede;
  if (elabAte === null) return { de, elabAte, ate: M, tipo: operaDe !== null || o.continuo ? 'operacao' : 'acompanhamento', seg: null, excede };
  if (operaDe !== null && operaDe <= M && M > elabAte) return { de, elabAte, ate: M, tipo: 'elaboracao', seg: { de: Math.max(operaDe, elabAte + 1), ate: M, tipo: 'operacao' }, excede };
  const acomp = Math.min(M, de - 1 + (o.meses || 0));
  return acomp > elabAte ? { de, elabAte, ate: acomp, tipo: 'elaboracao', seg: { de: elabAte + 1, ate: acomp, tipo: 'acompanhamento' }, excede } : { de, elabAte, ate: elabAte, tipo: 'elaboracao', seg: null, excede };
}
/** Prazo de uma opção, nos meses do cronograma (R2). */
function prazoOpcao(o: OpcaoFato, F: Fmt, M: number): string {
  const p = passoOpcao(o, M), v = { de: F.n(p.de), e: F.n(p.elabAte || 0), m: F.n(p.ate) };
  if (p.elabAte === null) return p.de === 1 && p.ate === M ? preencher(ANX.prazoContinuo, v) : preencher(p.tipo === 'operacao' ? ANX.prazoOpera : ANX.prazoAcomp, v);
  if (!p.seg) return preencher(ANX.prazoElab, v);
  return preencher(p.seg.tipo === 'operacao' ? ANX.prazoElabOpera : ANX.prazoElabAcomp, v);
}
/** "Quando" de um conjunto de opções de governança, pelo cronograma (R2). */
function quandoGov(ops: OpcaoFato[], fim: number, F: Fmt): string {
  if (!ops.length) return preencher(ROT.quandoContinuo, { fim: F.n(fim) });
  const ps = ops.map(o => passoOpcao(o, fim)), de = Math.min(...ps.map(p => p.de)), e = Math.max(0, ...ps.map(p => p.elabAte || 0)), ult = Math.max(...ps.map(p => p.ate));
  const opera = ps.some(p => p.tipo === 'operacao' || p.seg?.tipo === 'operacao');
  if (e && ult > e) return preencher(opera ? ROT.quandoElabAcomp : ROT.quandoElabSoAcomp, { de: F.n(de), e: F.n(e), fim: F.n(ult) });
  if (e) return preencher(ROT.quandoElab, { de: F.n(de), e: F.n(e) });
  return de === 1 ? preencher(ROT.quandoContinuo, { fim: F.n(ult) }) : preencher(ROT.quandoOpera, { de: F.n(de), fim: F.n(ult) });
}
/** Alcance de uma opção, lido da conta do motor: pessoas em tempo integral, turmas ou volume de dados (P2.4). */
function alcanceOpcao(o: OpcaoFato, F: Fmt): string | null {
  const pti = o.conta.find(x => x.rotulo === 'Pessoas em tempo integral');
  if (pti) return preencher(ANX.alcPessoas, { n: pti.valor });
  if (o.formacao) return preencher(ANX.alcTurmas, { pessoas: F.n(o.formacao.pessoas), turmas: F.n(o.formacao.turmas) });
  const tu = o.conta.map(x => /([\d.]+)\s*pessoas\s*÷\s*\d+\s*por turma\s*=\s*(\d+)\s*turmas?/.exec(x.texto)).find(Boolean);
  if (tu) return preencher(ANX.alcTurmas, { pessoas: tu[1], turmas: tu[2] });
  const tb = o.conta.map(x => /([\d.,]+)\s*TB/.exec(x.texto)).find(Boolean);
  if (tb) return preencher(ANX.alcTB, { tb: tb[1] });
  return null;
}
/** R12: data AAAA-MM-DD no formato do idioma (dia, mês e ano), sem mudar de dia por fuso. */
function dataIdioma(iso: string): string { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m) return iso || '—'; try { return new Intl.DateTimeFormat(String(LOC()), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(+m[1], +m[2] - 1, +m[3])); } catch { return iso; } }
const maiuscula = (s: string) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);
const minuscula = (s: string) => (s && !(s.length > 1 && s[1] === s[1].toLocaleUpperCase() && /[A-Z]/.test(s[1])) ? s.charAt(0).toLocaleLowerCase() + s.slice(1) : s);
function listaFrase(itens: string[]): string {
  if (itens.length <= 1) return itens.join('');
  try { return new Intl.ListFormat(String(LOC()), { style: 'long', type: 'conjunction' }).format(itens); } catch { return itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1]; }
}
const nomeCategoria = (cat: string) => { for (const fr of ['governanca', 'letramento']) { const c = (CATEGORIAS as any)[fr].find((x: any) => x.id === cat); if (c) return String(c.nome); } return cat; };
const rotuloCatalogo = (id: string) => { const [cat, k] = id.split('.'); for (const f of ['governanca', 'letramento']) { const c = (CATEGORIAS as any)[f].find((x: any) => x.id === cat); const o = c?.opcoes.find((x: string) => chaveOpcao(x) === k); if (o) return o as string; } return id; };

const NOMES_D: Record<string, string> = Object.fromEntries([...(DESAFIOS_GOV_V016 as any[]), ...(DESAFIOS_LIT_V023 as any[])].map(d => [d.id, d.t]));
export const nomeDesafio = (d: string) => t(NOMES_D[d] || d);

/* ------------------------------------------------------------------ condições */
/** fatos nomeados usados nas condições do banco de conteúdo */
const FATO: Record<string, (f: Fatos) => boolean> = {
  piloto: f => f.fases.length > 1,
  presencial: f => (f.opcoes.find(o => o.id === ID.curso)?.formacao?.presencial || 0) > 0,
  online: f => f.opcoes.find(o => o.id === ID.curso)?.formacao?.presencial === 0,
  diaMalUsado: f => !!f.formato?.diaMalUsado,
};
export function vale(c: Condicao | undefined, f: Fatos): boolean {
  if (!c) return true;
  const tem = new Set(f.opcoes.map(o => o.id).concat(f.respostas.jaExiste || []));
  const escolhida = (x: string) => f.opcoes.some(o => o.id === x);
  if (c.todas && !c.todas.every(escolhida)) return false;
  if (c.alguma && !c.alguma.some(escolhida)) return false;
  if (c.nenhuma && c.nenhuma.some(x => tem.has(x))) return false;
  if (c.pais && !c.pais.includes(f.pais.iso)) return false;
  if (c.fato && !(FATO[c.fato]?.(f))) return false;
  return true;
}
const filtra = <T>(l: { se?: Condicao; valor: T }[], f: Fatos) => l.filter(x => vale(x.se, f)).map(x => x.valor);

/* ------------------------------------------------------------------ marcadores de cada desafio (a unidade que explica o custo) */
function varsDesafio(d: IdDesafio, f: Fatos, F: Fmt): Vars & { unidade?: string; porUnidade?: string } {
  const v: Vars & { unidade?: string; porUnidade?: string } = {};
  const tot = f.porDesafio[d] || 0;
  v.totalDesafio = F.m(tot); v.turma = '25';
  if (d === 'A11') {
    const prof = f.escala.professores.v, cur = f.opcoes.find(o => o.id === ID.curso)?.formacao, form = f.opcoes.find(o => o.id === ID.formadores)?.formacao;
    const pessoas = cur?.pessoas ?? prof;
    if (pessoas) { v.professores = F.n(pessoas); v.professoresCurto = F.nc(pessoas); v.porProfessor = porUnidade(tot / pessoas, F) ?? menosDeUmCentavo(F); v.unidade = t('professor'); v.porUnidade = v.porProfessor; }
    if (cur) Object.assign(v, { horas: F.n(cur.horas), horasPres: F.n(cur.horasPresenciais), horasOnline: F.n(cur.horas - cur.horasPresenciais), dias: F.n(cur.dias) });
    if (form) Object.assign(v, { formadores: F.n(form.pessoas), horasFormadores: F.n(form.horas) });
    if (f.fases.length > 1) { const p = f.fases[0]; v.profPiloto = F.nc(p.pessoas || 0); }
  }
  if (d === 'A12' && f.escala.estudantes.v) { const e = f.escala.estudantes.v; Object.assign(v, { estudantes: F.n(e), porEstudante: porUnidade(tot / e, F) ?? menosDeUmCentavo(F), unidade: t('estudante') }); v.porUnidade = v.porEstudante; }
  if (d === 'A16' && f.escala.escolas.v) { const e = f.escala.escolas.v; Object.assign(v, { escolas: F.n(e), porEscola: porUnidade(tot / e, F) ?? menosDeUmCentavo(F), unidade: t('escola') }); v.porUnidade = v.porEscola; }
  return v;
}

/* ------------------------------------------------------------------ montagem */
class Montador {
  refs = new Map<string, number>(); avisos: string[] = [];
  constructor(public f: Fatos, public r: Regras, public o: Opcoes) {}
  get modo() { return this.o.modo || 'rascunho'; }
  /** numera as fontes pela ordem em que aparecem; devolve null se alguma não foi conferida e a versão é final */
  citar(ids: string[] = []): { refs: number[]; aviso: boolean } | null {
    const aviso = ids.some(i => !FONTES[i]?.conferida);
    if (aviso && this.modo === 'final') return null;
    return { refs: ids.filter(i => FONTES[i]).map(i => { if (!this.refs.has(i)) this.refs.set(i, this.refs.size + 1); return this.refs.get(i)!; }), aviso };
  }
  p(txt: string, v: Vars, fontes?: string[]): Bloco[] {
    const c = this.citar(fontes); if (!c) return [];
    const b: Bloco = c.aviso ? { k: 'dec', txt: preencher(txt, v), refs: c.refs, aviso: true } : { k: 'p', txt: preencher(txt, v), refs: c.refs };
    return c.aviso ? [b, { k: 'nota', txt: t(ROT.fonteAConferir) }] : [b];
  }
  blocoTexto(b: BlocoTexto, v: Vars): Bloco[] {
    if (!vale(b.se, this.f)) return [];
    switch (b.k) {
      case 'p': return this.p(b.txt, v, b.fontes);
      case 'dec': { const c = this.citar(b.fontes); return c ? [{ k: 'dec', titulo: b.titulo ? t(b.titulo) : undefined, txt: preencher(b.txt, v), refs: c.refs, aviso: c.aviso }] : []; }
      case 'antesDepois': return [{ k: 'antesDepois', antes: preencher(b.antes, v), depois: preencher(b.depois, v) }];
      case 'nota': return [{ k: 'nota', txt: preencher(b.txt, v) }];
      case 'tabela': { const ls = filtra(b.linhas, this.f).map(l => l.map(c => preencher(c, v))); return ls.length ? [{ k: 'tabela', cab: b.cab.map(c => t(c)), linhas: ls, larg: b.larg }] : []; }
    }
  }

  capituloDesafio(d: IdDesafio): CapituloModelo | null {
    const C = DESAFIOS[d]; if (!C) return null;
    const f = this.f, F = this.o.F, pais = PAISES[f.pais.iso] || null;
    const n = this.r.capitulos.indexOf(d);
    const minhas = f.opcoes.filter(o => o.desafio === d), comCusto = minhas.filter(o => !o.semCusto);
    const v: Vars = { pais: f.pais.nome, ...varsDesafio(d, f, F) } as Vars;
    if (pais) for (const x of pais.dados) v['d.' + x.id] = F.n(x.valor);
    // rodada 2 (R2): metas com o mês do cronograma
    const inv = f.opcoes.find(o => o.id === ID.inventario); if (inv) { const p = passoOpcao(inv, f.mesesGov); if (p.elabAte) v['mes.inventario'] = F.n(p.elabAte); }
    const secoes: { id: string; titulo: string; chamada?: string; blocos: Bloco[] }[] = [];
    const sec = (id: string, titulo: string, blocos: Bloco[], chamada?: string) => { if (blocos.length) secoes.push({ id, titulo: t(titulo), chamada: chamada ? preencher(chamada, v) : undefined, blocos }); };

    // abertura em 5W2H (sem número)
    const op = (id: string) => OPCOES[id];
    const oque = comCusto.filter(o => op(o.id)?.resumo).map(o => preencherOu(op(o.id).resumo!, v, minuscula(t(o.rotulo))));
    const porQue = pais?.porQue?.[d] ? this.p(pais.porQue[d]!.txt, v, pais.porQue[d]!.fontes)[0] as any : null;
    const quando = d.startsWith('G') ? quandoGov(comCusto, f.mesesGov, F) : f.fases.length > 1 ? preencher(d === 'A11' ? ROT.quandoPiloto : ROT.quandoPilotoAlcance, { de: String(f.fases[0].de), ate: String(f.fases[0].ate), fim: String(f.fases[f.fases.length - 1].ate) })
      : preencher(ROT.quandoSemPiloto, { fim: String(d.startsWith('A') ? f.mesesLit : f.mesesGov) });
    const quanto = comCusto.length ? (v.porUnidade ? preencher(ROT.quantoUnidade, { total: v.totalDesafio, porUnidade: v.porUnidade, unidade: (v as any).unidade }) : preencher(ROT.quantoSo, { total: v.totalDesafio })) : t(ROT.aDefinir);
    const resp5 = [porQue ? porQue.txt : preencher(C.porQue, v), oque.length ? maiuscula(listaFrase(oque)) + '.' : t(ROT.aDefinir), preencher(C.onde, v),
      primeira(filtra(C.quem, f), v), quando, primeira(filtra(C.como, f), v), quanto];
    const abertura: Bloco[] = [{ k: 'dec', titulo: t(ROT.ideiaCentral), txt: preencher(C.ideiaCentral, v) },
      { k: 'q5', itens: ROT.q5.map(([p, en], i) => ({ p: t(p), en, txt: resp5[i] || t(ROT.aDefinir), refs: i === 0 && porQue ? porQue.refs : undefined })) }];
    if (C.estado === 'rascunho') abertura.unshift({ k: 'rascunho', txt: t(ROT.rascunho) });
    sec('abertura', '', abertura);

    sec('oQueE', ROT.oQueE, C.oQueE.flatMap(x => this.p(x, v, C.fontesOQueE)));
    sec('porQueImporta', ROT.porQueImporta, C.porQueImporta.flatMap(x => this.p(x, v)));
    // situação do país: o conteúdo do país, ou só dados calculados e o que levantar
    const sit = pais?.situacao?.[d];
    if (sit) {
      const bl: Bloco[] = [];
      if (sit.grafico) { const it = sit.grafico.itens.map(x => ({ x: pais!.dados.find(y => y.id === x.dado)!, forte: x.forte })).filter(x => x.x); const c = this.citar([...new Set(it.map(x => x.x.fonte))]);
        if (c) bl.push({ k: 'rotulo', txt: t(sit.grafico.titulo) }, { k: 'barras', max: 100, itens: it.map(x => ({ rotulo: t(x.x.texto), valor: x.x.valor, txt: F.n(x.x.valor), forte: x.forte })) }); }
      for (const x of sit.textos) bl.push(...this.p(x.txt, v, x.fontes));
      sec('situacao', ROT.situacao, bl, sit.chamada || C.chamadas.situacao);
    } else {
      const esc = d === 'A11' ? f.escala.professores : d === 'A12' ? f.escala.estudantes : d === 'A16' ? f.escala.escolas : null;
      const dados = esc?.v ? [[t(d === 'A11' ? 'Professores' : d === 'A12' ? 'Estudantes' : 'Escolas'), F.n(esc.v), esc.fonte || '']] : [];
      sec('situacao', ROT.situacao, [...(dados.length ? [{ k: 'tabela', cab: [t(ROT.dadosCalculados), '', ''], linhas: dados } as Bloco] : []), { k: 'p', txt: t(ROT.aLevantar) }, { k: 'lista', itens: C.aLevantar.map(x => t(x)) }], C.chamadas.situacao);
    }
    if (!comCusto.length) {
      sec('propoe', ROT.propoe, [{ k: 'dec', txt: t(ROT.nenhumaOpcao) }]);
      return this.fechar(d, C, n, secoes, v);
    }
    sec('propoe', ROT.propoe, [{ k: 'tabela', cab: ROT.tabPropoe.map(x => t(x)), larg: ['34%', '42%', '24%'], linhas: comCusto.map(o => [t(o.rotulo), op(o.id) ? preencherOu(op(o.id).mudaNaPratica, v, t(ROT.aDefinir)) : t(ROT.aDefinir), o.frente === 'governanca' ? this.alcanceCurto(o) : op(o.id)?.tamanho ? preencherOu(op(o.id).tamanho!, v, '—') : this.tamanhoEquipe(o)]) }]);
    const passos = filtra(C.passos, f);
    sec('comoFazer', ROT.comoFazer, passos.length ? [{ k: 'passos', itens: passos.map(p => ({ acao: preencher(p.acao, v), detalhe: preencher(p.detalhe, v), responsavel: p.responsavel ? preencher(ROT.responsavel, { r: t(p.responsavel) }) : undefined, produto: preencher(ROT.produto, { p: t(p.produto) }) })) }] : [], C.chamadas.comoFazer);
    sec('quantoCusta', ROT.quantoCusta, this.quantoCusta(comCusto, v), C.chamadas.quantoCusta);
    const riscos = filtra(C.riscos, f).slice(0, 4);
    sec('riscos', ROT.riscos, riscos.length ? [{ k: 'tabela', cab: ROT.tabRiscos.map(x => t(x)), larg: ['38%', '62%'], linhas: riscos.map(x => [t(x.se), t(x.fazer)]) }] : []);
    const ind = filtra(C.indicadores, f);
    if (ind.length) { const cab = ROT.tabMedir.map(x => t(x)); if (f.fases.length > 1 && d.startsWith('A')) cab[3] = t(ROT.tabMedirPiloto);
      sec('comoMedir', ROT.comoMedir, [{ k: 'tabela', cab, larg: ['20%', '35%', '15%', '30%'], linhas: ind.map(i => [t(i.nome), t(i.como), i.partida ? preencher(i.partida, v) : t(ROT.aDefinir), i.meta ? preencherOu(i.meta, v, t(ROT.aDefinir)) : t(ROT.aDefinir)]) },
        ...(ind.some(i => i.propostaDaFerramenta) ? [{ k: 'nota', txt: t(f.fases.length > 1 ? ROT.notaMetas : ROT.notaMetasSemFases) } as Bloco] : [])], C.chamadas.comoMedir); }
    // experiência de outro país: a primeira que servir, com fontes conferidas e de país diferente do caso
    const exp = filtra(C.experiencias, f).find(x => x.pais !== f.pais.iso && x.fontes.every(id => FONTES[id]?.conferida));
    if (exp) {
      const vx: Vars = { ...v }; for (const [k, val] of Object.entries(exp.dados || {})) vx['x.' + k] = F.n(val);
      if (exp.dados?.professores && f.escala.professores.v) vx['x.vezes'] = F.n(Math.round(f.escala.professores.v / exp.dados.professores));
      const c = this.citar(exp.fontes)!;
      sec('experiencia', ROT.experiencia, [{ k: 'p', txt: t(exp.nome) + '. ' + preencher(exp.fato, vx), refs: c.refs },
        ...(exp.tabela ? [{ k: 'tabela', cab: exp.tabela.cab.map(x => t(x)), linhas: exp.tabela.linhas.map(l => l.map(x => t(x))), num: true, larg: ['56%', '16%', '28%'] } as Bloco] : []),
        { k: 'p', txt: t(ROT.experienciaLicao) + ' ' + preencher(exp.licao, vx) }]);
    }
    // o que ficou de fora: uma frase com as não escolhidas e até duas ausências em destaque (texto de semEla)
    const fora = f.naoEscolhidas.filter(x => desafioDe(x) === d);
    if (fora.length) {
      const dest = (this.r.faltas[d] || []).filter(x => fora.includes(x));
      const porCat = new Map<string, string[]>(); for (const x of fora) { const c = x.split('.')[0]; porCat.set(c, [...(porCat.get(c) || []), minuscula(t(rotuloCatalogo(x)))]); }
      const bl: Bloco[] = [{ k: 'p', txt: t(ROT.deForaIntro) }, { k: 'lista', itens: [...porCat.entries()].map(([c, ops]) => t(nomeCategoria(c)) + ': ' + listaFrase(ops) + '.') }];
      if (dest.length) bl.push({ k: 'p', txt: t(ROT.deForaDestaque) }, { k: 'lista', itens: dest.map(x => t(rotuloCatalogo(x)) + ': ' + (OPCOES[x] ? minuscula(preencher(OPCOES[x].semEla, v)) : t(ROT.aDefinir))) });
      sec('deFora', ROT.deFora, bl);
    }
    // blocos próprios do desafio, cada um no seu lugar da sequência
    for (const b of C.blocoProprio || []) { const x = this.blocoProprio(b, v); if (!x || !x.blocos.length) continue;
      let an = BLOCO_APOS[b], i = secoes.findIndex(s => s.id === an); while (i < 0 && BLOCO_APOS[an]) { an = BLOCO_APOS[an]; i = secoes.findIndex(s => s.id === an); }
      secoes.splice(i < 0 ? secoes.length : i + 1, 0, { id: b, titulo: t(x.titulo), chamada: C.chamadas[b] ? preencher(C.chamadas[b] as string, v) : undefined, blocos: x.blocos }); }
    // seções extras do desafio, cada uma depois da sua âncora
    for (const ex of filtra(C.extras || [], f) as SecaoExtra[]) {
      const blocos = ex.blocos.flatMap(b => this.blocoTexto(b, v)); if (!blocos.length) continue;
      const i = secoes.findIndex(s => s.id === ex.apos), novo = { id: ex.id, titulo: t(ex.titulo), chamada: ex.chamada ? preencher(ex.chamada, v) : undefined, blocos };
      secoes.splice(i < 0 ? secoes.length : i + 1, 0, novo);
    }
    // extras encadeados (âncora em outro extra) podem ter entrado antes da âncora: reordena uma vez
    return this.fechar(d, C, n, secoes, v);
  }

  fechar(d: IdDesafio, C: ConteudoDesafio, n: number, secoes: { id: string; titulo: string; chamada?: string; blocos: Bloco[] }[], v: Vars): CapituloModelo {
    void v; let k = 0;
    const out: SecaoModelo[] = secoes.map(s => ({ id: s.id, n: s.id === 'abertura' ? '' : n + '.' + (++k), titulo: s.titulo, chamada: s.chamada || (s.id === 'abertura' ? t(C.nome) : s.titulo), blocos: s.blocos }));
    return { id: d, n, kicker: preencher(ROT.capitulo, { n: String(n) }), titulo: t(C.nome), perguntas: C.perguntasAbertura.map(x => t(x)), secoes: out, estado: C.estado };
  }

  /* -------------------------------------------- dados usados pelas frases do sumário e das finanças */
  extra(): Extra {
    const f = this.f, tot = f.total || 0, ds = f.desafios.filter(d => (f.porDesafio[d] || 0) > 0);
    const maior = ds.slice().sort((a, b) => (f.porDesafio[b] || 0) - (f.porDesafio[a] || 0))[0];
    const comC = f.opcoes.filter(o => o.grau === 'C').reduce((n, o) => n + (o.total || 0), 0), soma = f.opcoes.reduce((n, o) => n + (o.total || 0), 0);
    const pais = PAISES[f.pais.iso], of = pais?.dados.find(x => x.id === 'escolasCenso')?.valor ?? null, est = f.escala.escolas.v || 0;
    const piloto = f.fases.length > 1 ? f.fases[0].valor : null;
    return { maiorPct: maior && tot ? (f.porDesafio[maior] || 0) / tot : 0, nDesafios: ds.length, ano1: f.porAno[0]?.valor || 0, ano2: f.porAno.length > 1 && Math.max(f.mesesGov, f.mesesLit) > 12 ? f.porAno[1].valor : null,
      pctC: soma ? comC / soma : 0, cobrePiloto: f.disponivel !== null && piloto !== null && f.disponivel >= f.porFrente.governanca + piloto,
      escolasEstimadas: f.escala.escolas.origem === 'referencia', apoioEscolas: f.opcoes.some(o => o.id === ID.apoio), escolasOficial: of, difEscolas: of && est ? Math.abs(of - est) / est : 0 };
  }
  maiorDesafio(): IdDesafio | null { const f = this.f; return f.desafios.filter(d => (f.porDesafio[d] || 0) > 0).sort((a, b) => (f.porDesafio[b] || 0) - (f.porDesafio[a] || 0))[0] || null; }
  vComuns(): Vars {
    const f = this.f, F = this.o.F, x = this.extra(), m = this.maiorDesafio(), tot = f.total || 0;
    const meses = Math.max(f.mesesGov, f.mesesLit), dis = f.disponivel;
    // P1.3: só escolhas do gestor (execução sem taxa, formato, escala, retirar uma opção que não é pré-requisito); nunca salários
    const reducoes = [...f.sensibilidade.filter(z => z.tipo === 'escolha' && z.delta < 0).map(z => ({ r: this.rotuloSens(z), d: z.delta })),
      ...f.cortes.map(c => ({ r: preencher(SENS.retirar, { o: minuscula(t(c.rotulo)) }), d: c.delta, id: c.id }))].sort((a, b) => a.d - b.d).slice(0, 3);
    // R3: o que se perde ao adiar cada opção sugerida
    const perdas = reducoes.filter((x: any) => x.id && OPCOES[x.id]?.mudaNaPratica).map((x: any) => preencher(SENS.perda, { o: t(rotuloCatalogo(x.id)), muda: minuscula(t(OPCOES[x.id].mudaNaPratica as string)).replace(/\.$/, '') }));
    return { total: F.m(tot), totalC: F.mc(tot), totalL: (F.ml || F.mc)(tot), meses: String(meses), n: String(f.faltam), desafio: m ? nomeDesafio(m) : '', pct: F.pct(Math.round(x.maiorPct * 100)), nd: String(x.nDesafios),
      x: x.ano2 !== null && x.ano1 ? F.n(Math.round(x.ano2 / x.ano1 * 10) / 10) : '', novo: f.novo !== null ? F.m(f.novo) : '', coberto: F.m(f.coberto),
      falta: dis !== null ? F.m(Math.max(0, tot - dis)) : '', reducoes: listaFrase(reducoes.map(x => x.r + ' (' + F.mc(-x.d) + ')')), perdas: perdas.length ? ' ' + t(SENS.perdasIntro) + ' ' + perdas.join(' ') : '', escolas: F.n(f.escala.escolas.v || 0), oficial: x.escolasOficial !== null ? F.n(x.escolasOficial) : '' };
  }
  rotuloSens(z: Fatos['sensibilidade'][number]): string { const F = this.o.F; return preencher(z.rotulo, Object.fromEntries(Object.entries(z.vars || {}).map(([k, x]) => [k, F.n(x)]))); }
  fraseB(cod: string, v: Vars, dec = false): Bloco[] {
    const fr = fraseX(cod, this.f, this.extra()); if (!fr) return [];
    return [dec || fr.titulo ? { k: 'dec', titulo: fr.titulo ? t(fr.titulo) : undefined, txt: preencher(fr.txt as string, v) } : { k: 'p', txt: preencher(fr.txt as string, v) }];
  }

  /* -------------------------------------------- sumário executivo (5W2H) */
  capituloResumo(): CapituloModelo {
    const f = this.f, F = this.o.F, v = this.vComuns(), pais = PAISES[f.pais.iso] || null, tot = f.total || 0;
    if (pais) for (const x of pais.dados) v['d.' + x.id] = x.formato === 'compacto' ? F.nc(x.valor) : F.n(x.valor);
    const gov = f.desafios.filter(d => d.startsWith('G')), lit = f.desafios.filter(d => d.startsWith('A'));
    const objetivo = preencher(RES.objetivo, { lista: listaFrase([...new Set(f.desafios.map(d => t(OBJETIVO[d] || OBJETIVO.G)))]) });
    const titulo = preencher((fraseX('F1', f, this.extra())?.txt) as string, { ...v, total: v.totalL, objetivo });
    const secoes: { id: string; titulo: string; chamada?: string; blocos: Bloco[] }[] = [];
    const sec = (id: string, ti: string, blocos: Bloco[], chamada?: string) => { if (blocos.length) secoes.push({ id, titulo: ti ? t(ti) : '', chamada: chamada ? t(chamada) : undefined, blocos }); };
    // 5W2H
    const m = this.maiorDesafio();
    const pq = m && pais?.porQue?.[m] ? this.p(pais.porQue[m]!.txt, v, pais.porQue[m]!.fontes)[0]
      : m && DESAFIOS[m] ? { k: 'p', txt: preencher(DESAFIOS[m]!.porQue, v) } as Bloco : { k: 'p', txt: t(RES.aDefinirB) } as Bloco;
    const vias = new Set(f.opcoes.filter(o => !o.semCusto).map(o => o.via));
    if (vias.has('parceria') && vias.has('equipe')) { vias.delete('equipe'); vias.delete('parceria'); vias.add('parceriaEquipe' as any); }
    const executores = [...vias].map(x => t(RES.executores[x]));
    const execTxt = minuscula(executores.join('; ')); // R14: minúscula depois de dois-pontos
    const coord = f.coordenacao || t(RES.aDefinirB);
    const inicio = f.inicio ? this.mesAno(f.inicio) : t(RES.aDefinirB);
    const quando = f.fases.length ? preencher(RES.quandoFases, { fases: maiuscula(listaFrase(f.fases.map(x => preencher(RES.fase, { nome: t(x.nome).toLocaleLowerCase(), ate: String(x.ate) })))), inicio }) : quandoGov(f.opcoes.filter(o => o.frente === 'governanca' && !o.semCusto), f.mesesGov, F) + ' ' + preencher(RES.quandoFases, { fases: '', inicio }).replace(/^\.\s*/, '');
    const tipos = [...new Set(f.opcoes.filter(o => !o.semCusto).map(o => o.via))];
    const como = f.fases.length > 1 ? t(RES.comoPiloto) : tipos.map(x => t(RES.comoTipo[x])).join(' ');
    const q = [(pq as any).txt, (f.desafios.length === 1 ? preencher(RES.oQueUm, { d: nomeDesafio(f.desafios[0]) }) : !lit.length ? preencher(RES.oQueSoGov, { n: String(gov.length) }) : !gov.length ? preencher(RES.oQueSoLit, { n: String(lit.length) }) : preencher(RES.oQueResumo, { n: String(f.desafios.length), gov: String(gov.length), lit: String(lit.length) })),
      preencher(RES.ondeTxt, { estudantes: F.n(f.escala.estudantes.v || 0), professores: F.n(f.escala.professores.v || 0) }),
      preencher(RES.quemTxt, { coord, executores: execTxt }), quando, como,
      preencher(RES.quantoTxt, { total: v.totalL, f2: fraseX('F2', f, this.extra()) ? preencher(fraseX('F2', f, this.extra())!.txt as string, v) : '' }).trim()];
    const k4: { valor: string; txt: string; falta?: boolean }[] = [{ valor: v.totalC, txt: preencher(RES.k4Total, { meses: v.meses }) }];
    const piloto = f.fases.length > 1 ? f.fases[0] : null;
    if (piloto && gov.length) k4.push({ valor: F.mc(f.porFrente.governanca + piloto.valor), txt: t(RES.k4Piloto) });
    k4.push(f.novo !== null ? { valor: F.mc(f.novo), txt: t(RES.k4Novo) } : { valor: t(RES.k4NovoFalta), txt: t(RES.k4NovoTxt), falta: true });
    if (f.desafios.includes('A11') && f.escala.professores.v) k4.push({ valor: F.nc(f.escala.professores.v), txt: t(RES.k4Prof) }); else k4.push({ valor: String(f.desafios.length), txt: t(RES.k4Desafios) });
    const opc = this.opcoesDecisao();
    // uma opção só (ou nada a separar): pedir a aprovação dela, com a condição da coordenação
    const comC = f.opcoes.filter(o => !o.semCusto && (o.total || 0) > 0);
    const decTxt = opc.length > 1 ? preencher(RES.decisaoTxt, { opcoes: opc.map(o => o.titulo.toLocaleLowerCase()).join(', ' + t(RES.ou) + ' ') })
      : preencher(RES.decisaoUma, { o: comC.length === 1 ? minuscula(t(comC[0].rotulo)) : t(RES.oPlano), v: F.m(tot) }) + (f.coordenacao ? '' : ' ' + t(RES.condCoord));
    const abertura: Bloco[] = [{ k: 'rascunho', txt: t(ROT.rascunho) }, { k: 'q5', itens: ROT.q5.map(([p, en], i) => ({ p: t(p), en, txt: q[i] || t(ROT.aDefinir), refs: i === 0 ? (pq as any).refs : undefined })) }, { k: 'k4', itens: k4.slice(0, 4) },
      { k: 'dec', titulo: t(RES.decisaoPedida), txt: decTxt }];
    // P1.7: o que falta e de que o plano depende, até três avisos, com a página do detalhe
    if (this.r.alertas.length) { const rot = (id: string) => t(rotuloCatalogo(id));
      abertura.push({ k: 'alertas', titulo: t(RES.alertasTitulo), itens: this.r.alertas.slice(0, 3).map(id => { const d = this.r.deps.find(x => x.id === id)!;
        return { txt: preencher(RES.alertaLinha, { antes: rot(d.antes), depois: listaFrase(d.depois.map(x => minuscula(rot(x)))) }), cap: 'implementacao', secao: 'antes' }; }) }); }
    sec('abertura', '', abertura);
    // S.1 por que agir
    // P1.5: a resposta do usuário abre a seção e os dados do país vêm depois (responder só acrescenta)
    const pqb: Bloco[] = [...(f.respostas.problema ? [{ k: 'dec', titulo: t(CTX.problema) + '.', txt: f.respostas.problema } as Bloco, { k: 'nota', txt: t(CTX.problemaFonte) } as Bloco] : []),
      ...(pais?.resumo ? pais.resumo.porQue.flatMap(x => this.p(x.txt, v, x.fontes)) : f.desafios.slice(0, 3).flatMap(d => DESAFIOS[d] ? [{ k: 'p', txt: preencher(DESAFIOS[d]!.porQueImporta[0], v) } as Bloco] : []))];
    sec('porQue', RES.porQueAgir, pqb, RES.chamadaPorQue);
    // S.2 o que o plano faz
    const entrega = (d: IdDesafio) => { const ops = f.opcoes.filter(o => o.desafio === d && !o.semCusto); return ops.length ? maiuscula(listaFrase(ops.map(o => OPCOES[o.id]?.resumo ? preencherOu(OPCOES[o.id].resumo!, this.varsDe(d), minuscula(t(o.rotulo))) : minuscula(t(o.rotulo))))) : t(ROT.aDefinir); };
    sec('oQueFaz', RES.oQueFaz, [{ k: 'p', txt: f.desafios.length === 1 ? t(RES.oQueFazIntroUm) : preencher(RES.oQueFazIntro, { n: String(f.desafios.length) }) }, { k: 'tabela', cab: RES.tabOQue.map(x => t(x)), larg: ['38%', '62%'], linhas: f.desafios.map(d => [nomeDesafio(d), entrega(d)]) }]);
    // S.3 onde, S.4 quem, S.5 quando
    const onde: Bloco[] = [];
    if (pais?.resumo?.onde) onde.push(...this.p(pais.resumo.onde.txt, v, pais.resumo.onde.fontes));
    onde.push({ k: 'p', txt: preencher(RES.ondeTxt, { estudantes: F.n(f.escala.estudantes.v || 0), professores: F.n(f.escala.professores.v || 0) }) + ' ' + preencher(RES.ondeEscolas, { escolas: F.n(f.escala.escolas.v || 0) }) }, ...this.fraseB('F7', v, true));
    sec('onde', RES.onde, onde, RES.chamadaOnde);
    sec('quem', RES.quem, [{ k: 'tabela', cab: RES.tabQuem.map(x => t(x)), larg: ['18%', '47%', '35%'], linhas: (f.fases.length > 1 ? RES.quemLinhas : RES.quemLinhasSemFases).map(l => l.map(x => preencher(x, { coord, executores: x.includes('{executores}') ? maiuscula(execTxt) : execTxt }))) }]); // célula de tabela começa com maiúscula (P3.7)
    const meses = Math.max(f.mesesGov, f.mesesLit), gantt: { rotulo: string; de: number; ate: number; forte?: boolean; marco?: string; depois?: { de: number; ate: number } }[] = [];
    // P2.1: uma linha por desafio de governança (barra escura: elaboração; clara: acompanhamento)
    const crono = this.cronograma();
    for (const d of f.desafios.filter(x => x.startsWith('G'))) {
      const l = crono.filter(x => x.o.desafio === d); if (!l.length) continue;
      const de = Math.min(...l.map(x => x.de)), ea = Math.max(0, ...l.map(x => x.elabAte || 0)), ate = Math.max(...l.map(x => x.ate));
      gantt.push(ea ? { rotulo: nomeDesafio(d), de, ate: ea, forte: true, depois: ate > ea ? { de: ea + 1, ate } : undefined } : { rotulo: nomeDesafio(d), de, ate });
    }
    f.fases.forEach((x, i) => gantt.push({ rotulo: preencher(RES.faseRot, { nome: t(x.nome), alc: String(x.alcance) }), de: x.de, ate: x.ate, forte: true, marco: i < f.fases.length - 1 ? preencher(RES.decisao, { n: String(i + 1) }) : undefined }));
    sec('quando', RES.quando, [...(f.fases.length > 1 ? [{ k: 'p', txt: t(RES.quandoTxt) } as Bloco] : []), ...(gantt.length ? [{ k: 'gantt', meses, linhas: gantt } as Bloco] : []), { k: 'nota', txt: t(RES.quandoNota) + (crono.length ? ' ' + t(IMP.legendaCrono) : '') },
      ...(this.r.mostraSequencia ? [{ k: 'p', txt: preencher(RES.recomendado, { rec: String(this.r.recomendado), calc: String(this.r.calculado) }) } as Bloco] : [])]);
    // S.6 como, S.7 quanto, S.8 riscos e opções
    sec('como', RES.como, tipos.map(x => ({ k: 'p', txt: t(RES.comoTipo[x]) } as Bloco)).concat(f.fases.length > 1 ? [{ k: 'p', txt: t(RES.comoPiloto) }] : []), RES.chamadaComo);
    const linhasQ: string[][] = [];
    if (f.fases.length) linhasQ.push([t(RES.educacao), ...f.fases.map(x => F.m(x.valor)), F.m(f.porFrente.letramento)]);
    if (gov.length) linhasQ.push([preencher(RES.govMeses, { meses: String(f.mesesGov) }), ...f.fases.map(() => ''), F.m(f.porFrente.governanca)]);
    const quanto: Bloco[] = [{ k: 'tabela', num: true, cab: [t(RES.tabQuanto[0]), ...f.fases.map(x => t(x.nome)), t(RES.tabQuanto[1])], linhas: linhasQ, total: [t(RES.total), ...f.fases.map(() => ''), F.m(tot)] }];
    // custo por estudante; abaixo de um centavo, a medida passa a ser por escola (a mesma regra das finanças)
    if (f.escala.estudantes.v && tot > 0) { const pe = porUnidade(tot / f.escala.estudantes.v, F), pesc = f.escala.escolas.v ? porUnidade(tot / f.escala.escolas.v, F) : null;
      quanto.push({ k: 'p', txt: pe !== null ? preencher(RES.porEstudante, { v: pe }) : pesc !== null ? preencher(RES.porEscola, { v: pesc }) : preencher(RES.porEstudante, { v: menosDeUmCentavo(F) }) }); }
    quanto.push(...this.fraseB('F3', v), ...this.fraseB('F4', v, true), ...this.fraseB('F5', v));
    sec('quanto', RES.quanto, quanto);
    sec('riscosOpcoes', RES.riscosOpcoes, [{ k: 'tabela', cab: RES.riscosTab.map(x => t(x)), larg: ['42%', '58%'], linhas: (f.fases.length > 1 ? RES.riscos : RES.riscosSemFases).map(l => l.map(x => t(x))) }, { k: 'opcoes', itens: opc }]);
    let k = 0;
    return { id: 'resumo', n: null, simples: true, kicker: t(RES.kicker), titulo, perguntas: [], estado: 'rascunho',
      secoes: secoes.map(s => ({ id: s.id, n: s.id === 'abertura' ? '' : 'S.' + (++k), titulo: s.titulo, chamada: s.chamada || s.titulo || titulo, blocos: s.blocos })) };
  }
  varsDe(d: IdDesafio): Vars { return { pais: this.f.pais.nome, ...varsDesafio(d, this.f, this.o.F) } as Vars; }
  /** Mês n do plano (1 = início) em forma curta, com o ano; vazio sem data de início. */
  mesCurto(n: number): string {
    if (!this.f.inicio) return ''; const [a, m] = this.f.inicio.split('-').map(Number);
    try { return new Intl.DateTimeFormat(String(LOC()), { month: 'short', year: 'numeric' }).format(new Date(a, (m || 1) - 1 + n - 1, 1)); } catch { return ''; }
  }
  /** Intervalo de meses do plano, com mês e ano quando há data de início. */
  intervalo(de: number, ate: number): string {
    const base = de === ate ? preencher(IMP.mesUm, { de: String(de) }) : preencher(IMP.meses, { de: String(de), ate: String(ate) });
    return this.f.inicio ? base + ' (' + (de === ate ? this.mesCurto(de) : this.mesCurto(de) + ' – ' + this.mesCurto(ate)) + ')' : base;
  }
  /** P2.1 e rodada 2: cronograma de cada opção de governança, o mesmo que o motor usa para cobrar a operação contínua. */
  cronograma(): ({ o: OpcaoFato } & PassoRel)[] {
    const f = this.f, M = f.mesesGov || Math.max(0, ...f.opcoes.map(o => o.meses || 0));
    const ops = f.opcoes.filter(o => o.frente === 'governanca' && !o.semCusto && o.total !== null), ordemD = (o: OpcaoFato) => ORDEM_D.indexOf(o.desafio);
    return ops.map(o => ({ o, ...passoOpcao(o, M) })).sort((a, b) => a.de - b.de || ordemD(a.o) - ordemD(b.o));
  }
  mesAno(iso: string): string { const [a, m] = iso.split('-').map(Number); try { return new Intl.DateTimeFormat(String(LOC()), { month: 'long', year: 'numeric' }).format(new Date(a, (m || 1) - 1, 1)); } catch { return iso; } }
  /** opções de decisão, no máximo três, na ordem da especificação */
  opcoesDecisao(): { titulo: string; valor: string; txt: string }[] {
    const f = this.f, F = this.o.F, gov = f.desafios.some(d => d.startsWith('G')), piloto = f.fases.length > 1 ? f.fases[0] : null, out: { titulo: string; valor: string; txt: string }[] = [];
    const O = RES.opcoes, mk = (k: string, valor: number, vars: Vars) => out.push({ titulo: t(O[k][0]), valor: F.mc(valor), txt: preencher(O[k][1], vars) });
    // R15: com uma só opção, "Autorizar tudo" repete a decisão pedida
    if (f.opcoes.filter(o => !o.semCusto && o.total !== null).length > 1) mk(f.fases.length > 1 ? 'tudo' : 'tudoSemFases', f.total || 0, { meses: String(Math.max(f.mesesGov, f.mesesLit)) });
    if (piloto && gov) mk('govPiloto', f.porFrente.governanca + piloto.valor, { m: String(piloto.ate) });
    const cur = f.opcoes.find(o => o.id === ID.curso)?.formacao, red = f.sensibilidade.find(x => x.id === 'presencial-10');
    if (cur && red && red.delta < 0) mk('formato', red.total, { de: F.n(cur.presencial), para: F.n(cur.presencial - 10) });
    if (piloto && !gov) mk('piloto', piloto.valor, { m: String(piloto.ate) });
    // P1.4: sem piloto, começar pelo que destrava o resto (os pré-requisitos escolhidos), com os custos adicionais deles,
    // como em "Autorizar tudo"; a nomeação da coordenação entra como condição sem custo
    if (!piloto && f.primeiroPasso) mk('destrava', f.primeiroPasso.total, { lista: listaFrase(f.primeiroPasso.opcoes.map(id => minuscula(t(f.opcoes.find(o => o.id === id)!.rotulo)))) });
    return out.slice(0, 3);
  }

  /* -------------------------------------------- capítulo de administração e finanças */
  capituloFinancas(): CapituloModelo {
    const f = this.f, F = this.o.F, v = this.vComuns(), tot = f.total || 0, n = this.r.capitulos.indexOf('financas');
    const secoes: { id: string; titulo: string; chamada?: string; blocos: Bloco[] }[] = [];
    const sec = (id: string, ti: string, blocos: Bloco[], chamada?: string) => { if (blocos.length) secoes.push({ id, titulo: t(ti), chamada: chamada ? t(chamada) : undefined, blocos }); };
    const adicTot = f.adicionais.reduce((a, x) => a + x.total, 0);
    const barras = f.desafios.filter(d => f.desafios.includes(d)).map(d => ({ rotulo: nomeDesafio(d), valor: f.porDesafio[d] || 0, txt: F.mc(f.porDesafio[d] || 0) })).sort((a, b) => b.valor - a.valor);
    if (adicTot) barras.push({ rotulo: t(FIN.adicionais), valor: adicTot, txt: F.mc(adicTot) });
    if (barras[0]) (barras[0] as any).forte = true;
    sec('resumoFin', FIN.resumo, [{ k: 'p', txt: preencher(FIN.resumoTxt, v) + ' ' + (fraseX('F2', f, this.extra()) ? preencher(fraseX('F2', f, this.extra())!.txt as string, v) : '') },
      { k: 'rotulo', txt: t(FIN.porDesafio) }, { k: 'barras', itens: barras },
      { k: 'rotulo', txt: t(FIN.porPeriodo) }, this.tabelaPeriodo(),
      ...this.fraseB('F3', v)], FIN.chamada1);
    // para ter uma medida
    const k4: { valor: string; txt: string }[] = [];
    const prof = f.opcoes.find(o => o.id === ID.curso)?.formacao?.pessoas || f.escala.professores.v;
    if (f.desafios.includes('A11') && prof) k4.push({ valor: porUnidade((f.porDesafio.A11 || 0) / prof, F) ?? menosDeUmCentavo(F), txt: t(FIN.porProf) });
    const pe = f.escala.estudantes.v ? porUnidade(tot / f.escala.estudantes.v, F) : null, pesc = f.escala.escolas.v ? porUnidade(tot / f.escala.escolas.v, F) : null;
    if (pe !== null && tot > 0) k4.push({ valor: pe, txt: t(FIN.porEst) });
    if (pesc !== null && tot > 0 && (k4.length < 3 || pe === null)) k4.push({ valor: pesc, txt: t(FIN.porEscola) });
    const maiorOp = f.opcoes.filter(o => o.total).sort((a, b) => (b.total || 0) - (a.total || 0))[0];
    if (maiorOp && tot) k4.push({ valor: F.pct(Math.round((maiorOp.total || 0) / tot * 100)), txt: preencher(FIN.maiorOpcao, { o: minuscula(t(maiorOp.rotulo)) }) });
    sec('medida', FIN.medida, [{ k: 'k4', itens: k4.slice(0, 4) }]);
    // como o custo é calculado: a maior opção e, se houver, uma da governança e uma de formação
    const exemplos: OpcaoFato[] = [];
    const maiorGov = f.opcoes.filter(o => o.frente === 'governanca' && o.total && o.equipe.length).sort((a, b) => (b.total || 0) - (a.total || 0))[0];
    const maiorForm = f.opcoes.filter(o => o.formacao).sort((a, b) => (b.total || 0) - (a.total || 0))[0];
    if (maiorForm) exemplos.push(maiorForm); if (maiorGov) exemplos.push(maiorGov); if (!exemplos.length && maiorOp) exemplos.push(maiorOp);
    const contaB: Bloco[] = [{ k: 'p', txt: t(FIN.logicaTxt) }];
    for (const o of exemplos) {
      contaB.push({ k: 'rotulo', txt: preencher(FIN.exemplo, { o: t(o.rotulo) }) });
      const ex = linhasExemplo(o, F);
      contaB.push({ k: 'tabela', cab: FIN.tabConta.map(x => t(x)), larg: ['30%', '50%', '20%'], linhas: ex, total: [t(RES.total), '', F.m(o.total || 0)] });
      if (o.equipe.length) contaB.push({ k: 'nota', txt: t(FIN.notaEquipe) });
    }
    sec('conta', FIN.logica, contaB, FIN.chamadaConta);
    // tipos de custo
    const exemplosTipo = (k: 'capex' | 'opex' | 'uso') => listaFrase(f.opcoes.filter(o => o[k] > 0).sort((a, b) => b[k] - a[k]).slice(0, 2).map(o => minuscula(t(o.rotulo))));
    const tipos = (['capex', 'opex', 'uso'] as const).filter(k => f[k] > 0).map(k => [t(FIN.tipo[k][0]), t(FIN.tipo[k][1]), maiuscula(exemplosTipo(k)), F.m(f[k])]);
    sec('tipos', FIN.tipos, [{ k: 'tabela', cab: FIN.tabTipos.map(x => t(x)), larg: ['18%', '30%', '34%', '18%'], linhas: tipos, total: [t(RES.total), '', '', F.m(tot)] }, ...(tot && f.opex / tot > 0.9 ? [{ k: 'p', txt: t(FIN.operacao) } as Bloco] : [])], FIN.chamadaTipos);
    // custos adicionais
    const porChave = new Map<string, { total: number; pct: Set<number> }>();
    for (const a of f.adicionaisDet) { const x = porChave.get(a.chave) || { total: 0, pct: new Set<number>() }; x.total += a.total; if (a.pct !== null) x.pct.add(a.pct); porChave.set(a.chave, x); }
    const adicL = [...porChave.entries()].filter(([k]) => FIN.adicRot[k]).map(([k, x]) => [t(FIN.adicRot[k][0]), preencher(FIN.adicRot[k][1], { pct: [...x.pct].map(p => F.n(p)).join(' / ') }), t(FIN.adicRot[k][2]), F.m(x.total)]);
    const taxa = porChave.get('taxa')?.total || 0;
    sec('adicionais', FIN.adic, adicL.length ? [{ k: 'tabela', cab: FIN.tabAdic.map(x => t(x)), larg: ['20%', '32%', '30%', '18%'], linhas: adicL }, ...(taxa ? [{ k: 'p', txt: preencher(FIN.taxaTxt, { taxa: F.m(taxa) }) } as Bloco] : [])] : []);
    // dinheiro novo e orçamento
    const tempo = f.opcoes.reduce((a, o) => a + (o.formacao?.tempo || 0), 0);
    sec('novo', FIN.novo, [{ k: 'p', txt: t(FIN.novoTxt) }, ...this.fraseB('F4', v, true), ...this.fraseB('F5', v), ...(tempo ? [{ k: 'p', txt: preencher(FIN.tempo, { tempo: F.mc(tempo) }) } as Bloco] : [])]);
    // o que muda o valor (até sete, só acima de 0,05% do total)
    const sens = f.sensibilidade.slice().sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 7).sort((a, b) => a.delta - b.delta);
    sec('muda', FIN.muda, sens.length ? [{ k: 'nota', txt: t(FIN.mudaNota) }, { k: 'tornado', itens: sens.map(z => ({ rotulo: this.rotuloSens(z), delta: z.delta, txt: (z.delta > 0 ? '+' : '−') + F.mc(Math.abs(z.delta)), forte: /online|presencial/.test(z.id), incerteza: z.tipo === 'incerteza' })) },
      ...(sens.some(z => z.tipo === 'incerteza') ? [{ k: 'nota', txt: t(FIN.mudaTipos) } as Bloco] : [])] : [], FIN.chamadaAnalise);
    sec('confiar', FIN.confiar, [{ k: 'tabela', cab: FIN.tabGraus.map(x => t(x)), larg: ['10%', '42%', '48%'], linhas: FIN.graus.map(l => l.map(x => t(x))) }, ...this.fraseB('F8', v)]);
    const fim = String(Math.max(f.mesesGov, f.mesesLit));
    sec('perguntas', FIN.perguntas5, [{ k: 'passos', itens: FIN.p5.filter((x, i) => i !== 3 || Number(fim) > 12).map(x => ({ acao: preencher(x, { fim }), detalhe: '', produto: '' })) }]);
    let k = 0;
    return { id: 'financas', n, kicker: preencher(FIN.kicker, { n: String(n) }), titulo: t(FIN.titulo), perguntas: FIN.perguntas.map(x => t(x)), estado: 'rascunho',
      secoes: [{ id: 'abertura', n: '', titulo: '', chamada: t(FIN.titulo), blocos: [{ k: 'rascunho', txt: t(ROT.rascunho) }] }, ...secoes.map(s => ({ id: s.id, n: n + '.' + (++k), titulo: s.titulo, chamada: s.chamada || s.titulo, blocos: s.blocos }))] };
  }

  /* -------------------------------------------- capítulo de contexto do país */
  capituloContexto(): CapituloModelo {
    const f = this.f, F = this.o.F, pais = PAISES[f.pais.iso] || null, n = this.r.capitulos.indexOf('contexto');
    const v: Vars = { pais: f.pais.nome };
    if (pais) for (const x of pais.dados) v['d.' + x.id] = x.formato === 'compacto' ? F.nc(x.valor) : F.n(x.valor);
    const secoes: { id: string; titulo: string; chamada?: string; blocos: Bloco[] }[] = [];
    const sec = (id: string, ti: string, blocos: Bloco[], chamada?: string) => { if (blocos.length) secoes.push({ id, titulo: ti ? t(ti) : '', chamada: chamada ? t(chamada) : undefined, blocos }); };
    const esc = f.escala, gov = f.desafios.filter(d => d.startsWith('G')), lit = f.desafios.filter(d => d.startsWith('A'));
    // abertura: quatro números do país, ou os números do cálculo
    let k4: { valor: string; txt: string; refs?: number[] }[] = [];
    if (pais?.contexto) for (const it of pais.contexto.k4) { const x = pais.dados.find(y => y.id === it.dado); const c = x && this.citar([x.fonte]); if (!x || !c) continue;
      const pct = x.formato === 'pct';
      k4.push({ valor: x.formato === 'compacto' ? F.nc(x.valor) : F.n(x.valor) + (pct ? '%' : ''), txt: t(it.txt), refs: c.refs }); }
    if (!k4.length) {
      if (esc.estudantes.v) k4.push({ valor: F.nc(esc.estudantes.v), txt: t(CTX.k4Estudantes) });
      if (esc.professores.v) k4.push({ valor: F.nc(esc.professores.v), txt: t(CTX.k4Professores) });
      if (esc.escolas.v) k4.push({ valor: F.nc(esc.escolas.v), txt: t(esc.escolas.origem === 'referencia' ? CTX.k4EscolasEst : CTX.k4Escolas) });
      k4.push({ valor: String(f.desafios.length), txt: t(CTX.k4Desafios) });
    }
    const abertura: Bloco[] = [{ k: 'rascunho', txt: t(ROT.rascunho) }, { k: 'k4', itens: k4.slice(0, 4) }];
    sec('abertura', '', abertura);
    // 1.1 a educação em números
    const num: Bloco[] = pais?.contexto ? pais.contexto.numeros.flatMap(x => this.p(x.txt, v, x.fontes)) : [];
    if (!num.length) {
      num.push({ k: 'p', txt: preencher(CTX.numerosGeral, { estudantes: F.n(esc.estudantes.v || 0), professores: F.n(esc.professores.v || 0), escolas: F.n(esc.escolas.v || 0) }) });
      const fontes = [esc.estudantes.fonte, esc.professores.fonte, esc.escolas.fonte].filter(Boolean) as string[];
      if (fontes.length) num.push({ k: 'nota', txt: preencher(CTX.numerosFontes, { lista: fontes.join('; ') }) });
    }
    sec('numeros', CTX.numeros, num, CTX.chamadaNumeros);
    // 1.2 o que a IA já mudou
    const mud: Bloco[] = pais?.contexto ? pais.contexto.mudou.flatMap(x => this.p(x.txt, v, x.fontes)) : [];
    mud.push({ k: 'tabela', cab: CTX.tabOportunidade.map(x => t(x)), larg: ['50%', '50%'], linhas: CTX.oportunidades.map(l => l.map(x => t(x))) });
    sec('mudou', CTX.mudou, mud);
    // 1.3 o que já existe: o que o conteúdo do país registra e o que o usuário informou
    const ex: Bloco[] = [], linhas: string[][] = [], refs: (number[] | undefined)[] = [];
    for (const x of pais?.jaExiste || []) { const c = this.citar(x.fontes); if (!c) continue; linhas.push([t(x.tema), t(x.oQueE), t(x.mudaNoPlano)]); refs.push(c.refs.length ? c.refs : undefined); }
    // R4: item já existente que também está no plano continua com custo; só sai quando a opção é desmarcada
    for (const id of f.respostas.jaExiste || []) {
      const o = f.opcoes.find(x => x.id === id), d = o ? f.respostas.jaExisteDecisao?.[id] || 'manter' : null;
      const txt = !o ? t(CTX.informadoMuda) : d === 'atualizar' ? t(CTX.informadoAtualizar) : d === 'retirar' ? t(CTX.informadoRetirar) : preencher(CTX.informadoNoPlano, { valor: o.total === null ? t(ROT.aDefinir) : F.m(o.total) });
      linhas.push([t(rotuloCatalogo(id)), t(CTX.informadoTema), txt]); refs.push(undefined); }
    if (linhas.length) { ex.push({ k: 'p', txt: t(CTX.existeIntro) }, { k: 'tabela', cab: CTX.tabExiste.map(x => t(x)), larg: ['19%', '46%', '35%'], linhas, refs });
      if (pais?.contexto?.destaque) { const d = pais.contexto.destaque, c = this.citar(d.fontes); if (c) ex.push({ k: 'dec', titulo: t(d.titulo), txt: preencher(d.txt, v), refs: c.refs, aviso: c.aviso }); } }
    else ex.push({ k: 'p', txt: t(CTX.existeIntro) + ' ' + t(CTX.nadaExiste) });
    sec('existe', CTX.existe, ex, CTX.chamadaExiste);
    // 1.4 o que ainda não se sabe
    const nao = pais?.contexto?.naoSabe?.map(x => t(x)) || [...new Set(f.desafios.flatMap(d => (DESAFIOS[d]?.aLevantar || []).slice(0, 1).map(x => t(x))))];
    sec('naoSabe', CTX.naoSabe, nao.length ? [{ k: 'lista', itens: nao.slice(0, 6) }] : []);
    // 1.5 como os desafios se ligam
    const card = (d: IdDesafio) => ({ titulo: nomeDesafio(d), txt: t(CTX.papel[d]) });
    const lig: Bloco[] = [{ k: 'p', txt: t(gov.length && lit.length ? CTX.ligamAmbos : gov.length ? CTX.ligamGov : CTX.ligamLit) }];
    if (gov.length) lig.push({ k: 'cartoes', itens: gov.map(card) });
    if (gov.length && lit.length) lig.push({ k: 'setas', itens: gov.map(d => t(CTX.setas[d])) });
    if (lit.length) lig.push({ k: 'cartoes', itens: lit.map(card) });
    sec('ligam', CTX.ligam, lig, CTX.chamadaLigam);
    // 1.6 a ordem dentro da educação sobre IA (com dois ou mais desafios dela)
    if (lit.length > 1) sec('ordem', CTX.ordem, [{ k: 'passos', itens: (['A16', 'A11', 'A12'] as IdDesafio[]).filter(d => lit.includes(d)).map(d => ({ acao: t(CTX.ordemPassos[d][0]), detalhe: t(CTX.ordemPassos[d][1]), produto: '' })) }]);
    // 1.7 o que ficou de fora
    const fora = ORDEM_D.filter(d => !f.desafios.includes(d));
    sec('foraCtx', CTX.fora, [{ k: 'p', txt: fora.length ? preencher(CTX.foraLista, { lista: listaFrase(fora.map(d => nomeDesafio(d))) }) : t(CTX.foraTodos) }]);
    let k = 0;
    return { id: 'contexto', n, kicker: preencher(CTX.kicker, { n: String(n) }), titulo: t(CTX.titulo), perguntas: CTX.perguntas.map(x => t(x)), estado: 'rascunho',
      secoes: secoes.map(s => ({ id: s.id, n: s.id === 'abertura' ? '' : n + '.' + (++k), titulo: s.titulo, chamada: s.chamada || s.titulo || t(CTX.titulo), blocos: s.blocos })) };
  }

  /* -------------------------------------------- capítulo de implementação e acompanhamento */
  capituloImplementacao(): CapituloModelo {
    const f = this.f, r = this.r, n = r.capitulos.indexOf('implementacao'), tem = (id: string) => f.opcoes.some(o => o.id === id);
    const secoes: { id: string; titulo: string; chamada?: string; blocos: Bloco[] }[] = [];
    const sec = (id: string, ti: string, blocos: Bloco[], chamada?: string) => { if (blocos.length) secoes.push({ id, titulo: t(ti), chamada: chamada ? t(chamada) : undefined, blocos }); };
    const fim = Math.max(f.mesesGov, f.mesesLit), piloto = f.fases.length > 1, pais = PAISES[f.pais.iso] || null;
    const rot = (id: string) => t(rotuloCatalogo(id));
    // o que vem antes de quê
    const linhas: string[][] = [IMP.coordenacao.map(x => t(x)).concat(t(f.coordenacao ? IMP.situacao.pronto : IMP.situacao.faltando))];
    for (const d of r.deps) linhas.push([rot(d.antes), maiuscula(listaFrase(d.depois.map(x => minuscula(rot(x))))), t(IMP.porque[d.id] || ''), t(IMP.situacao[d.situacao])]);
    const antes: Bloco[] = [{ k: 'tabela', cab: IMP.tabAntes.map(x => t(x)), larg: ['26%', '28%', '30%', '16%'], linhas }];
    for (const id of r.alertas) { const d = r.deps.find(x => x.id === id)!; antes.push({ k: 'dec', titulo: t(IMP.alertaTitulo), txt: preencher(IMP.alerta, { antes: rot(d.antes), depois: listaFrase(d.depois.map(x => minuscula(rot(x)))) }) }); }
    sec('antes', IMP.antes, antes, IMP.chamadaAntes);
    // P2.1 e rodada 2: cronograma completo, uma linha por opção, um gráfico por desafio (R5: nenhum gráfico passa da folha)
    const crono = this.cronograma();
    if (crono.length) {
      const M = Math.max(f.mesesGov, ...crono.map(x => x.ate));
      const barra = (x: { o: OpcaoFato } & PassoRel) => (x.elabAte ? { rotulo: t(x.o.rotulo), de: x.de, ate: x.elabAte, forte: true, depois: x.seg ? { de: x.seg.de, ate: x.seg.ate } : undefined } : { rotulo: t(x.o.rotulo), de: x.de, ate: x.ate });
      const blocos: Bloco[] = [{ k: 'p', txt: t(IMP.cronoTxt) }];
      for (const d of ORDEM_D.filter(d => crono.some(x => x.o.desafio === d))) blocos.push({ k: 'rotulo', txt: nomeDesafio(d) }, { k: 'gantt', meses: M, linhas: crono.filter(x => x.o.desafio === d).map(barra) });
      if (f.fases.length) blocos.push({ k: 'rotulo', txt: t(IMP.fasesEducacao) }, { k: 'gantt', meses: Math.max(M, ...f.fases.map(x => x.ate)), linhas: f.fases.map(x => ({ rotulo: t(x.nome), de: x.de, ate: x.ate, forte: true })) });
      blocos.push({ k: 'nota', txt: t(IMP.legendaCrono) });
      const segTxt = (x: PassoRel) => (x.seg ? preencher(x.seg.tipo === 'operacao' ? IMP.operacao : IMP.acompanhamento, { per: this.intervalo(x.seg.de, x.seg.ate) }) : '—');
      const linhasC = crono.map(x => [t(x.o.rotulo), x.elabAte ? this.intervalo(x.de, x.elabAte) : '—', x.elabAte ? segTxt(x) : preencher(x.tipo === 'operacao' ? IMP.operacao : IMP.acompanhamento, { per: this.intervalo(x.de, x.ate) })]);
      blocos.push({ k: 'tabela', cab: IMP.tabCrono.map(x => t(x)), larg: ['40%', '30%', '30%'], linhas: linhasC },
        { k: 'nota', txt: t(IMP.cronoCusto) + (crono.some(x => x.excede) ? ' ' + t(IMP.cronoExcede) : '') });
      sec('cronograma', IMP.cronograma, blocos, IMP.chamadaCrono);
    }
    // o ajuste recomendado (só quando o prazo recomendado difere do calculado)
    if (r.mostraSequencia) {
      const g: { rotulo: string; de: number; ate: number; forte?: boolean; marco?: string }[] = [];
      const M = Math.max(r.recomendado, r.calculado, f.mesesGov);
      g.push({ rotulo: t(IMP.hoje), de: 0, ate: 0 });
      if (f.mesesGov) g.push({ rotulo: t(IMP.governanca), de: 1, ate: f.mesesGov });
      f.fases.forEach(x => g.push({ rotulo: t(x.nome), de: x.de, ate: x.ate, forte: true }));
      g.push({ rotulo: t(IMP.recomendado), de: 0, ate: 0 });
      if (r.preparo) g.push({ rotulo: t(IMP.preparacao), de: 1, ate: r.preparo, marco: preencher(IMP.decisao, { n: '0' }) });
      if (f.mesesGov) g.push({ rotulo: t(IMP.governanca), de: 1, ate: f.mesesGov });
      r.linha.forEach((x, i) => g.push({ rotulo: t(f.fases[i]?.nome || x.id), de: x.de, ate: x.ate, forte: true, marco: i < r.linha.length - 1 ? preencher(IMP.decisao, { n: String(i + 1) }) : undefined }));
      const txt = [r.preparo ? preencher(IMP.ajusteTxt, { preparo: String(r.preparo) }) : '', tem(ID.curso) && piloto && f.fases[0].meses < PILOTO_MINIMO ? preencher(IMP.ajustePiloto, { minimo: String(PILOTO_MINIMO) }) : ''].filter(Boolean).join(' ');
      sec('ajuste', IMP.ajuste, [...(txt ? [{ k: 'p', txt } as Bloco] : []), { k: 'gantt', meses: M, linhas: g.filter(x => x.ate > 0 || x.de === 0).map(x => (x.ate === 0 ? { ...x, de: 1, ate: 0 } : x)) },
        { k: 'nota', txt: preencher(IMP.ajusteNota, { calc: String(r.calculado), rec: String(r.recomendado) }) }, { k: 'dec', titulo: t(IMP.ordemPolitica), txt: t(IMP.ordemPoliticaTxt) }], IMP.chamadaAjuste);
    }
    // os primeiros 100 dias, com condição
    const T = IMP.tarefas, presencial = (f.opcoes.find(o => o.id === ID.curso)?.formacao?.presencial || 0) > 0;
    const tarefas = [T.nomear, T.levantar, ...(presencial ? [T.cotar] : []), ...(f.desafios.includes('G21') || (pais?.jaExiste.length || 0) > 0 ? [T.normas] : []),
      ...(tem(ID.inventario) ? [T.dados] : []), ...(tem(ID.comite) ? [T.comite] : []), ...(piloto ? [T.redes, T.criterios] : []), ...(tem(ID.politica) ? [T.consulta] : [])];
    sec('dias', IMP.dias, [{ k: 'tabela', cab: IMP.tabDias.map(x => t(x)), larg: ['16%', '42%', '20%', '22%'], linhas: tarefas.map(l => l.map(x => t(x))) }], IMP.chamadaDias);
    // papéis
    const P = IMP.linhasPapeis, lp = [...(f.desafios.includes('G21') ? [P.G21] : []), ...(f.desafios.includes('G22') ? [P.G22] : []), ...(f.desafios.includes('A11') ? [P.A11] : []),
      ...(f.desafios.some(d => d === 'A12' || d === 'A16') ? [P.A12] : []), ...(piloto ? [P.fase] : [])];
    sec('papeis', IMP.papeis, lp.length ? [{ k: 'tabela', cab: IMP.tabPapeis.map(x => t(x)), larg: ['23%', '14%', '15%', '15%', '18%', '15%'], linhas: lp.map(l => l.map(x => t(x))) }] : []);
    sec('ouvir', IMP.ouvir, [{ k: 'p', txt: t(IMP.ouvirTxt) }]);
    // pontos de decisão: iniciar, uma passagem por fase e manter
    const dec: string[][] = [];
    const lin = (l: string[], vars: Vars) => l.map(x => preencher(x, vars));
    dec.push(lin(f.fases.length ? IMP.dIniciar : IMP.dIniciarGov, { n: '0' }));
    f.fases.slice(1).forEach((x, i) => dec.push(lin(IMP.dPassar, { n: String(i + 1), fase: t(x.nome).toLocaleLowerCase() })));
    dec.push(lin(IMP.dManter, { n: String(Math.max(1, f.fases.length)) }));
    sec('decisoes', IMP.decisoes, [{ k: 'tabela', cab: IMP.tabDecisoes.map(x => t(x)), larg: ['22%', '53%', '25%'], linhas: dec }], IMP.chamadaDecisoes);
    // painel: um indicador por desafio, mais o gasto
    const painel = f.desafios.map(d => { const ind = DESAFIOS[d] ? filtra(DESAFIOS[d]!.indicadores, f)[0] : null; return ind ? [nomeDesafio(d), t(ind.como), t(IMP.frequencia[d])] : null; }).filter(Boolean) as string[][];
    painel.push([t(IMP.todos), t(IMP.gasto), t(IMP.mensal)]);
    sec('painel', IMP.painel, [{ k: 'tabela', cab: IMP.tabPainel.map(x => t(x)), larg: ['32%', '48%', '20%'], linhas: painel }]);
    const riscos = [...IMP.linhasRiscos, ...(f.desafios.some(d => d.startsWith('A')) ? [IMP.riscoRegioes] : [])];
    sec('riscosPlano', IMP.riscos, [{ k: 'tabela', cab: IMP.tabRiscos.map(x => t(x)), larg: ['35%', '11%', '12%', '42%'], linhas: riscos.map(l => l.map(x => t(x))) }, { k: 'nota', txt: t(IMP.riscosNota) }]);
    secoes.push({ id: 'depois', titulo: preencher(IMP.depois, { fim: String(fim) }), blocos: [{ k: 'p', txt: t(f.desafios.some(d => d.startsWith('A')) ? IMP.depoisLit : IMP.depoisGov) }] });
    let k = 0;
    return { id: 'implementacao', n, kicker: preencher(CTX.kicker, { n: String(n) }), titulo: t(IMP.titulo), perguntas: IMP.perguntas.map(x => t(x)), estado: 'rascunho',
      secoes: [{ id: 'abertura', n: '', titulo: '', chamada: t(IMP.titulo), blocos: [{ k: 'rascunho', txt: t(ROT.rascunho) }] }, ...secoes.map(s => ({ id: s.id, n: n + '.' + (++k), titulo: s.titulo, chamada: s.chamada || s.titulo, blocos: s.blocos }))] };
  }

  /* -------------------------------------------- anexos */
  capituloAnexos(): CapituloModelo {
    const f = this.f, F = this.o.F, A = ANX;
    const secoes: { id: string; titulo: string; chamada?: string; blocos: Bloco[] }[] = [];
    const sec = (id: string, ti: string, blocos: Bloco[], chamada?: string) => { if (blocos.length) secoes.push({ id, titulo: t(ti), chamada: chamada ? t(chamada) : undefined, blocos }); };
    // fichas: uma por opção escolhida, na ordem dos desafios
    const ordem = (o: OpcaoFato) => ORDEM_D.indexOf(o.desafio);
    const fichas: Bloco[] = [{ k: 'p', txt: t(A.fichasIntro) }];
    for (const o of f.opcoes.slice().sort((a, b) => ordem(a) - ordem(b))) {
      const c = OPCOES[o.id], vd = this.varsDe(o.desafio), it: { rot: string; txt: string; largo?: boolean }[] = [];
      it.push({ rot: t(A.fDesafio), txt: nomeDesafio(o.desafio) }, { rot: t(A.fCusto), txt: o.semCusto ? t(A.semCusto) : o.total === null ? t(ROT.aDefinir) : F.m(o.total) });
      it.push({ rot: t(A.fPrazo), txt: o.frente === 'governanca' ? prazoOpcao(o, F, f.mesesGov) : o.meses ? preencher(A.prazoMeses, { meses: F.n(o.meses) }) : '—' }, { rot: t(A.fConfianca), txt: o.grau ? t(A.grau[o.grau]) : '—' });
      const alc = alcanceOpcao(o, F); if (alc) it.push({ rot: t(A.fAlcance), txt: alc, largo: true });
      it.push({ rot: t(A.fOQue), txt: c ? preencherOu(c.oQueFazer || c.mudaNaPratica, vd, t(ROT.aDefinir)) : t(ROT.aDefinir), largo: true });
      if (o.equipe.length) it.push({ rot: t(A.fEquipe), txt: o.equipe.map(p => preencher(A.papel, { qtd: F.n(p.qtd), papel: minuscula(t(p.papel)), ded: F.n(Math.round(p.dedicacao * 100)), meses: F.n(p.meses) })).join('; ') + '.', largo: true });
      else { const cta = o.conta.find(x => x.texto && /\d/.test(x.texto)); if (cta) it.push({ rot: t(A.fConta), txt: cta.texto, largo: true }); }
      if (c?.entregas?.length) it.push({ rot: t(A.fEntregas), txt: c.entregas.map(x => t(x)).join('; ') + '.', largo: true });
      if (c?.aceite?.length) it.push({ rot: t(A.fAceite), txt: c.aceite.map(x => t(x)).join('; ') + '.', largo: true });
      const dep = this.r.deps.filter(d => d.depois.includes(o.id)).map(d => rotuloCatalogo(d.antes));
      if (c?.dependeDe?.length || dep.length) it.push({ rot: t(A.fDepende), txt: [...(c?.dependeDe || []), ...dep].map(x => t(x)).join('; ') + '.', largo: true });
      it.push({ rot: t(A.fPreencher), txt: c?.aPreencher?.length ? c.aPreencher.map(x => t(x)).join('; ') + '.' : t(A.aPreencherPadrao), largo: true });
      fichas.push({ k: 'ficha', titulo: t(o.rotulo), itens: it });
    }
    sec('fichas', A.fichas, fichas, A.chamadaFichas);
    // orçamento item a item, por frente; as linhas somam o total do plano
    const orc: Bloco[] = [], adic = (fr: string) => f.adicionais.filter(a => a.frente === fr).reduce((n, a) => n + a.total, 0);
    const gov = f.opcoes.filter(o => o.frente === 'governanca' && o.total !== null).sort((a, b) => ordem(a) - ordem(b));
    if (gov.length) orc.push({ k: 'tabela', num: true, larg: ['74%', '26%'], cab: [preencher(f.opcoes.some(o => o.frente === 'letramento') ? A.tabGov[0] : A.tabGovSemFases, { meses: String(f.mesesGov) }), t(A.tabGov[1])],
      linhas: [...gov.map(o => [t(o.rotulo), F.m(o.total || 0)]), ...(adic('governanca') ? [[t(A.adicionais), F.m(adic('governanca'))]] : [])], total: [t(A.total), F.m(f.porFrente.governanca)] });
    const lit = f.opcoes.filter(o => o.frente === 'letramento' && o.total !== null).sort((a, b) => ordem(a) - ordem(b));
    if (lit.length) {
      const fs = f.fases, porFase = (o: OpcaoFato) => fs.map(x => F.m(o.porFase[x.id] || 0));
      const adFase = fs.map(x => f.adicionaisDet.filter(a => a.frente === 'letramento').reduce((n, a) => n + (a.porFase?.[x.id] || 0), 0));
      const temAdFase = adFase.some(Boolean);
      orc.push({ k: 'tabela', num: true, cab: [preencher(A.tabLit, { meses: String(f.mesesLit) }), ...fs.map(x => t(x.nome)), t(A.tabGov[1])],
        linhas: [...lit.map(o => [t(o.rotulo), ...porFase(o), F.m(o.total || 0)]), ...(adic('letramento') ? [[t(A.adicionais), ...(temAdFase ? adFase.map(x => F.m(x)) : fs.map(() => '')), F.m(adic('letramento'))]] : [])],
        total: [t(A.total), ...fs.map(x => F.m(x.valor)), F.m(f.porFrente.letramento)] });
    }
    if (gov.length && lit.length) orc.push({ k: 'tabela', num: true, larg: ['74%', '26%'], cab: [t(A.totalPlano), ''], linhas: [], total: [t(A.totalPlano), F.m(f.total || 0)] });
    if (f.cambio.valor) orc.push({ k: 'nota', txt: preencher(A.notaOrcamento, { cambio: F.m(f.cambio.valor), data: dataIdioma(f.cambio.data) }) });
    sec('orcamento', A.orcamento, orc, A.chamadaOrcamento);
    // premissas que mais pesam
    const pr: string[][] = [];
    const grau = (g: string | null) => g || '—';
    if (f.escala.professores.v && f.desafios.includes('A11')) pr.push([t(A.pProfessores), F.n(f.escala.professores.v), grau(f.escala.professores.grau), t(A.quemEstatistica)]);
    if (f.escala.estudantes.v && f.desafios.some(d => d.startsWith('A'))) pr.push([t(A.pEstudantes), F.n(f.escala.estudantes.v), grau(f.escala.estudantes.grau), t(A.quemEstatistica)]);
    if (f.escala.escolas.v && f.desafios.some(d => d.startsWith('A'))) pr.push([t(A.pEscolas), F.n(f.escala.escolas.v), grau(f.escala.escolas.grau), t(A.quemEstatistica)]);
    const cur = f.opcoes.find(o => o.id === ID.curso)?.formacao;
    if (cur) pr.push([t(A.pHoras), F.n(cur.horas), 'C', t(A.quemRedes)], [t(A.pPresencial), F.pct(Math.round(cur.horasPresenciais / cur.horas * 100)), 'C', t(A.quemRedes)], [t(A.pTurma), '25', 'C', t(A.quemRedes)]);
    const taxa = [...new Set(f.adicionaisDet.filter(a => a.chave === 'taxa' && a.pct !== null).map(a => a.pct as number))];
    if (taxa.length) pr.push([t(A.pTaxa), taxa.map(x => F.n(x) + '%').join(' / '), 'B', t(A.quemOrcamento)]);
    // P2.4: salários, encargos, prêmio e equipes de referência; volume e preço da nuvem; câmbio
    const contas = f.opcoes.flatMap(o => o.conta.map(x => ({ o, x })));
    const vistos = new Set<string>();
    for (const { x } of contas) if (x.rotulo.startsWith('Salário mensal: ') && !vistos.has(x.rotulo)) {
      vistos.add(x.rotulo);
      pr.push([preencher(A.pSalario, { grupo: t(x.rotulo.slice(16).replace(/\s*\(ISCO-08, grupo \d\)/, '')) }), x.valor, /grau ([ABC])/.exec(x.texto)?.[1] || 'C', t(A.quemPessoal)]);
    }
    const enc = contas.find(c => c.x.rotulo === 'Encargos do país'); if (enc) pr.push([t(A.pEncargos), enc.x.valor, 'B', t(A.quemPessoal)]);
    const prem = contas.find(c => c.x.rotulo === 'Prêmio de especialista'); if (prem) pr.push([t(A.pPremio), prem.x.valor, 'C', t(A.quemPessoal)]);
    const eqs = f.opcoes.filter(o => o.frente === 'governanca' && (o.equipe.length || o.conta.some(x => x.rotulo === 'Pessoas em tempo integral')));
    if (eqs.length) pr.push([t(A.pEquipes), preencher(A.vEquipes, { n: F.n(eqs.length) }), 'C', t(A.quemAreas)]);
    for (const { o, x } of contas) {
      const m = /([\d.,]+)\s*TB\s*×\s*[\d.,]+\s*GB\s*×\s*(US\$\s*[\d.,]+)\s*por GB por mês/.exec(x.texto); if (!m) continue;
      pr.push([t(A.pVolume), m[1] + ' TB', o.grau || 'C', t(A.quemTecnologia)], [t(A.pPreco), preencher(A.vPreco, { p: m[2] }), o.grau || 'C', t(A.quemTecnologia)]);
    }
    if (f.cambio.valor && f.moeda !== 'USD' && contas.some(c => /US\$|£|€/.test(c.x.texto))) pr.push([t(A.pCambio), preencher(A.vCambio, { v: F.m(f.cambio.valor), data: dataIdioma(f.cambio.data) }), 'A', t(A.quemOrcamento)]);
    sec('premissas', A.premissas, pr.length ? [{ k: 'tabela', cab: A.tabPremissas.map(x => t(x)), larg: ['34%', '30%', '10%', '26%'], linhas: pr }] : []);
    // pendências: campos vazios da tela "Sobre o seu plano" e valores que faltam
    const R = f.respostas, P = A.pend, pend: string[][] = [];
    if (!f.inicio) pend.push(P.inicio); if (!f.coordenacao) pend.push(P.coordenacao); if (f.novo === null) pend.push(P.jaPago);
    if (f.disponivel === null) pend.push(P.disponivel); if (!R.problema) pend.push(P.problema); if (!(R.jaExiste || []).length && this.r.deps.length) pend.push(P.jaExiste);
    const retirar = (R.jaExiste || []).filter(id => R.jaExisteDecisao?.[id] === 'retirar' && f.opcoes.some(o => o.id === id));
    if (retirar.length) pend.push(P.retirar.map(x => preencher(x, { itens: listaFrase(retirar.map(id => minuscula(t(rotuloCatalogo(id))))) })));
    if (f.escala.escolas.origem === 'referencia' && f.desafios.some(d => d.startsWith('A'))) pend.push(P.escolas);
    // QA: opção que só operaria depois do fim do plano (o motor deixa sem valor, com aviso)
    const fora = f.opcoes.filter(o => o.total === null && o.passo?.excede);
    if (fora.length) pend.push(P.depoisDoFim.map(x => preencher(x, { itens: listaFrase(fora.map(o => minuscula(t(o.rotulo)))), fim: String(f.mesesGov) })));
    if (f.faltam) pend.push(P.faltam);
    pend.push(P.partida);
    sec('pendencias', A.pendencias, [{ k: 'tabela', cab: A.tabPendencias.map(x => t(x)), larg: ['48%', '52%'], linhas: pend.map(l => l.map(x => preencher(x, { n: String(f.faltam) }))) }, { k: 'nota', txt: t(A.pendNota) }]);
    sec('glossario', A.glossario, [{ k: 'tabela', cab: A.tabGlossario.map(x => t(x)), larg: ['27%', '73%'], linhas: A.termos.map(l => l.map(x => t(x))) }]);
    let k = 0;
    return { id: 'anexos', n: null, simples: true, kicker: t(A.kicker), titulo: t(A.titulo), perguntas: [], estado: 'rascunho',
      secoes: secoes.map(s => ({ id: s.id, n: 'A.' + (++k), titulo: s.titulo, chamada: s.chamada || s.titulo, blocos: s.blocos })) };
  }

  blocoProprio(b: string, v: Vars): { titulo: string; blocos: Bloco[] } | null {
    const f = this.f, F = this.o.F, cur = f.opcoes.find(o => o.id === ID.curso)?.formacao;
    const formacao = f.opcoes.some(o => o.formacao);
    switch (b) {
      case 'propostaCurso': {
        if (!cur) return null;
        const h = cur.horas, horas = MODULOS_CURSO.map(m => Math.round(h * m.pct / 100));
        const dif = Math.round(h) - horas.reduce((a, x) => a + x, 0); const maior = horas.indexOf(Math.max(...horas)); horas[maior] += dif;
        const alvo = cur.horasPresenciais, pres = new Set<number>(); let soma = 0;
        for (const i of MODULOS_CURSO.map((m, i) => i).sort((a, b2) => MODULOS_CURSO[a].pres - MODULOS_CURSO[b2].pres)) if (soma + horas[i] <= alvo + 0.01) { pres.add(i); soma += horas[i]; }
        const B = BLOCOS.propostaCurso, c = this.citar(['unescoProfessores'])!;
        return { titulo: B.titulo, blocos: [{ k: c.aviso ? 'dec' : 'p', txt: t(B.intro), refs: c.refs, ...(c.aviso ? { aviso: true } : {}) } as Bloco,
          { k: 'tabela', cab: B.cab.map(x => t(x)), larg: ['23%', '49%', '10%', '18%'], linhas: MODULOS_CURSO.map((m, i) => [t(m.nome), t(m.capaz), F.n(horas[i]), t(pres.has(i) ? B.presencial : B.online)]), total: [t(B.total), '', F.n(h), ''] }] };
      }
      case 'escalaFase': {
        if (!formacao || f.fases.length < 2) return null;
        const B = BLOCOS.escalaFase; let ac = 0;
        const cols = f.fases.map(x => { ac += x.pessoas || 0; return { x, ac, turmas: Math.ceil((x.pessoas || 0) / 25) }; });
        const ult = cols[cols.length - 1];
        return { titulo: B.titulo, blocos: [{ k: 'tabela', num: true, cab: ['', ...f.fases.map(x => t(x.nome))], linhas: [
          [t(B.linhas[0]), ...f.fases.map(x => preencher(B.periodo, { de: String(x.de), ate: String(x.ate) }))],
          [t(B.linhas[1]), ...cols.map(c => F.nc(c.x.pessoas || 0))], [t(B.linhas[2]), ...cols.map(c => F.nc(c.ac))], [t(B.linhas[3]), ...cols.map(c => F.nc(c.turmas))]] },
          { k: 'p', txt: preencher(B.ritmo, { turmasMes: F.nc(Math.round(ult.turmas / ult.x.meses)) }) }] };
      }
      case 'comoContratar': {
        if (!f.opcoes.some(o => o.id === ID.curso || o.id === ID.formadores)) return null;
        const B = BLOCOS.comoContratar;
        return { titulo: B.titulo, blocos: [{ k: 'tabela', cab: B.cab.map(x => t(x)), larg: ['32%', '36%', '32%'], linhas: B.linhas.map(l => l.map(x => t(x))) }] };
      }
      case 'clausulas': {
        if (!f.opcoes.some(o => o.id === ID.guia || (!o.semCusto && o.via === 'contratacao'))) return null;
        const B = BLOCOS.clausulas;
        return { titulo: B.titulo, blocos: [{ k: 'p', txt: t(B.intro) }, { k: 'lista', itens: B.itens.map(x => t(x)) }] };
      }
      case 'perguntaFornecedor': {
        if (!f.opcoes.some(o => [ID.nuvem, ID.soberana, ID.plataforma, ID.licencas].includes(o.id))) return null;
        const B = BLOCOS.perguntaFornecedor;
        return { titulo: B.titulo, blocos: [{ k: 'dec', txt: t(B.txt) }] };
      }
      case 'quemFaz': {
        if (!f.desafios.includes('G23')) return null;
        const B = BLOCOS.quemFaz;
        return { titulo: B.titulo, blocos: [{ k: 'tabela', cab: B.cab.map(x => t(x)), larg: ['36%', '16%', '16%', '16%', '16%'], linhas: B.linhas.map(l => l.map(x => t(x))) }] };
      }
      case 'ensinarEtapa': {
        if (!f.opcoes.some(o => o.desafio === 'A12' && !o.semCusto)) return null;
        const B = BLOCOS.ensinarEtapa;
        return { titulo: B.titulo, blocos: [{ k: 'tabela', cab: B.cab.map(x => t(x)), larg: ['22%', '34%', '44%'], linhas: B.linhas.map(l => l.map(x => t(x))) }, { k: 'nota', txt: t(B.nota) }] };
      }
      case 'disciplina': {
        if (!f.opcoes.some(o => o.desafio === 'A16' && !o.semCusto)) return null;
        const B = BLOCOS.disciplina;
        return { titulo: B.titulo, blocos: [{ k: 'cartoes', itens: B.cartoes.map(([a, b2]) => ({ titulo: t(a), txt: t(b2) })) }, { k: 'dec', txt: t(B.recomendado) }] };
      }
      case 'decisaoPiloto': {
        if (f.fases.length < 2 || !f.opcoes.some(o => o.id === ID.avalProf)) return null;
        const B = BLOCOS.decisaoPiloto;
        return { titulo: B.titulo, blocos: [{ k: 'cartoes', itens: B.cartoes.map(([a, b2]) => ({ titulo: t(a), txt: t(b2) })) }] };
      }
    }
    void v; return null;
  }

  /** tamanho de uma opção feita por equipe, quando o conteúdo não diz: pessoas e meses vindos do motor */
  /** Coluna "Alcance" da governança (R8): o mesmo dado das fichas, com os meses do cronograma. */
  alcanceCurto(o: OpcaoFato): string {
    const F = this.o.F, p = passoOpcao(o, this.f.mesesGov), pessoas = o.equipe.reduce((a, x) => a + x.qtd, 0);
    const alc = alcanceOpcao(o, F) || (pessoas ? preencher(ROT.pessoas, { n: F.n(pessoas) }) : '');
    const meses = p.de === p.ate ? preencher(IMP.mesUm, { de: String(p.de) }) : preencher(IMP.meses, { de: String(p.de), ate: String(p.ate) });
    return alc ? alc + ' · ' + meses : maiuscula(meses);
  }
  tamanhoEquipe(o: OpcaoFato): string {
    if (!o.equipe.length) return '—';
    const F = this.o.F, pessoas = o.equipe.reduce((a, p) => a + p.qtd, 0), meses = Math.max(...o.equipe.map(p => p.meses));
    return preencher(ROT.tamanhoEquipe, { pessoas: F.n(pessoas), meses: F.n(meses) });
  }

  /** custo por período: uma coluna por dimensão escolhida (P3.2) */
  tabelaPeriodo(): Bloco {
    const f = this.f, F = this.o.F, gov = f.desafios.some(d => d.startsWith('G')), lit = f.desafios.some(d => d.startsWith('A')), ambos = gov && lit;
    const cab = [t(FIN.tabPeriodo[0]), ...(ambos ? [t(FIN.tabPeriodo[1]), t(FIN.tabPeriodo[2])] : []), t(FIN.tabPeriodo[3])];
    const linha = (a: Fatos['porAno'][number]) => [preencher(FIN.periodo, { de: String(a.de), ate: String(a.ate) }), ...(ambos ? [F.m(a.gov), F.m(a.lit)] : []), F.m(a.valor)];
    return { k: 'tabela', num: true, cab, linhas: f.porAno.map(linha), total: [t(RES.total), ...(ambos ? [F.m(f.porFrente.governanca), F.m(f.porFrente.letramento)] : []), F.m(f.total || 0)] };
  }

  quantoCusta(ops: OpcaoFato[], v: Vars): Bloco[] {
    const F = this.o.F, f = this.f, bl: Bloco[] = [];
    const comForm = ops.filter(o => o.formacao).sort((a, b) => (b.total || 0) - (a.total || 0))[0];
    if (comForm?.formacao && comForm.id === ID.curso) {
      const p = comForm.formacao.partes, criacao = p.find(x => x.classe === 'capex')!, resto = p.filter(x => x.classe !== 'capex').sort((a, b) => b.valor - a.valor);
      bl.push({ k: 'rotulo', txt: t(ROT.partesCurso) }, { k: 'barras', itens: resto.map((x, i) => ({ rotulo: t(x.rotulo), valor: x.valor, txt: F.mc(x.valor), forte: i === 0 })) });
      const outras = ops.filter(o => o !== comForm && o.total);
      bl.push({ k: 'p', txt: [preencher(ROT.custoCurso, { curso: F.m(comForm.total || 0) }), outras.length ? preencher(ROT.somam, { lista: listaFrase(outras.map(o => minuscula(t(o.rotulo)) + ' (' + F.mc(o.total || 0) + ')')) }) : '', preencher(ROT.criacao, { criacao: F.m(criacao.valor) })].filter(Boolean).join(' ') });
      if (f.formato && comForm.formacao.presencial > 0) {
        const sala = p.find(x => x.rotulo.startsWith('Sala'))!.valor, linhas: string[][] = [ROT.altLocal.map(x => preencher(x, { sala: F.mc(sala) }))];
        const dm = f.formato.diaMalUsado;
        if (dm) linhas.push(ROT.altDia.map(x => preencher(x, { de: F.n(comForm.formacao!.horasPresenciais), para: F.n(dm.horasPara), economia: F.mc(dm.economia), diasPara: F.n(comForm.formacao!.dias - 1), dias: F.n(comForm.formacao!.dias) })));
        if (f.formato.online) linhas.push(ROT.altOnline.map(x => preencher(x, { economia: F.mc(f.formato!.online!.economia) })));
        bl.push({ k: 'tabela', cab: ROT.tabAlternativas.map(x => t(x)), larg: ['36%', '27%', '37%'], linhas });
        const f6 = frase('F6', f);
        if (f6 && dm) bl.push({ k: 'dec', titulo: f6.titulo ? t(f6.titulo) : undefined, txt: preencher(f6.txt as string, { horasDia: '7', horasPres: F.n(comForm.formacao.horasPresenciais), resto: F.n(dm.resto), economia: F.mc(dm.economia) }) });
      }
    } else {
      // P2.4: a nuvem tem coluna própria quando alguma opção tem uso
      const comUso = ops.some(o => o.uso > 0), cab = ROT.tabOpcoes.map(x => t(x));
      if (comUso) cab.splice(3, 0, t(ROT.usoNuvem));
      bl.push({ k: 'tabela', cab, num: true, linhas: ops.map(o => [t(o.rotulo), F.m(o.capex), F.m(comUso ? o.opex : o.opex + o.uso), ...(comUso ? [F.m(o.uso)] : []), o.total === null ? t(ROT.aDefinir) : F.m(o.total)]), total: [t('Total'), '', '', ...(comUso ? [''] : []), v.totalDesafio] });
      // duas leituras calculadas: o peso da maior opção no desafio e o peso do desafio no plano
      const totD = ops.reduce((a, o) => a + (o.total || 0), 0), maior = ops.slice().sort((a, b) => (b.total || 0) - (a.total || 0))[0], frases: string[] = [];
      if (ops.length > 1 && totD && (maior.total || 0) / totD >= 0.5) frases.push(preencher(ROT.maiorParte, { o: t(maior.rotulo), pct: F.pct(Math.round((maior.total || 0) / totD * 100)) }));
      const plano = f.total || 0;
      if (plano && totD) frases.push(totD / plano < 0.01 ? t(ROT.menosDeUm) : preencher(ROT.parteDoPlano, { pct: F.pct(Math.round(totD / plano * 100)) }));
      if (frases.length) bl.push({ k: 'p', txt: frases.join(' ') });
    }
    // R6: a nuvem é paga só nos meses de operação; mostrar o ano completo e o que segue depois do plano
    const M = f.mesesGov, nuvem = ops.filter(o => o.uso > 0 && o.passo?.operaDe && o.passo.operaDe <= M);
    if (nuvem.length) {
      const ano = nuvem.reduce((n, o) => n + o.uso / (M - (o.passo!.operaDe as number) + 1) * 12, 0), de = Math.min(...nuvem.map(o => o.passo!.operaDe as number));
      const tb = nuvem.map(o => o.conta.map(x => /([\d.,]+)\s*TB\s*×/.exec(x.texto)).find(Boolean)).find(Boolean);
      bl.push({ k: 'dec', titulo: t(ROT.nuvemTitulo), txt: [preencher(de > 1 ? ROT.nuvemMeses : ROT.nuvemMesesTodo, { de: String(de), fim: String(M), ano: F.m(Math.round(ano * 100) / 100) }), tb ? preencher(ROT.nuvemVolume, { tb: tb[1] }) : ''].filter(Boolean).join(' ') });
    }
    return bl;
  }
}
/** onde entra cada bloco próprio (depois de qual seção) */
const BLOCO_APOS: Record<string, string> = { comoFazer: 'propoe', comoMedir: 'riscos', riscos: 'quantoCusta', quantoCusta: 'comoFazer', propostaCurso: 'propoe', escalaFase: 'comoFazer', comoContratar: 'escalaFase', decisaoPiloto: 'comoMedir', clausulas: 'propoe', perguntaFornecedor: 'propoe', quemFaz: 'propoe', ensinarEtapa: 'propoe', disciplina: 'propoe' };
const desafioDe = (id: string): IdDesafio => { const cat = id.split('.')[0]; for (const f of ['governanca', 'letramento']) { const c = (CATEGORIAS as any)[f].find((x: any) => x.id === cat); if (c) return c.desafio; } return '' as IdDesafio; };

/** Monta o relatório. Nesta etapa, só os capítulos de desafio que têm conteúdo (os demais entram nas próximas etapas). */
export function montar(f: Fatos, r: Regras, o: Opcoes): ModeloRelatorio {
  const M = new Montador(f, r, o);
  const lista = o.so || (r.capitulos as string[]);
  const capitulos = lista.map(c => (c === 'resumo' ? M.capituloResumo() : c === 'contexto' ? M.capituloContexto() : c === 'financas' ? M.capituloFinancas() : c === 'implementacao' ? M.capituloImplementacao() : c === 'anexos' ? M.capituloAnexos()
    : (ORDEM_D as string[]).includes(c) ? M.capituloDesafio(c as IdDesafio) : null)).filter(Boolean) as CapituloModelo[];
  // fontes numeradas pela ordem em que aparecem no relatório já montado
  const nova = new Map<number, number>(), ordem = (refs?: number[]) => refs?.forEach(r => { if (!nova.has(r)) nova.set(r, nova.size + 1); });
  // P3.8: um só aviso "fonte a conferir" por seção, no fim dela
  const aviso = t(ROT.fonteAConferir);
  for (const c of capitulos) for (const s of c.secoes) { const n = s.blocos.filter(b => b.k === 'nota' && b.txt === aviso).length;
    if (n > 1) { let k = 0; s.blocos = s.blocos.filter(b => !(b.k === 'nota' && b.txt === aviso && ++k < n)); } }
  // percorre todo bloco: refs do próprio bloco, de itens (q5, k4) e de cada linha de tabela
  const listas = (b: any): number[][] => [...(Array.isArray(b.refs) && typeof b.refs[0] !== 'object' ? [b.refs] : []), ...(b.k === 'tabela' && b.refs ? b.refs.filter(Boolean) : []), ...((b.itens || []).filter((x: any) => x && x.refs).map((x: any) => x.refs))];
  for (const c of capitulos) for (const s of c.secoes) for (const b of s.blocos) listas(b).forEach(ordem);
  const feitas = new Set<number[]>();
  const troca = (refs: number[]) => { if (feitas.has(refs)) return; feitas.add(refs); const nv = refs.map(r => nova.get(r) as number).sort((a, b) => a - b); refs.splice(0, refs.length, ...nv); };
  for (const c of capitulos) for (const s of c.secoes) for (const b of s.blocos) listas(b).forEach(troca);
  const fontes = [...M.refs.entries()].filter(([, n]) => nova.has(n)).map(([id, n]) => ({ n: nova.get(n) as number, titulo: t(FONTES[id].titulo), url: FONTES[id].url, conferida: FONTES[id].conferida })).sort((a, b) => a.n - b.n);
  return { titulo: t('Plano de IA na educação'), pais: f.pais.nome, capitulos, fontes, avisos: M.avisos };
}
export type { ConteudoOpcao, ConteudoPais };
