// Relatório dinâmico: fatos(estado) reúne seleção, custos, prazos e respostas, só por leitura do motor de cálculo
// (orcamentoV16). Não produz texto de tela. O que o caso não traz fica nulo, nunca suposto.
import type { Estado14 } from '../../store/tipos';
import { CATEGORIAS } from '../../domain/catalogo_v016.js';
import { temGovernanca, temLetramento, nomePais, paisDoCaso, getTabelaMoedas, lerNumero } from '../../domain';
import { orcamentoV16, taxaV16 } from '../orcamentoV016';
import { comAjustes, type Ajustes } from '../ajustes';
import { chaveOpcao, type LinhaOpcao } from '../custosV017';
import { professoresPais, estudantesLit, escolasLit, valorParametroLit, PARAM_LIT, escalaLit } from '../letramentoV23';
import { custoFormacao, FORMACAO_GOV } from '../formacaoGov';
import { alterarLit } from '../letramento';
import { ORDEM, ID, DEPENDENCIAS } from './regras';
import { SENS, PARTES } from './conteudo/rotulos';
import { TIPO_OPCAO } from '../roteiroGov';
import type { Fatos, Frente, IdDesafio, OpcaoFato, Valor, Grau, Rel9, FaseFato } from './tipos';

type Orc = ReturnType<typeof orcamentoV16>;
const cent = (v: number) => Math.round(v * 100) / 100;
const custoDe = (s: Estado14, f: Frente): Orc | null => ((f === 'governanca' ? temGovernanca(s.ctx) : temLetramento(s.ctx)) ? orcamentoV16(s as any, f) : null);
const conhecido = (o: Orc | null) => (o ? cent(o.informado + o.estimado) : 0);
const totalDe = (s: Estado14) => cent(conhecido(custoDe(s, 'governanca')) + conhecido(custoDe(s, 'letramento')));
/** Opções protegidas (rodada 2, R3): toda a categoria g11 (direitos e salvaguardas), equidade e não discriminação e cópias de segurança. */
export const PROTEGIDAS = (o: { id: string; categoria: string }) => o.categoria === 'g11' || o.id === ID.equidade || o.id === ID.backup;
const desafioDaCategoria = (f: Frente, id: string): IdDesafio => ((CATEGORIAS as any)[f].find((c: any) => c.id === id)?.desafio || '') as IdDesafio;
const FORMACOES = { [ID.curso]: 'professores', [ID.formadores]: 'formadores' } as Record<string, 'professores' | 'formadores'>;
const VIA_LIT: Record<string, OpcaoFato['via']> = { l12: 'parceria', l13: 'contratacao', l14: 'parceria', l15: 'parceria', l21: 'equipe', l22: 'contratacao', l23: 'parceria', l31: 'ato', l32: 'equipe', l33: 'equipe' };
/** como a opção é executada (mesma regra do Modelo 8): tipo da medida na governança, categoria na educação sobre IA */
function viaDe(f: Frente, cat: string, rotulo: string): OpcaoFato['via'] {
  if (f === 'letramento') return VIA_LIT[cat] || 'equipe';
  const x = (TIPO_OPCAO as any)[rotulo];
  return x === 'norma' || x === 'diretriz' || x === 'sandbox' ? 'ato' : x === 'infra' ? 'contratacao' : x === 'formacao' ? 'parceria' : 'equipe';
}
export const CAMPO_PRESENCIAL = 'orcamento.itens.l12.custos.' + chaveOpcao('Formação presencial, online ou híbrida') + '.q.presencial';

