// Relatório dinâmico: montar(fatos, regras, conteúdo) escolhe os textos do banco, testa as condições, preenche os
// marcadores com números do motor e devolve capítulos → seções → blocos. Puro: a mesma entrada gera a mesma saída.
// O mesmo código monta qualquer desafio; o que muda entre eles está no banco de conteúdo e nos marcadores de cada um.
import { t } from '../textos';
import type { Fatos, Regras, ConteudoDesafio, ConteudoPais, ConteudoOpcao, Condicao, Bloco, SecaoModelo, CapituloModelo, ModeloRelatorio, IdDesafio, OpcaoFato, BlocoTexto, SecaoExtra } from './tipos';
import { ID } from './regras';
import { frase } from './frases';
import { FONTES } from './conteudo/fontes';
import { ROT, MODULOS_CURSO, BLOCOS } from './conteudo/rotulos';
import { DESAFIOS } from './conteudo/desafios';
import { OPCOES } from './conteudo/opcoes';
import { PAISES } from './conteudo/paises/BRA';
import { CATEGORIAS } from '../../domain/catalogo_v016.js';
import { chaveOpcao } from '../custosV017';
import { LOC } from '../../domain';

export interface Fmt { m: (v: number) => string; mc: (v: number) => string; n: (v: number) => string; nc: (v: number) => string; pct: (v: number) => string }
export interface Opcoes { F: Fmt; modo?: 'rascunho' | 'final'; so?: IdDesafio[] }
type Vars = Record<string, string>;