/** O pior grau citado na conta da opção (C, B ou A); nulo quando a conta não cita grau. */
function grauDe(l: LinhaOpcao): Grau {
  const txt = [l.memoria, ...(l.conta?.partes || []).map(p => p.texto), ...((l as any).entradas || []).map((e: any) => e.dica || '')].join(' ');
  const g = new Set([...String(txt).matchAll(/grau ([ABC])/g)].map(m => m[1]));
  return g.has('C') ? 'C' : g.has('B') ? 'B' : g.has('A') ? 'A' : null;
}
function valorDe(r: { v: number | null; origem: string }): Valor {
  const o = String(r.origem || '');
  const grau = (/grau ([ABC])/.exec(o)?.[1] || null) as Grau;
  return { v: r.v, origem: /informad/.test(o) ? 'informado' : grau === 'C' ? 'referencia' : 'pais', grau: /informad/.test(o) ? null : grau, fonte: o };
}
/** número de uma entrada do motor: o valor informado ou a sugestão (texto no formato do idioma) */
function entrada(l: LinhaOpcao, id: string): number | null {
  const e = ((l as any).entradas || []).find((x: any) => x.id === id); if (!e) return null;
  if (typeof e.valor === 'number') return e.valor;
  const n = Number(lerNumero(String(e.sugestao ?? ''))); return Number.isFinite(n) ? n : null;
}