/* ------------------------------------------------------------------ utilidades */
/** preenche os marcadores depois da tradução; marcador sem valor fica visível (os testes recusam) */
export function preencher(txt: string, v: Vars): string { return t(txt).replace(/\{([\w.]+)\}/g, (m, k) => (k in v ? v[k] : m)); }
const maiuscula = (s: string) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);
const minuscula = (s: string) => (s && !(s.length > 1 && s[1] === s[1].toLocaleUpperCase() && /[A-Z]/.test(s[1])) ? s.charAt(0).toLocaleLowerCase() + s.slice(1) : s);
function listaFrase(itens: string[]): string {
  if (itens.length <= 1) return itens.join('');
  try { return new Intl.ListFormat(String(LOC()), { style: 'long', type: 'conjunction' }).format(itens); } catch { return itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1]; }
}
const rotuloCatalogo = (id: string) => { const [cat, k] = id.split('.'); for (const f of ['governanca', 'letramento']) { const c = (CATEGORIAS as any)[f].find((x: any) => x.id === cat); const o = c?.opcoes.find((x: string) => chaveOpcao(x) === k); if (o) return o as string; } return id; };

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
    if (pessoas) { v.professores = F.n(pessoas); v.professoresCurto = F.nc(pessoas); v.porProfessor = F.m(Math.round(tot / pessoas * 100) / 100); v.unidade = t('professor'); v.porUnidade = v.porProfessor; }
    if (cur) Object.assign(v, { horas: F.n(cur.horas), horasPres: F.n(cur.horasPresenciais), horasOnline: F.n(cur.horas - cur.horasPresenciais), dias: F.n(cur.dias) });
    if (form) Object.assign(v, { formadores: F.n(form.pessoas), horasFormadores: F.n(form.horas) });
    if (f.fases.length > 1) { const p = f.fases[0]; v.profPiloto = F.nc(p.pessoas || 0); }
  }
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
    const secoes: { id: string; titulo: string; chamada?: string; blocos: Bloco[] }[] = [];
    const sec = (id: string, titulo: string, blocos: Bloco[], chamada?: string) => { if (blocos.length) secoes.push({ id, titulo: t(titulo), chamada: chamada ? preencher(chamada, v) : undefined, blocos }); };

    // abertura em 5W2H (sem número)
    const op = (id: string) => OPCOES[id];
    const oque = comCusto.map(o => op(o.id)?.resumo).filter(Boolean).map(x => preencher(x as string, v));
    const porQue = pais?.porQue?.[d] ? this.p(pais.porQue[d]!.txt, v, pais.porQue[d]!.fontes)[0] as any : null;
    const quando = f.fases.length > 1 ? preencher(ROT.quandoPiloto, { de: String(f.fases[0].de), ate: String(f.fases[0].ate), fim: String(f.fases[f.fases.length - 1].ate) })
      : preencher(ROT.quandoSemPiloto, { fim: String(d.startsWith('A') ? f.mesesLit : f.mesesGov) });
    const quanto = comCusto.length ? (v.porUnidade ? preencher(ROT.quantoUnidade, { total: v.totalDesafio, porUnidade: v.porUnidade, unidade: (v as any).unidade }) : preencher(ROT.quantoSo, { total: v.totalDesafio })) : t(ROT.aDefinir);
    const resp5 = [porQue ? porQue.txt : preencher(C.porQue, v), oque.length ? maiuscula(listaFrase(oque)) + '.' : t(ROT.aDefinir), preencher(C.onde, v),
      preencher(filtra(C.quem, f)[0] || '', v), quando, preencher(filtra(C.como, f)[0] || '', v), quanto];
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
      const dados = d === 'A11' ? [[t('Professores'), F.n(f.escala.professores.v || 0), f.escala.professores.fonte || '']] : [];
      sec('situacao', ROT.situacao, [...(dados.length ? [{ k: 'tabela', cab: [t(ROT.dadosCalculados), '', ''], linhas: dados } as Bloco] : []), { k: 'p', txt: t(ROT.aLevantar) }, { k: 'lista', itens: C.aLevantar.map(x => t(x)) }], C.chamadas.situacao);
    }
    if (!comCusto.length) {
      sec('propoe', ROT.propoe, [{ k: 'dec', txt: t(ROT.nenhumaOpcao) }]);
      return this.fechar(d, C, n, secoes, v);
    }
    sec('propoe', ROT.propoe, [{ k: 'tabela', cab: ROT.tabPropoe.map(x => t(x)), larg: ['34%', '42%', '24%'], linhas: comCusto.map(o => [t(o.rotulo), op(o.id) ? preencher(op(o.id).mudaNaPratica, v) : t(ROT.aDefinir), op(o.id)?.tamanho ? preencher(op(o.id).tamanho!, v) : '—']) }]);
    const passos = filtra(C.passos, f);
    sec('comoFazer', ROT.comoFazer, passos.length ? [{ k: 'passos', itens: passos.map(p => ({ acao: preencher(p.acao, v), detalhe: preencher(p.detalhe, v), responsavel: p.responsavel ? preencher(ROT.responsavel, { r: t(p.responsavel) }) : undefined, produto: preencher(ROT.produto, { p: t(p.produto) }) })) }] : [], C.chamadas.comoFazer);
    sec('quantoCusta', ROT.quantoCusta, this.quantoCusta(comCusto, v), C.chamadas.quantoCusta);
    const riscos = filtra(C.riscos, f).slice(0, 4);
    sec('riscos', ROT.riscos, riscos.length ? [{ k: 'tabela', cab: ROT.tabRiscos.map(x => t(x)), larg: ['38%', '62%'], linhas: riscos.map(x => [t(x.se), t(x.fazer)]) }] : []);
    const ind = filtra(C.indicadores, f);
    if (ind.length) { const cab = ROT.tabMedir.map(x => t(x)); if (f.fases.length > 1) cab[3] = t(ROT.tabMedirPiloto);
      sec('comoMedir', ROT.comoMedir, [{ k: 'tabela', cab, larg: ['20%', '35%', '15%', '30%'], linhas: ind.map(i => [t(i.nome), t(i.como), i.partida ? preencher(i.partida, v) : t(ROT.aDefinir), i.meta ? t(i.meta) : t(ROT.aDefinir)]) },
        ...(ind.some(i => i.propostaDaFerramenta) ? [{ k: 'nota', txt: t(ROT.notaMetas) } as Bloco] : [])], C.chamadas.comoMedir); }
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
      const bl: Bloco[] = [{ k: 'p', txt: preencher(ROT.deForaLista, { lista: listaFrase(fora.map(x => minuscula(t(rotuloCatalogo(x))))) }) }];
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
      case 'decisaoPiloto': {
        if (f.fases.length < 2 || !f.opcoes.some(o => o.id === ID.avalProf)) return null;
        const B = BLOCOS.decisaoPiloto;
        return { titulo: B.titulo, blocos: [{ k: 'cartoes', itens: B.cartoes.map(([a, b2]) => ({ titulo: t(a), txt: t(b2) })) }] };
      }
    }
    void v; return null;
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
      bl.push({ k: 'tabela', cab: ROT.tabOpcoes.map(x => t(x)), num: true, linhas: ops.map(o => [t(o.rotulo), F.m(o.capex), F.m(o.opex + o.uso), o.total === null ? t(ROT.aDefinir) : F.m(o.total)]), total: [t('Total'), '', '', v.totalDesafio] });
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
  const capitulos = (o.so || f.desafios).map(d => M.capituloDesafio(d)).filter(Boolean) as CapituloModelo[];
  // fontes numeradas pela ordem em que aparecem no relatório já montado
  const nova = new Map<number, number>(), ordem = (refs?: number[]) => refs?.forEach(r => { if (!nova.has(r)) nova.set(r, nova.size + 1); });
  for (const c of capitulos) for (const s of c.secoes) for (const b of s.blocos) { ordem((b as any).refs); if (b.k === 'q5') b.itens.forEach(x => ordem(x.refs)); }
  const troca = (refs?: number[]) => refs?.map(r => nova.get(r) as number).sort((a, b) => a - b);
  for (const c of capitulos) for (const s of c.secoes) for (const b of s.blocos) { if ((b as any).refs) (b as any).refs = troca((b as any).refs); if (b.k === 'q5') b.itens.forEach(x => { if (x.refs) x.refs = troca(x.refs); }); }
  const fontes = [...M.refs.entries()].filter(([, n]) => nova.has(n)).map(([id, n]) => ({ n: nova.get(n) as number, titulo: t(FONTES[id].titulo), url: FONTES[id].url, conferida: FONTES[id].conferida })).sort((a, b) => a.n - b.n);
  return { titulo: t('Plano de IA na educação'), pais: f.pais.nome, capitulos, fontes, avisos: M.avisos };
}
export type { ConteudoOpcao, ConteudoPais };