export function fatos(s: Estado14): Fatos {
  const orc: Record<Frente, Orc | null> = { governanca: custoDe(s, 'governanca'), letramento: custoDe(s, 'letramento') };
  const frentes = (['governanca', 'letramento'] as Frente[]).filter(f => orc[f]);
  const moeda = orc[frentes[0]]?.moeda || (s.moeda as any)?.cod || 'USD';
  const taxa = taxaV16(moeda, s as any);
  const mesesF: Record<Frente, number> = { governanca: orc.governanca?.fases.reduce((n, x) => n + x.meses, 0) || 0, letramento: orc.letramento?.fases.reduce((n, x) => n + x.meses, 0) || 0 };
  const meses = Math.max(mesesF.governanca, mesesF.letramento);
  const desafios = ORDEM.filter(d => ((s.ctx as any).problemas || []).includes(d));

  // opções escolhidas, com a conta do motor
  const opcoes: OpcaoFato[] = [], adicionais: Fatos['adicionais'] = [], escolhidas = new Set<string>();
  for (const f of frentes) for (const i of orc[f]!.itens) {
    if (i.id === 'adicionais') { for (const l of i.linhas) if ((l.total || 0) > 0) adicionais.push({ chave: l.chave, frente: f, total: cent(l.total as number), porFase: l.porFase || {} }); continue; }
    for (const l of i.linhas) {
      const id = i.id + '.' + chaveOpcao(l.rotulo); escolhidas.add(id);
      const time = l.time || [];
      const fontes = new Map<string, string>();
      for (const p of l.conta?.partes || []) for (const q of p.fontes || []) if (q.url) fontes.set(q.titulo, q.url);
      const op: OpcaoFato = { id, desafio: desafioDaCategoria(f, i.id), categoria: i.id, frente: f, rotulo: l.rotulo, total: l.total === null ? null : cent(l.total), porFase: l.porFase || {},
        equipe: time.map(p => ({ papel: p.papel, qtd: p.qtd, dedicacao: p.dedicacao, meses: (p as any).mesesDentro || p.meses || 0, custo: p.custo || 0 })),
        meses: f === 'letramento' ? mesesF.letramento : time.length ? Math.max(...time.map(p => (p as any).mesesDentro || p.meses || 0)) : mesesF.governanca || null,
        capex: cent((l.capex as number) || 0), opex: cent((l.opex as number) || 0), uso: cent((l.uso as number) || 0), grau: grauDe(l),
        conta: (l.conta?.partes || []).map(p => ({ rotulo: p.rotulo, valor: p.valor, texto: p.texto })), fontes: [...fontes.entries()].map(([titulo, url]) => ({ titulo, url })), via: viaDe(f, i.id, l.rotulo) };
      if (l.grau !== undefined) op.grau = l.grau;
      if (l.total !== null && typeof (l as any).desembolso === 'number') op.existente = cent(Math.max(0, (l.total as number) - (l as any).desembolso));
      // prazo: meses de elaboração (conta do motor) e se a opção segue durante todo o plano
      const mt = op.conta.find(x => x.rotulo === 'Meses de trabalho'), mtn = mt ? Number(String(mt.valor).replace(',', '.')) : NaN;
      op.elaborar = Number.isFinite(mtn) && mtn > 0 ? mtn : null;
      op.continuo = f === 'governanca' && op.elaborar === null && (op.meses || 0) >= mesesF.governanca && mesesF.governanca > 0;
      // rodada 2 (R2, R6, R7): o mesmo cronograma que o motor usou para cobrar a operação contínua
      const ps = f === 'governanca' ? (orc.governanca as any)?.cronograma?.[id] : null;
      if (ps) { const opera = op.conta.some(x => x.rotulo === 'Meses de operação') || op.uso > 0 || op.continuo;
        op.passo = { de: ps.de, elabAte: ps.elabAte, operaDe: opera ? ps.opera : null, excede: ps.excede }; if (ps.elabAte) op.elaborar = ps.elabAte - ps.de + 1; }
      // formação por componentes: os números da conta, pelo próprio motor (custoFormacao)
      const qual = FORMACOES[id];
      if (qual && l.total !== null && orc.letramento) {
        const n = entrada(l, 'pessoas'), h = entrada(l, 'horas'), p = entrada(l, 'presencial');
        if (n && h && p !== null) {
          const fasesCalc = orc.letramento.fases.map(x => ({ id: x.id, nome: x.nome, meses: x.meses, alcance: x.alcance })) as any;
          const r = custoFormacao(s as any, n, h, p / 100, fasesCalc, taxa, moeda, v => String(v), v => String(v));
          const val = (k: number) => Number(r.partes[k]?.valor);
          const hp = h * p / 100;
          op.formacao = { pessoas: n, horas: h, presencial: p, horasPresenciais: hp, dias: hp > 0 ? Math.ceil(hp / FORMACAO_GOV.horasDia) : 0, turmas: Math.max(1, Math.ceil(n / FORMACAO_GOV.turma)),
            partes: [{ rotulo: PARTES.criacao, valor: val(1), classe: 'capex' }, { rotulo: PARTES.instrutores, valor: val(2), classe: 'opex' }, { rotulo: PARTES.sala, valor: val(3), classe: 'opex' },
              { rotulo: PARTES.deslocamento, valor: val(4), classe: 'opex' }, { rotulo: PARTES.coordenacao, valor: val(5), classe: 'opex' }], tempo: r.tempo };
        }
      }
      opcoes.push(op);
    }
  }
  // categoria l11: parâmetros da escala, sem valor próprio
  const litItens = (s.ctx as any).letramento?.orcamento?.itens || {};
  if (orc.letramento) for (const rot of (litItens.l11?.opcoes || []) as string[]) {
    const id = 'l11.' + chaveOpcao(rot); if (escolhidas.has(id)) continue; escolhidas.add(id);
    opcoes.push({ id, desafio: 'A11', categoria: 'l11', frente: 'letramento', rotulo: rot, total: null, porFase: {}, equipe: [], meses: null, capex: 0, opex: 0, uso: 0, grau: null, conta: [], fontes: [], semCusto: 'parametro', via: 'equipe' });
  }
  const naoEscolhidas = (['governanca', 'letramento'] as Frente[]).flatMap(f => (CATEGORIAS as any)[f].filter((c: any) => desafios.includes(c.desafio)).flatMap((c: any) => c.opcoes.map((o: string) => c.id + '.' + chaveOpcao(o)))).filter((x: string) => !escolhidas.has(x));

  const tot = cent(conhecido(orc.governanca) + conhecido(orc.letramento));
  const faltam = frentes.reduce((n, f) => n + (orc[f]!.faltam || 0), 0);
  const porDesafio: Partial<Record<IdDesafio, number>> = {};
  for (const d of desafios) porDesafio[d] = cent(opcoes.filter(o => o.desafio === d).reduce((n, o) => n + (o.total || 0), 0));

  // fases da educação sobre IA: meses corridos e pessoas alcançadas em cada uma
  const prof = valorParametroLit(s as any, PARAM_LIT.professores).v || null;
  let m0 = 0, alcAnt = 0;
  const fases: FaseFato[] = (orc.letramento?.fases || []).map(x => { const de = m0 + 1; m0 += x.meses; const pessoas = prof === null ? null : Math.round(prof * Math.max(0, x.alcance - alcAnt) / 100); alcAnt = Math.max(alcAnt, x.alcance);
    return { id: x.id, nome: x.nome, de, ate: m0, meses: x.meses, alcance: x.alcance, valor: cent(x.informado + x.estimado), pessoas }; });

  // gasto por ano: governança pelos meses de cada papel (o resto, igual no plano); educação sobre IA igual dentro da fase
  const mesG = Array(meses).fill(0) as number[], mesL = Array(meses).fill(0) as number[];
  if (orc.governanca) {
    const H = mesesF.governanca, pes = Array(H).fill(0) as number[], dir = Array(H).fill(0) as number[];
    for (const i of orc.governanca.itens) if (i.id !== 'adicionais') for (const l of i.linhas) {
      if (l.total === null) continue;
      const mm = Array(H).fill(0) as number[]; let soma = 0;
      // rodada 2: o gasto segue o cronograma. A equipe começa quando a opção começa; nuvem, máquinas e curadoria, nos meses de operação
      const ps = (orc.governanca as any).cronograma?.[i.id + '.' + chaveOpcao(l.rotulo)], desl = ps ? ps.de - 1 : 0, op0 = ps && ps.opera > 1 ? Math.min(H, ps.opera) - 1 : 0;
      for (const p of l.time || []) { const n = (p as any).mesesDentro || p.meses || H, a = Math.min(H - 1, ((p as any).inicio || 1) - 1 + desl); const ate = Math.min(H, a + n), q = ate - a; for (let k = a; k < ate; k++) mm[k] += (p.custo || 0) / q; soma += p.custo || 0; }
      for (let k = op0; k < H; k++) mm[k] += (l.total - soma) / (H - op0);
      const parte = l.total ? ((l as any).pessoas ?? l.total) / l.total : 0;
      for (let k = 0; k < H; k++) { dir[k] += mm[k]; pes[k] += mm[k] * parte; }
    }
    const sp = pes.reduce((a, b) => a + b, 0) || 1, ls = orc.governanca.itens.find(i => i.id === 'adicionais')?.linhas.filter(l => (l.total || 0) > 0) || [];
    const v = (c: string) => ls.filter(l => l.chave === c).reduce((n, l) => n + (l.total || 0), 0), outros = ls.filter(l => !['viagens', 'overhead', 'taxa'].includes(l.chave)).reduce((n, l) => n + (l.total || 0), 0);
    const base = dir.map((x, k) => x + v('viagens') * pes[k] / sp), sb = base.reduce((a, b) => a + b, 0) || 1;
    for (let k = 0; k < H; k++) mesG[k] = base[k] + v('overhead') * pes[k] / sp + v('taxa') * base[k] / sb + outros / H;
  }
  for (const x of fases) for (let k = x.de - 1; k < x.ate; k++) mesL[k] += x.valor / x.meses;
  const so = (v: number[], a: number, b: number) => cent(v.slice(a, b).reduce((n, x) => n + x, 0));
  const porAno = Array.from({ length: Math.ceil(meses / 12) }, (_, i) => { const a = i * 12, b = Math.min(meses, a + 12), g = so(mesG, a, b), l = so(mesL, a, b); return { de: a + 1, ate: b, gov: g, lit: l, valor: cent(g + l) }; });
  // fecha ao centavo com o total de cada dimensão (a distribuição mensal arredonda)
  if (porAno.length) { const u = porAno[porAno.length - 1];
    u.gov = cent(u.gov + conhecido(orc.governanca) - porAno.reduce((n, x) => n + x.gov, 0)); u.lit = cent(u.lit + conhecido(orc.letramento) - porAno.reduce((n, x) => n + x.lit, 0));
    for (const x of porAno) x.valor = cent(x.gov + x.lit); }

  // sensibilidade: recalcula o plano inteiro mudando uma premissa por vez (o motor, nunca regra de três)
  const novo = (fn: (e: Estado14) => Estado14, a: Partial<Ajustes> = {}) => comAjustes(a, () => totalDe(fn(s)));
  const lit = (c: string, v: unknown) => (e: Estado14): Estado14 => ({ ...e, ctx: { ...e.ctx, letramento: alterarLit((e.ctx as any).letramento, c, v) } as any });
  const sensibilidade: Fatos['sensibilidade'] = [];
  // incerteza: um valor de referência que pode estar errado (salários); escolha: algo que o gestor decide (P1.3)
  const poe = (id: string, rotulo: string, v: number, vars?: Record<string, number>) => { const d = cent(v - tot); if (Math.abs(d) > tot * 0.0005) sensibilidade.push({ id, rotulo, delta: d, total: v, vars, tipo: /^salarios/.test(id) ? 'incerteza' : 'escolha' }); };
  const curso = opcoes.find(o => o.id === ID.curso);
  let formato: Fatos['formato'] = null;
  if (curso?.formacao) {
    const fo = curso.formacao, cheios = Math.floor(fo.horasPresenciais / FORMACAO_GOV.horasDia), resto = cent(fo.horasPresenciais - FORMACAO_GOV.horasDia * cheios);
    let diaMalUsado: NonNullable<Fatos['formato']>['diaMalUsado'] = null;
    if (resto > 0 && resto <= 2 && cheios >= 1) { const para = FORMACAO_GOV.horasDia * cheios, v = novo(lit(CAMPO_PRESENCIAL, para / fo.horas * 100)); diaMalUsado = { resto, horasPara: para, total: v, economia: cent(tot - v) }; }
    const online = fo.presencial > 0 ? (v => ({ total: v, economia: cent(tot - v) }))(novo(lit(CAMPO_PRESENCIAL, 0))) : null;
    formato = { diaMalUsado, online };
    if (fo.presencial > 0) poe('online', SENS.online, online!.total);
    if (fo.presencial > 10) poe('presencial-10', SENS.presencial, novo(lit(CAMPO_PRESENCIAL, fo.presencial - 10)), { a: fo.presencial, b: fo.presencial - 10 });
    const h = valorParametroLit(s as any, PARAM_LIT.horas).v || 30;
    for (const k of [0.8, 1.2]) poe('horas-' + k, SENS.horas, novo(lit('publicos.A11.horas', { valor: h * k })), { a: h, b: h * k });
  }
  if (prof && orc.letramento) for (const k of [0.8, 1.2]) poe('professores-' + k, k < 1 ? SENS.menosProf : SENS.maisProf, novo(lit('publicos.A11.participantes', { valor: Math.round(prof * k) })));
  poe('sem-taxa', SENS.semTaxa, novo(e => e, { semTaxa: true }));
  for (const k of [0.8, 1.2]) poe('salarios-' + k, k < 1 ? SENS.salMenos : SENS.salMais, novo(e => e, { salario: k }));
  sensibilidade.sort((a, b) => a.delta - b.delta);
  // escolhas para caber no orçamento: retirar uma opção de que nenhuma outra escolhida depende (recalculado pelo motor,
  // com os custos adicionais). Pré-requisitos nunca entram nesta lista.
  const comCusto = opcoes.filter(o => !o.semCusto && (o.total || 0) > 0), ids = new Set(opcoes.map(o => o.id));
  const preReq = new Set(DEPENDENCIAS.filter(d => d.depois.some(x => ids.has(x)) && ids.has(d.antes)).map(d => d.antes));
  const cortes: Fatos['cortes'] = [];
  // rodada 2 (R3): direitos, proteção de crianças e de dados, segurança e não discriminação nunca são sugeridos como corte
  if (comCusto.length > 1) for (const o of comCusto) if (!preReq.has(o.id) && !PROTEGIDAS(o)) { const v = novo(e => e, { linha: { frente: o.frente, rotulo: o.rotulo, fator: 0 } }); cortes.push({ id: o.id, rotulo: o.rotulo, delta: cent(v - tot), total: v }); }
  cortes.sort((a, b) => a.delta - b.delta);
  // começar pelo que destrava o resto (P1.4): só os pré-requisitos escolhidos, com os custos adicionais deles
  const destrava = comCusto.filter(o => preReq.has(o.id));
  const primeiroPasso: Fatos['primeiroPasso'] = destrava.length && destrava.length < comCusto.length
    ? { opcoes: destrava.map(o => o.id), total: novo(e => e, { linhas: comCusto.filter(o => !preReq.has(o.id)).map(o => ({ frente: o.frente, rotulo: o.rotulo, fator: 0 })) }) } : null;

  // dinheiro novo: a cobertura que a governança já registra e a parte já paga informada para a educação sobre IA (rel9)
  const rel9a = ((s.caso as any)?.rel9 || {}) as Rel9;
  const cobGov = (orc.governanca as any)?.existentes || 0;
  // P2.3: por opção vale o maior entre o que "Ajustar a equipe" já cobre e o % informado; nunca a soma dos dois
  const cobLit = cent(Object.entries(rel9a.jaPago || {}).reduce((n, [id, p]) => { const o = opcoes.find(x => x.id === id); return o ? n + Math.max(0, (o.total || 0) * Math.min(100, Math.max(0, p)) / 100 - (o.existente || 0)) : n; }, 0));
  const informouCobertura = cobGov > 0 || Object.keys(rel9a.jaPago || {}).length > 0;
  const adicionaisDet = adicionais.map(a => { const l = orc[a.frente]!.itens.find(i => i.id === 'adicionais')?.linhas.find(x => x.chave === a.chave); const m = /^([\d.,]+)\s*%/.exec(String(l?.memoria || '')); return { ...a, pct: m ? Number(lerNumero(m[1])) : null }; });
  const rel9 = ((s.caso as any)?.rel9 && (s.caso as any).rel9.versao === 1 ? (s.caso as any).rel9 : { versao: 1 }) as Rel9;
  const rel7 = (s.caso as any)?.rel7 || {};
  const soma = (k: 'capex' | 'opex' | 'uso') => cent(frentes.reduce((n, f) => n + ((orc[f] as any)[k] || 0), 0));
  const tab = getTabelaMoedas() as any;
  void escalaLit;
  return {
    pais: { iso: String((s.caso as any)?.pais || ''), nome: (s.caso as any)?.pais ? nomePais(paisDoCaso(s.caso)) : '' }, moeda, cambio: { valor: taxa, data: String(tab?.data || '') },
    coordenacao: String(rel9.coordenacao || rel7?.contexto?.responsavel || '').trim(), inicio: String(rel9.inicio || rel7?.contexto?.inicio || '').trim(),
    desafios, opcoes, naoEscolhidas, total: frentes.length ? tot : null, faltam, porDesafio, adicionais, fases, mesesGov: mesesF.governanca, mesesLit: mesesF.letramento, porAno,
    porFrente: { governanca: conhecido(orc.governanca), letramento: conhecido(orc.letramento) },
    novo: informouCobertura ? cent(tot - cobGov - cobLit) : null, coberto: cent(cobGov + cobLit),
    disponivel: typeof rel9.disponivel === 'number' ? rel9.disponivel : typeof rel7?.orcamento?.disponivel === 'number' ? rel7.orcamento.disponivel : null,
    fonteRecurso: String(rel9.fonteRecurso || rel7?.orcamento?.fonte || ''), adicionaisDet,
    escala: { professores: valorDe(professoresPais(s as any)), estudantes: valorDe(estudantesLit(s as any)), escolas: valorDe(escolasLit(s as any)) },
    sensibilidade, cortes, primeiroPasso, formato, capex: soma('capex'), opex: soma('opex'), uso: soma('uso'), respostas: rel9,
    rel7: { inicio: String(rel7?.contexto?.inicio || ''), responsavel: String(rel7?.contexto?.responsavel || ''), disponivel: typeof rel7?.orcamento?.disponivel === 'number' ? rel7.orcamento.disponivel : null },
  };
}
