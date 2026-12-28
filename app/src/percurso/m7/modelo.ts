// Modelo 7: composição do relatório em três camadas (GER-06), num documento neutro (seções e blocos) que a tela e o
// PDF desenham da mesma forma. Os textos são regras determinísticas sobre o PlanInput e o Resultado (IA-01, IA-02);
// nenhum número é calculado aqui além de proporções para os gráficos.
import { t } from '../textos';
import type { PlanInput, Resultado, CostLine, Situation, OptionPlan, Deliverable, ValidationIssue } from './tipos';
import { somar } from './motor';
import { dataExibicao } from './deEstado';

export type Grafico =
  | { g: 'barras'; itens: { rotulo: string; valor: number; txt: string; forte?: boolean; sub?: string }[] }
  | { g: 'colunas'; itens: { rotulo: string; sub?: string; valor: number; txt: string; claro?: boolean }[] }
  | { g: 'mensal'; valores: number[]; destaque?: number[]; txtMax: string; rotulo: string }
  | { g: 'gantt'; meses: number; linhas: { rotulo: string; de: number; ate: number; tipo: 'papel' | 'entrega' | 'revisao'; txt?: string; pendente?: boolean; marcas?: number[] }[] }
  | { g: 'pilha'; partes: { rotulo: string; valor: number; txt: string }[] }
  | { g: 'caminho'; passos: { rotulo: string; nome: string }[] };
export type Bloco =
  | { k: 'p'; txt: string; forte?: boolean; nota?: boolean }
  | { k: 'lista'; itens: { txt: string; chip?: string; chipTipo?: 'ok' | 'pend' | 'info' }[] }
  | { k: 'kv'; itens: [string, string][] }
  | { k: 'tabela'; cab: string[]; linhas: string[][]; alinhar?: ('l' | 'r')[]; total?: string[]; titulo?: string }
  | { k: 'numeros'; itens: { rotulo: string; valor: string; sub?: string }[] }
  | { k: 'grafico'; gr: Grafico; titulo?: string }
  | { k: 'aviso'; txt: string; tipo?: 'info' | 'pend' }
  | { k: 'links'; itens: { txt: string; href: string }[] }
  | { k: 'duas'; esq: Bloco[]; dir: Bloco[] };
export interface Secao { id: string; titulo: string; kicker?: string; blocos: Bloco[]; revisar?: string }
export interface Camada { id: 'sintese' | 'execucao' | 'memoria'; n: number; titulo: string; desc: string; secoes: Secao[] }
export interface ReportModel {
  titulo: string; subtitulo: string; situacao: Situation; situacaoRotulo: string; identificacao: [string, string][];
  camadas: Camada[]; input: PlanInput; res: Resultado; arquivo: string;
}

export const ROTULO_SITUACAO: Record<Situation, string> = { rascunho: 'Rascunho', parcial: 'Parcial', calculado_pendencias: 'Calculado com pendências', completo_revisao: 'Completo para revisão' };
const pctTxt = (bp: number) => (Math.round(bp) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 }) + '%';
/** AJ-19: texto livre sem ponto final duplicado */
const semPonto = (s: string) => String(s || '').trim().replace(/[.;:\s]+$/, '');
const minuscula = (s: string) => s ? s.charAt(0).toLocaleLowerCase() + s.slice(1).replace(/\.$/, '') : s;
const ADEF = () => t('a definir');

export interface Fmt { m: (minor: number) => string; n: (v: number) => string; data: string }

/** Rótulo de meses relativos (sem data de início) ou do mês civil (com data). */
function rotMes(inp: PlanInput, m: number): string {
  if (!inp.context.startDate) return t('mês {m}', { m });
  const [a, mm] = inp.context.startDate.split('-').map(Number), d = new Date(a, mm - 1 + m - 1, 1);
  try { return new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(d); } catch { return t('mês {m}', { m }); }
}
const faixa = (inp: PlanInput, de: number | null, ate: number | null) => (de && ate ? (de === ate ? rotMes(inp, de) : rotMes(inp, de) + ' – ' + rotMes(inp, ate)) : ADEF());

export function modeloDe(inp: PlanInput, res: Resultado, F: Fmt): ReportModel {
  const dataG = dataExibicao(inp.geradoEm, inp.fuso);
  const H = res.horizonte, T = res.totais, sel = inp.selections.filter(s => s.active && s.optionId !== '__comum');
  const linhas = res.linhas.filter(l => l.completeness !== 'inactive');
  const ok = linhas.filter(l => l.completeness === 'complete');
  const pend = linhas.filter(l => l.completeness === 'pending' || l.completeness === 'invalid');
  const parcial = T.parcial, situ = res.situacao;
  const rotCusto = parcial ? t('Total conhecido, parcial') : t('Custo estimado');
  const nOpc = sel.length === 1 ? t('1 opção') : t('{n} opções', { n: sel.length });
  const desafios = [...new Set(sel.map(s => s.challenge))];
  const nDes = desafios.length === 1 ? t('1 desafio') : t('{n} desafios', { n: desafios.length });
  const rede = inp.context.rede || inp.context.paisNome || t('a rede');
  const ops = sel.map(s => inp.optionPlans[s.optionId]).filter(Boolean) as OptionPlan[];
  const ents = (op: OptionPlan) => op.deliverables.filter(d => !d.retirada);
  const todasEnts = ops.flatMap(ents);
  const estadoEnt = (d: Deliverable) => d.confirmationStatus === 'confirmed' ? t('confirmada') : t('proposta');
  const mesesTxt = t('{n} meses', { n: H });
  const horizonteTxt = inp.context.startDate ? mesesTxt + ' (' + faixa(inp, 1, H) + ')' : mesesTxt + ' · ' + t('meses relativos: sem data de início, o ano 1 vai do mês 1 ao 12');
  const area = (x: string) => x.trim() || t('Área responsável a designar');
  const issuesOrd = res.issues.filter(i => i.severity !== 'aviso');
  const cen = (id: string) => res.sensibilidade.find(c => c.id === id);
  const ad = (id: string) => linhas.find(l => l.id === id && l.kind === 'additional');
  const roles = linhas.filter(l => l.kind === 'role');
  const rolesInp = new Map(inp.roles.map(r => [r.id, r]));
  const L2 = (id: string) => '#m7-' + id;
  // códigos curtos e estáveis das linhas (L = pessoas, C = compras, V = valores de outras opções)
  const cod = new Map<string, string>(); { let a = 0, b = 0, c = 0; for (const l of linhas) cod.set(l.id, l.kind === 'role' ? 'L' + (++a) : l.kind === 'purchase' ? 'C' + (++b) : l.kind === 'generic' ? 'V' + (++c) : l.rotulo); }
  const codigos = (ids: string[]) => { const cs = ids.map(i => cod.get(i) || i), out: string[] = []; let k = 0;
    while (k < cs.length) { const m0 = /^([LCV])(\d+)$/.exec(cs[k]); let j = k; if (m0) while (j + 1 < cs.length) { const m1 = /^([LCV])(\d+)$/.exec(cs[j + 1]); if (!m1 || m1[1] !== m0[1] || +m1[2] !== +m0[2] + (j + 1 - k)) break; j++; }
      out.push(j > k + 1 ? cs[k] + '–' + cs[j] : j === k + 1 ? cs[k] + ', ' + cs[j] : cs[k]); k = j + 1; }
    return out.join(', '); };

  // ======================================================= camada 1: síntese para decisão
  const s1: Secao[] = [];
  const caminho: Bloco = { k: 'grafico', gr: { g: 'caminho', passos: sel.length === 1
    ? [{ rotulo: t('Prioridade'), nome: sel[0].priority }, { rotulo: t('Desafio'), nome: sel[0].challenge }, { rotulo: t('Categoria'), nome: sel[0].categoryN + ' ' + sel[0].category }, { rotulo: t('Opção'), nome: sel[0].option }]
    : [{ rotulo: t('Prioridade'), nome: sel[0]?.priority || '' }, { rotulo: t('Desafios'), nome: nDes }, { rotulo: t('Opções'), nome: nOpc }] } };
  const proposta = sel.length === 1
    ? t('Considera-se a opção “{o}”, da categoria {n} {c}, para {f}.', { o: sel[0].option, n: sel[0].categoryN, c: sel[0].category, f: minuscula(ops[0]?.finalidade || t('finalidade a definir')) })
    : t('Consideram-se {o} em {d}: {lista}.', { o: nOpc, d: nDes, lista: sel.map(s => s.option).join('; ') });
  const abr = inp.context.abrangencia.trim() ? t('Abrangência: {a}.', { a: semPonto(inp.context.abrangencia) }) : t('Abrangência a definir.');
  s1.push({ id: 'proposta', titulo: t('Proposta'), revisar: 'opcoes', blocos: [{ k: 'p', txt: proposta, forte: true }, { k: 'p', txt: t('Para: {r}.', { r: semPonto(rede) }) + ' ' + abr }, ...(ops[0]?.limites && sel.length === 1 ? [{ k: 'p', txt: ops[0].limites, nota: true } as Bloco] : [])] });

  const conf = todasEnts.filter(d => d.confirmationStatus === 'confirmed').length;
  s1.push({ id: 'entregas', titulo: t('Resultado e entregas'), revisar: 'entregas', blocos: todasEnts.length ? [
    { k: 'lista', itens: todasEnts.map(d => ({ txt: d.title, chip: estadoEnt(d), chipTipo: d.confirmationStatus === 'confirmed' ? 'ok' : 'pend' })) },
    { k: 'p', nota: true, txt: conf === todasEnts.length ? t('Todas as entregas foram confirmadas pela rede.') : conf ? t('{c} de {n} entregas confirmadas; as demais são propostas que a rede precisa validar.', { c: conf, n: todasEnts.length }) : t('As entregas são propostas e ainda precisam ser confirmadas pela rede.') },
  ] : [{ k: 'aviso', tipo: 'pend', txt: t('Entregas a definir.') }] });

  const ganttEnt = todasEnts.map(d => ({ rotulo: d.id + ' ' + d.title, de: (d.startMonth as number) || d.sugeridoInicio || 0, ate: (d.endMonth as number) || d.sugeridoFim || 0, tipo: 'entrega' as const, pendente: d.confirmationStatus !== 'confirmed' })).filter(x => x.de && x.ate);
  const excl = ops.map(o => o.exclusoes).filter(Boolean);
  s1.push({ id: 'prazo', titulo: t('Prazo e abrangência'), revisar: 'execucao', blocos: [{ k: 'duas', esq: [
    { k: 'kv', itens: [[t('Horizonte'), horizonteTxt], [t('Nível'), inp.context.nivel ? t(NIVEIS[inp.context.nivel]) : ADEF()], [t('Abrangência'), inp.context.abrangencia || ADEF()], ...(excl.length ? [[t('Exclusões'), excl.join('; ')] as [string, string]] : [])] },
    ...(ganttEnt.some(g => g.pendente) ? [{ k: 'p', nota: true, txt: t('Prazos tracejados são sugestões ainda não confirmadas.') } as Bloco] : []),
  ], dir: ganttEnt.length ? [{ k: 'grafico', gr: { g: 'gantt', meses: H, linhas: ganttEnt } }] : [] }] });

  const anos = T.porAno.map(a => ({ rotulo: t('Ano {n}', { n: a.ano }), sub: inp.context.startDate ? faixa(inp, a.de, a.ate) : t('meses {a} a {b}', { a: a.de, b: a.ate }), valor: a.econ, txt: F.m(a.econ) }));
  const semPreco = pend.map(l => l.rotulo);
  const custoTxt = [
    t('{r} de {v} em {m}.', { r: rotCusto, v: F.m(T.econ), m: mesesTxt }),
    t('{d} correspondem às opções e {a} aos adicionais considerados.', { d: F.m(T.direto), a: F.m(T.adicionais) }),
    T.coberto > 0 ? t('Recurso novo estimado: {n}; {c} já cobertos por recursos existentes.', { n: F.m(T.novo), c: F.m(T.coberto) }) : t('No cenário-base, todo o valor exige recurso novo.'),
    t('Média de {x} no período; os desembolsos podem variar entre os meses.', { x: F.m(T.mediaMensal) }),
  ];
  s1.push({ id: 'custo', titulo: t('Custo e recursos'), revisar: 'recursos', blocos: [
    { k: 'numeros', itens: [{ rotulo: rotCusto, valor: F.m(T.econ), sub: mesesTxt }, { rotulo: t('Recurso novo estimado'), valor: F.m(T.novo) }, { rotulo: t('Média no período'), valor: F.m(T.mediaMensal), sub: t('por mês') }] },
    { k: 'duas', esq: [{ k: 'p', txt: custoTxt.join(' ') }, { k: 'p', nota: true, txt: t('Estimativa baseada em referências e premissas descritas na memória de cálculo.') },
      ...(semPreco.length ? [{ k: 'aviso', tipo: 'pend', txt: t('Valor pendente; não incluído no total conhecido: {x}.', { x: semPreco.join('; ') }) } as Bloco] : [])],
      dir: [{ k: 'grafico', titulo: t('Custo por ano'), gr: { g: 'colunas', itens: anos } }, { k: 'grafico', gr: { g: 'pilha', partes: [{ rotulo: t('Opções'), valor: T.direto, txt: F.m(T.direto) }, { rotulo: t('Adicionais'), valor: T.adicionais, txt: F.m(T.adicionais) }] } }] },
  ] });

  // incertezas: até três, as de maior relevância para a próxima decisão, com impacto só quando calculável
  const inc: { txt: string; v?: number }[] = [];
  if (pend.length) inc.push({ txt: t('{n} componente(s) sem valor: o total conhecido é parcial.', { n: pend.length }) });
  const sal = cen('salarios');
  if (!inp.confirmations.premissas && sal) inc.push({ txt: t('Equipe, prazos e salários ainda não confirmados: custos salariais 10% maiores somariam {v}.', { v: F.m(sal.diferenca) }), v: sal.diferenca });
  const tz = cen('taxa_zero');
  if (!inp.confirmations.adicionais) inc.push({ txt: tz ? t('Rota de execução a confirmar: sem intermediário, a taxa administrativa ({v}) não existiria.', { v: F.m(-tz.diferenca) }) : t('Percentuais dos custos adicionais a confirmar.'), v: tz ? -tz.diferenca : undefined });
  const condicoes = ops.flatMap(o => o.dependencies.filter(d => d.situacao === 'condicao'));
  if (todasEnts.length && conf < todasEnts.length) inc.push({ txt: t('{n} de {t} entregas ainda são propostas: áreas responsáveis e prazos a confirmar.', { n: todasEnts.length - conf, t: todasEnts.length }) });
  if (condicoes.length) inc.push({ txt: t('Condições externas assumidas para o planejamento: {x}.', { x: condicoes.map(d => semPonto(d.texto) + (d.responsavel ? ' (' + semPonto(d.responsavel) + (d.quando ? ', ' + semPonto(d.quando) : '') + ')' : '')).join('; ') }) });
  if (!todasEnts.length) inc.push({ txt: t('Entregas a definir.') });
  if (!res.continuidade.semBase && !inp.continuity.confirmed) inc.push({ txt: t('Continuidade depois do plano a decidir (cenário de {v} por {m} meses).', { v: F.m(res.continuidade.total), m: res.continuidade.meses }) });
  const inc3 = inc.slice(0, 3);
  // AJ-19: gráfico de variação (cenários), com o sinal de cada mudança no total
  const varia = [sal ? { rotulo: t('Salários +10%'), d: sal.diferenca } : null, tz ? { rotulo: t('Taxa administrativa zero'), d: tz.diferenca } : null].filter(Boolean) as { rotulo: string; d: number }[];
  s1.push({ id: 'incertezas', titulo: t('Principais incertezas'), revisar: 'revisao', blocos: [{ k: 'duas', esq: [{ k: 'lista', itens: inc3.map(x => ({ txt: x.txt })) }],
    dir: varia.length ? [{ k: 'grafico', titulo: t('Variação no total em cenários hipotéticos'), gr: { g: 'barras', itens: varia.map((x, i) => ({ rotulo: x.rotulo, valor: Math.abs(x.d), txt: (x.d >= 0 ? '+' : '−') + F.m(Math.abs(x.d)), forte: i === 0 })) } }] : [] }] });

  const pedido = inp.decisionRequest.informado ? inp.decisionRequest.texto : t('Validar escopo e premissas para concluir o planejamento.');
  const passos: string[][] = [];
  if (!inp.confirmations.premissas || !inp.confirmations.adicionais) passos.push([t('Validar entregas, prazos, composição da equipe e bases dos adicionais'), area(inp.context.responsavel), t('Agora')]);
  if (todasEnts.some(d => d.confirmationStatus !== 'confirmed')) passos.push([t('Confirmar entregas e áreas executoras e de aceite'), area(inp.context.responsavel), t('Antes de concluir o planejamento')]);
  for (const d of condicoes) passos.push([t('Acompanhar a condição: {x}', { x: semPonto(d.texto) }), d.responsavel ? semPonto(d.responsavel) : t('Área responsável a designar'), d.quando ? semPonto(d.quando) : t('a definir')]);
  passos.push([t('Comparar custo e entregas com o plano'), area(inp.context.responsavel), t('A cada {n} meses', { n: inp.reviewEveryMonths })]);
  if (!res.continuidade.semBase) passos.push([t('Decidir sobre a continuidade dos componentes que permanecem'), area(inp.context.responsavel), t('Antes do mês {m}', { m: H })]);
  s1.push({ id: 'decisao', titulo: t('Decisão e próximos passos'), revisar: 'revisao', blocos: [
    { k: 'aviso', tipo: 'info', txt: t('Pedido: {p}', { p: pedido }) + (inp.decisionRequest.condicoes ? ' ' + t('Condições: {c}', { c: inp.decisionRequest.condicoes }) : '') },
    ...(inp.approval ? [{ k: 'p', nota: true, txt: t('Aprovação registrada pelo usuário em {d} ({e}; origem: {o}).', { d: inp.approval.data || '—', e: inp.approval.escopo || '—', o: inp.approval.origem || '—' }) } as Bloco] : []),
    { k: 'tabela', cab: [t('Ação'), t('Área responsável'), t('Quando')], linhas: passos },
  ] });
  s1.push({ id: 'aprofundar', titulo: t('Aprofundamento'), blocos: [{ k: 'links', itens: [...sel.map(s => ({ txt: t('Ficha da opção: {o}', { o: s.option }), href: L2('op-' + s.optionId) })), { txt: t('Memória de cálculo'), href: '#m7-memoria' }] }] });

  // ======================================================= camada 2: execução e orçamento
  const s2: Secao[] = [];
  const fx = inp.currency.fx;
  s2.push({ id: 'contexto', titulo: t('Contexto e hierarquia'), revisar: 'contexto', blocos: [{ k: 'duas', esq: [{ k: 'kv', itens: [
    [t('Rede'), inp.context.rede || ADEF()], [t('País'), inp.context.paisNome || ADEF()], [t('Nível'), inp.context.nivel ? t(NIVEIS[inp.context.nivel]) : ADEF()],
    [t('Responsável pelo plano'), area(inp.context.responsavel)], [t('Horizonte'), horizonteTxt],
    [t('Moeda'), inp.currency.code + (fx && inp.currency.code !== 'USD' ? ' · ' + t('câmbio {r} por US$ ({s}, {d})', { r: F.n(fx.rate || 0), s: fx.status === 'atual' ? t('cotação do dia') : fx.status === 'informada' ? t('informado no caso') : t('referência de {d}', { d: fx.date }), d: fx.source }) : '')],
  ] }], dir: [caminho] }, ...(inp.context.quantidades.length ? [{ k: 'tabela', cab: [t('Referência'), t('Quantidade'), t('Origem')], linhas: inp.context.quantidades.map(q => [q.rotulo, q.valor === null ? '—' : F.n(q.valor), q.origem + (q.nacional ? ' · ' + t('referência nacional, não representa automaticamente a rede') : '')]) } as Bloco] : [])] });

  for (const s of sel) {
    const op = inp.optionPlans[s.optionId]; if (!op) continue;
    const ls = ok.filter(l => l.optionId === s.optionId || l.allocations?.some(a => a.optionId === s.optionId && l.kind !== 'additional'));
    const direto = T.porOpcao[s.optionId] || 0;
    const adOp = somar(ok.filter(l => l.kind === 'additional').map(l => l.allocations?.find(a => a.optionId === s.optionId)?.amountMinor || 0));
    const es = ents(op);
    const rs = roles.filter(l => l.optionId === s.optionId);
    const gantt = [
      ...rs.filter(l => l.completeness === 'complete').map(l => { const r = rolesInp.get(l.id)!; const de = r.startMonth as number, ate = de + (r.durationMonths as number) - 1; return { rotulo: l.rotulo, de, ate, tipo: 'papel' as const, txt: pctTxt(r.dedicationBp as number) }; }),
      ...es.map(d => ({ rotulo: d.id, de: (d.startMonth as number) || d.sugeridoInicio || 0, ate: (d.endMonth as number) || d.sugeridoFim || 0, tipo: 'entrega' as const, pendente: d.confirmationStatus !== 'confirmed' })).filter(x => x.de && x.ate),
    ];
    const revisoes = Array.from({ length: Math.floor(H / inp.reviewEveryMonths) }, (_, i) => (i + 1) * inp.reviewEveryMonths);
    const deps = op.dependencies;
    const blocos: Bloco[] = [
      { k: 'p', txt: t('Escopo') + ': ' + (op.finalidade || t('finalidade a definir')) + (op.abrangencia ? ' ' + t('Abrangência: {a}.', { a: op.abrangencia }) : '') },
      ...(op.limites ? [{ k: 'p', nota: true, txt: op.limites } as Bloco] : []),
      ...(op.exclusoes ? [{ k: 'p', txt: t('Exclusões') + ': ' + op.exclusoes } as Bloco] : []),
      ...(deps.length ? [{ k: 'lista', itens: deps.map(d => ({ txt: d.texto + (d.opcaoRelacionada ? ' · ' + (d.selecionada ? t('opção selecionada no plano') : t('opção não selecionada; o custo não está incluído')) : ''), chip: d.situacao === 'resolvida' ? t('resolvida') : d.situacao === 'condicao' ? t('assumida como condição') + (d.responsavel ? ' · ' + semPonto(d.responsavel) : '') + (d.quando ? ' · ' + semPonto(d.quando) : '') : t('a resolver'), chipTipo: d.situacao === 'pendente' ? 'pend' : 'ok' })) } as Bloco] : []),
      { k: 'tabela', titulo: t('Entregas'), cab: [t('ID'), t('Entrega e critério de aceite'), t('Evidência'), t('Prazo'), t('Executa / aceita'), t('Situação')],
        linhas: es.length ? es.map(d => [d.id, d.title + ' — ' + (d.acceptanceCriterion || ADEF()), d.evidence || ADEF(),
          d.startMonth && d.endMonth ? faixa(inp, d.startMonth as number, d.endMonth as number) : d.sugeridoInicio ? faixa(inp, d.sugeridoInicio, d.sugeridoFim || d.sugeridoInicio) + ' (' + t('sugestão') + ')' : ADEF(),
          area(d.executor) + ' / ' + area(d.approver), estadoEnt(d)]) : [['—', t('Entregas a definir.'), '', '', '', '']] },
      { k: 'p', txt: t('Forma de execução considerada: {x}.', { x: t(EXECUCAO[op.execucao]) }) + (op.atividades.length ? ' ' + t('Atividades: {a}.', { a: op.atividades.map(minuscula).join('; ') }) : '') },
      ...(gantt.length ? [{ k: 'grafico', titulo: t('Cronograma: papéis (com dedicação) e entregas'), gr: { g: 'gantt', meses: H, linhas: [...gantt, ...(revisoes.length ? [{ rotulo: t('Revisões'), de: revisoes[0], ate: revisoes[0], tipo: 'revisao' as const, marcas: revisoes }] : [])] } } as Bloco] : []),
      ...(rs.length ? [{ k: 'tabela', titulo: t('Equipe e recursos'), cab: [t('Papel'), t('Nº'), t('Ded.'), t('Meses'), t('Já coberto'), t('Subtotal')], alinhar: ['l', 'r', 'r', 'l', 'r', 'r'],
        linhas: rs.map(l => { const r = rolesInp.get(l.id)!; return [l.rotulo, String(r.quantity ?? '—'), typeof r.dedicationBp === 'number' ? pctTxt(r.dedicationBp) : '—', typeof r.startMonth === 'number' && typeof r.durationMonths === 'number' ? t('{a} a {b}', { a: r.startMonth, b: r.startMonth + r.durationMonths - 1 }) + ' (' + t(REGRA[r.durationRule]) + ')' : ADEF(), typeof r.coveredBp === 'number' ? pctTxt(r.coveredBp) : '0%', l.completeness === 'complete' ? F.m(l.amountMinor) : t('pendente')]; }) } as Bloco] : []),
      { k: 'duas', esq: [{ k: 'kv', itens: [[t('Custo direto'), F.m(direto)], [t('Adicionais atribuídos (rateio)'), F.m(adOp)], [t('Total da opção'), F.m(direto + adOp)]] },
        { k: 'p', nota: true, txt: t('O rateio dos adicionais mostra a parte de cada opção; não soma de novo no total do plano.') }],
        dir: [{ k: 'grafico', titulo: t('Maiores componentes'), gr: { g: 'barras', itens: ls.filter(l => l.kind !== 'additional').sort((a, b) => b.amountMinor - a.amountMinor).slice(0, 6).map((l, i) => ({ rotulo: l.rotulo, valor: l.amountMinor, txt: F.m(l.amountMinor), forte: i === 0 })) } }] },
      { k: 'tabela', titulo: t('Riscos'), cab: [t('Risco'), t('Consequência'), t('Mitigação'), t('Prazo'), t('Responsável')],
        linhas: op.risks.length ? op.risks.map(r => [r.descricao, r.consequencia, r.mitigacao, r.prazo || ADEF(), r.responsavel || (r.sugerido ? t('sugerida: {a}', { a: r.sugerido }) : t('Área responsável a designar'))]) : [[t('Riscos a definir.'), '', '', '', '']] },
      { k: 'tabela', titulo: t('Acompanhamento'), cab: [t('Indicador'), t('Tipo'), t('Inicial'), t('Alvo'), t('Prazo'), t('Fonte'), t('Responsável')],
        linhas: op.indicators.length ? op.indicators.map(i => (i.dispensa || '').trim() ? [i.nome, i.tipo === 'execucao' ? t('execução') : t('resultado'), t('dispensado: {m}', { m: semPonto(i.dispensa as string) }), '—', '—', '—', '—'] : [i.nome, i.tipo === 'execucao' ? t('execução') : t('resultado'), i.inicial || ADEF(), i.alvo || ADEF(), i.prazo || ADEF(), i.fonte || ADEF(), area(i.responsavel)]) : [[t('Indicadores a definir.'), '', '', '', '', '', '']] },
      { k: 'p', nota: true, txt: t('Revisões sugeridas a cada {n} meses: {l} ({k} no total). Concluir documentos não comprova, por si só, redução de risco, conformidade ou efeito educacional.', { n: inp.reviewEveryMonths, l: revisoes.map(m => rotMes(inp, m)).join(', '), k: revisoes.length }) },
      { k: 'links', itens: [{ txt: t('Revisar dados desta opção'), href: '#/m7/entregas/' + s.optionId }, { txt: t('Ver o cálculo detalhado'), href: '#m7-memoria-pessoas' }] },
    ];
    s2.push({ id: 'op-' + s.optionId, kicker: s.categoryN + ' · ' + s.category, titulo: s.option, revisar: 'entregas', blocos });
  }

  const adics = linhas.filter(l => l.kind === 'additional');
  const nomeBase = (l: CostLine) => (l.basisLineIds || []).map(id => { const x = linhas.find(y => y.id === id); return x?.kind === 'additional' ? x.rotulo : null; }).filter(Boolean);
  const descBase = (l: CostLine) => { const a = inp.additions.find(x => x.id === l.id)!; return a.basis.map(b => b === 'trabalho' ? t('trabalho de pessoas') : b === 'diretos' ? t('custos diretos das opções') : (inp.additions.find(x => x.id === b)?.rotulo || b)).join(' + '); };
  s2.push({ id: 'adicionais', titulo: t('Custos adicionais'), revisar: 'recursos', blocos: [
    { k: 'tabela', cab: [t('Adicional'), t('Percentual'), t('Base'), t('Valor da base'), t('Valor'), t('Situação')], alinhar: ['l', 'r', 'l', 'r', 'r', 'l'],
      linhas: adics.map(l => { const a = inp.additions.find(x => x.id === l.id)!; return [l.rotulo, a.enabled ? pctTxt(l.rateBp || 0) : '—', a.enabled ? descBase(l) : t('não se aplica'), a.enabled ? F.m(l.baseMinor || 0) : '—', F.m(l.amountMinor), a.confirmationStatus === 'confirmed' && inp.confirmations.adicionais ? t('confirmado') : t('padrão a confirmar')]; }),
      total: [t('Total dos adicionais'), '', '', '', F.m(T.adicionais), ''] },
    { k: 'p', nota: true, txt: t('Os indiretos e a taxa administrativa não entram na base um do outro. A taxa só existe se houver intermediário; com execução pelo próprio órgão, ela não se aplica. Padrões de viagens, indiretos e taxa não são decisões tomadas.') + (nomeBase(adics[0] || ({} as any)).length ? '' : '') },
  ] });

  const meses = T.mensal, maxM = Math.max(...meses, 1);
  const cls = (k: keyof typeof T.porClasse) => T.porClasse[k];
  s2.push({ id: 'tempo', titulo: t('Orçamento no tempo'), revisar: 'recursos', blocos: [
    { k: 'grafico', titulo: t('Custo por mês (adicionais acompanham suas bases)'), gr: { g: 'mensal', valores: meses, rotulo: inp.context.startDate ? '' : t('meses relativos'), txtMax: F.m(maxM) } },
    { k: 'tabela', titulo: t('Custo econômico por ano e classe'), cab: [t('Período'), t('Investimento'), t('Operação'), t('Consumo medido'), t('Total')], alinhar: ['l', 'r', 'r', 'r', 'r'],
      linhas: T.porAno.map(a => { const k = somar(ok.map(l => somar(l.months.slice(a.de - 1, a.ate).map((v, i) => classeMes(l, v)[0])))); const u = somar(ok.map(l => somar(l.months.slice(a.de - 1, a.ate).map(v => classeMes(l, v)[2])))); return [t('Ano {n}', { n: a.ano }) + ' (' + faixa(inp, a.de, a.ate) + ')', F.m(k), F.m(a.econ - k - u), F.m(u), F.m(a.econ)]; }),
      total: [t('Total'), F.m(cls('investment')), F.m(cls('operation')), F.m(cls('measured_consumption')), F.m(T.econ)] },
    { k: 'tabela', titulo: t('Recurso novo e custo econômico'), cab: [t('Período'), t('Custo econômico'), t('Já coberto'), t('Recurso novo')], alinhar: ['l', 'r', 'r', 'r'],
      linhas: T.porAno.map(a => [t('Ano {n}', { n: a.ano }), F.m(a.econ), F.m(a.econ - a.novo), F.m(a.novo)]), total: [t('Total'), F.m(T.econ), F.m(T.coberto), F.m(T.novo)] },
    { k: 'p', nota: true, txt: t('Investimento, operação e consumo medido são classes do valor; a recorrência é outra coisa: operação com prazo determinado não se repete depois do plano.') },
  ] });

  s2.push({ id: 'contratacao', titulo: t('Contratação e alternativas'), revisar: 'execucao', blocos: [
    { k: 'kv', itens: ops.map(o => [o.rotulo, t(EXECUCAO[o.execucao]) + (o.execucao === 'a_definir' ? '' : ' · ' + t('escolha do usuário'))] as [string, string]) },
    { k: 'p', txt: t('Produtos potencialmente contratáveis: {x}. Critérios técnicos de aceite: os de cada entrega.', { x: todasEnts.length ? todasEnts.map(d => d.title).join('; ') : t('a definir') }) },
    { k: 'p', nota: true, txt: t('O relatório não escolhe modalidade jurídica nem afirma que a contratação está autorizada; a opção continua executável com equipe própria.') },
    { k: 'aviso', tipo: 'info', txt: t('Alternativas não comparadas.') + ' ' + t('Uma comparação exige escopo, critérios, custos e consequências de cada alternativa.') },
  ] });

  const acoes = issuesOrd.slice(0, 18).map(i => [i.nextAction, i.message, i.code === 'TXT-05' ? t('Área responsável a designar') : area(inp.context.responsavel), i.severity === 'erro' ? t('Antes de concluir o planejamento') : t('Próxima revisão'), i.severity === 'erro' ? t('erro a corrigir') : t('pendente')]);
  for (const d of condicoes) acoes.push([t('Acompanhar a condição: {x}', { x: semPonto(d.texto) }), t('Condição externa assumida para o planejamento; continua em aberto.'), d.responsavel ? semPonto(d.responsavel) : t('Área responsável a designar'), d.quando ? semPonto(d.quando) : t('a definir'), t('condição')]);
  s2.push({ id: 'acoes', titulo: t('Decisões pendentes e plano de ação'), revisar: 'revisao', blocos: acoes.length
    ? [{ k: 'tabela', cab: [t('Ação'), t('Motivo'), t('Responsável'), t('Momento'), t('Situação')], linhas: acoes }, ...(issuesOrd.length > 18 ? [{ k: 'p', nota: true, txt: t('Mais {n} pendências na revisão do plano.', { n: issuesOrd.length - 18 }) } as Bloco] : [])]
    : [{ k: 'p', txt: t('Nenhuma pendência material registrada.') }] });

  // ======================================================= camada 3: memória de cálculo
  const s3: Secao[] = [];
  const fx2 = fx ? [[t('Câmbio'), F.n(fx.rate || 0) + ' ' + inp.currency.code + '/US$ · ' + fx.source + ' · ' + (fx.status === 'atual' ? t('cotação do dia') + ' ' + fx.date : fx.status === 'informada' ? t('informado no caso') : t('referência de {d}', { d: fx.date }) + ' (' + t('não é a cotação atual') + ')')] as [string, string]] : [];
  s3.push({ id: 'parametros', titulo: t('Parâmetros globais'), blocos: [{ k: 'kv', itens: [[t('Moeda'), inp.currency.code + ' · ' + t('{n} casas, arredondamento por linha, metade para cima', { n: inp.currency.minorUnitDigits })], ...fx2,
    [t('Horizonte'), horizonteTxt], [t('Localidade'), [inp.context.paisNome, inp.context.rede].filter(Boolean).join(' · ') || ADEF()],
    [t('Versões'), t('schema {a} · catálogo {b} · motor {c} · conteúdo {d} · referências: {e}', { a: inp.versions.schema, b: inp.versions.catalogo, c: inp.versions.motor, d: inp.versions.conteudo, e: inp.versions.referencias })],
    [t('Revisão do plano'), String(inp.revision) + ' · ' + t('gerado em {d}', { d: dataExibicao(inp.geradoEm, inp.fuso, true) + (inp.fuso ? ' (' + inp.fuso + ')' : '') })]] }] });

  s3.push({ id: 'memoria-pessoas', titulo: t('Trabalho de pessoas'), blocos: [
    { k: 'p', txt: t('Fórmula: pessoas × dedicação × meses do papel × custo mensal por pessoa. Custo mensal = salário-base × atualização × (1 + prêmio) × encargos.') + ' ' + t('O custo depende da equipe, dos prazos e dos valores salariais utilizados; não é um preço igual para todos os países.') },
    // AJ-08/AJ-10: identificação dos componentes e fatores do custo mensal em tabelas ligadas pelo ID
    { k: 'tabela', titulo: t('Componentes'), cab: [t('ID'), t('Papel'), t('Nº × ded. × meses'), t('Custo mensal'), t('Subtotal'), t('Origem do custo mensal')], alinhar: ['l', 'l', 'l', 'r', 'r', 'l'],
      linhas: roles.map(l => { const r = rolesInp.get(l.id)!;
        const st = typeof r.startMonth === 'number' && typeof r.durationMonths === 'number' ? t('{q} × {d} × {m} (meses {a} a {b})', { q: String(r.quantity), d: pctTxt(r.dedicationBp as number), m: r.durationMonths, a: r.startMonth, b: r.startMonth + r.durationMonths - 1 }) : ADEF();
        return [cod.get(l.id) || '', l.rotulo, st, typeof r.monthlyMinor === 'number' ? F.m(r.monthlyMinor) : t('pendente'), l.completeness === 'complete' ? F.m(l.amountMinor) : l.completeness === 'invalid' ? t('inválido') : t('pendente'),
          t(ORIGEM_CUSTO[r.originType] || ORIGEM[r.originType]) + ' · ' + (r.confirmationStatus === 'confirmed' ? t('informado') : t('a confirmar'))]; }),
      total: [t('Trabalho de pessoas'), '', '', '', F.m(T.trabalho), ''] },
    { k: 'tabela', titulo: t('Fatores do custo mensal'), cab: [t('ID'), t('Salário-base'), t('Atualização'), t('Prêmio'), t('Encargos'), t('Custo mensal')], alinhar: ['l', 'r', 'r', 'r', 'r', 'r'],
      linhas: roles.map(l => { const r = rolesInp.get(l.id)!, sp = r.salaryParameters || {} as any;
        return [cod.get(l.id) || '', sp.baseMinor != null ? F.m(sp.baseMinor) + (sp.ano ? ' (' + sp.ano + ')' : '') + (sp.baseCurrency === 'USD' && inp.currency.code !== 'USD' ? ' · ' + t('de US$') : '') : '—',
          sp.inflacaoFator ? '× ' + F.n(Math.round(sp.inflacaoFator * 1000) / 1000) : '—', sp.premioPct ? '+' + sp.premioPct + '%' : '—', sp.encargosFator ? '× ' + F.n(Math.round(sp.encargosFator * 1000) / 1000) : '—',
          typeof r.monthlyMinor === 'number' ? F.m(r.monthlyMinor) : t('pendente')]; }) },
    { k: 'tabela', titulo: t('Proveniência dos fatores'), cab: [t('Fator'), t('Fonte, série e território'), t('Ano do dado'), t('Transformação'), t('Linhas')],
      linhas: provenienciaDe(inp, roles, rolesInp, cod, codigos) },
    { k: 'p', nota: true, txt: t('Equipe: {p} pessoas; dedicação simultânea máxima de {f} em tempo integral; esforço total de {pm} pessoas-mês. O máximo simultâneo não é um esforço constante em todo o horizonte.', { p: F.n(res.esforco.pessoas), f: F.n(res.esforco.fteMax), pm: F.n(res.esforco.pessoasMes) }) },
  ] });
  const compras = linhas.filter(l => l.kind === 'purchase' || l.kind === 'generic');
  if (compras.length) s3.push({ id: 'memoria-compras', titulo: t('Serviços, aquisições e outros valores'), blocos: [{ k: 'tabela', cab: [t('ID'), t('Item'), t('Quantidade × preço'), t('Periodicidade'), t('Meses'), t('Classe'), t('Subtotal')], alinhar: ['l', 'l', 'l', 'l', 'l', 'l', 'r'],
    linhas: compras.map(l => { const i = l.inputs; const per = l.kind === 'generic' ? t('distribuição uniforme (hipótese editável)') : i.pricePeriod === 'once' ? t('compra única') : i.pricePeriod === 'month' ? t('por mês') : t('por ano');
      return [cod.get(l.id) || '', l.rotulo, l.kind === 'generic' ? t('valor calculado pela ferramenta') : (i.quantity ?? '—') + ' × ' + (typeof i.unitPriceMinor === 'number' ? F.m(i.unitPriceMinor) + (i.originalCurrency && i.originalCurrency !== inp.currency.code ? ' ' + i.originalCurrency + (i.fx ? ' × ' + F.n(Number(i.fx)) : '') : '') : t('pendente')), per,
        l.kind === 'generic' ? t('1 a {h}', { h: H }) : String(i.startMonth ?? '—') + (i.pricePeriod === 'once' ? '' : ' + ' + (i.durationMonths ?? '—')), t(CLASSE[l.costClass]), l.completeness === 'complete' ? F.m(l.amountMinor) : l.completeness === 'inactive' ? '—' : t('Valor pendente; não incluído no total conhecido.')]; }) }] });

  s3.push({ id: 'memoria-adicionais', titulo: t('Custos adicionais: bases e fórmulas'), blocos: [{ k: 'tabela', cab: [t('Adicional'), t('Taxa'), t('Linhas da base'), t('Valor da base'), t('Fórmula'), t('Valor')], alinhar: ['l', 'r', 'l', 'r', 'l', 'r'],
    linhas: adics.map(l => [l.rotulo, pctTxt(l.rateBp || 0), codigos(l.basisLineIds || []) || '—', F.m(l.baseMinor || 0), pctTxt(l.rateBp || 0) + ' × ' + F.m(l.baseMinor || 0), F.m(l.amountMinor)]) },
    { k: 'p', nota: true, txt: t('Incidência: os adicionais acompanham, mês a mês, as linhas que lhes dão base. IDs das linhas: os da tabela de pessoas e de serviços.') }] });

  // AJ-09: todas as linhas que a tabela soma, com subtotais
  const linhaRec = (l: CostLine) => [(cod.get(l.id) && l.kind !== 'additional' ? cod.get(l.id) + ' ' : '') + l.rotulo, l.amountMinor ? pctTxt(l.coveredMinor / l.amountMinor * 10000) : '0%', F.m(l.amountMinor), F.m(l.coveredMinor), F.m(l.newMinor)];
  const sub = (rot: string, ls: CostLine[]) => [rot, '', F.m(somar(ls.map(l => l.amountMinor))), F.m(somar(ls.map(l => l.coveredMinor))), F.m(somar(ls.map(l => l.newMinor)))];
  const recP = ok.filter(l => l.kind === 'role'), recO = ok.filter(l => l.kind !== 'role');
  s3.push({ id: 'memoria-recursos', titulo: t('Recursos existentes'), blocos: [{ k: 'tabela', cab: [t('Componente'), t('Parcela coberta'), t('Custo econômico'), t('Já coberto'), t('Recurso novo')], alinhar: ['l', 'r', 'r', 'r', 'r'],
    linhas: [...recP.map(linhaRec), sub(t('Subtotal de pessoas'), recP), ...recO.map(linhaRec), sub(t('Adicionais e outros componentes'), recO)], total: [t('Total geral'), '', F.m(T.econ), F.m(T.coberto), F.m(T.novo)] },
    { k: 'p', nota: true, txt: t('Recurso novo = valor econômico × parcela que exige recurso novo; parcela coberta = valor econômico − recurso novo. Um papel existente continua no custo econômico.') }] });

  // distribuição temporal em faixas de meses com o mesmo valor
  // faixas de meses com o mesmo conjunto de linhas ativas; centavos de arredondamento aparecem como intervalo
  const faixas: string[][] = [];
  const ativos = (k: number) => ok.filter(l => l.months[k] > 0).map(l => l.id).join('|');
  const intervalo = (xs: number[]) => { const a = Math.min(...xs), b = Math.max(...xs); return a === b ? F.m(a) : F.m(a) + ' – ' + F.m(b); };
  for (let i = 0; i < H;) { let j = i; while (j + 1 < H && ativos(j + 1) === ativos(i)) j++;
    faixas.push([faixa(inp, i + 1, j + 1), intervalo(meses.slice(i, j + 1)), intervalo(T.mensalNovo.slice(i, j + 1)), String(j - i + 1), F.m(somar(meses.slice(i, j + 1)))]); i = j + 1; }
  s3.push({ id: 'memoria-tempo', titulo: t('Distribuição temporal'), blocos: [{ k: 'tabela', cab: [t('Meses'), t('Por mês'), t('Recurso novo por mês'), t('Nº de meses'), t('Soma')], alinhar: ['l', 'r', 'r', 'r', 'r'], linhas: faixas, total: [t('Total do horizonte'), '', '', String(H), F.m(T.econ)] },
    { k: 'p', nota: true, txt: t('Resíduos de centavos são alocados pelo método dos maiores restos, com desempate pela ordem cronológica; a soma dos meses é exatamente o total.') }] });

  const C = res.continuidade;
  s3.push({ id: 'memoria-continuidade', titulo: t('Continuidade'), blocos: C.semBase ? [{ k: 'aviso', tipo: 'pend', txt: t('Continuidade financeira a definir.') }] : [
    { k: 'p', txt: (C.confirmada ? t('Continuidade confirmada pelo usuário por {m} meses.', { m: C.meses }) : t('Cenário de continuidade a confirmar, sem obrigação de gasto: {m} meses.', { m: C.meses })) + ' ' + t('Componentes elegíveis: {x}.', { x: C.linhas.filter(l => l.kind !== 'additional').map(l => l.rotulo).join('; ') }) },
    { k: 'tabela', cab: [t('Componente'), t('Valor no cenário')], alinhar: ['l', 'r'], linhas: C.linhas.map(l => [l.rotulo, F.m(l.amountMinor)]), total: [t('Total do cenário'), F.m(C.total)] },
    { k: 'p', nota: true, txt: t('Elaboração de norma, criação de material e compras iniciais não se repetem como gasto anual.') }] });

  s3.push({ id: 'memoria-fontes', titulo: t('Fontes'), blocos: [{ k: 'tabela', cab: [t('Fonte'), t('Função'), t('Ano / consulta'), t('Transformação e limitações'), t('Usada em')],
    linhas: inp.fontes.map(f => [f.titulo + (f.url ? ' — ' + f.url : ''), t(NATUREZA[f.natureza]), String(f.ano ?? '—'), [f.transformacao, f.limitacoes].filter(Boolean).join(' · ') || '—', codigos(linhas.filter(l => l.sourceIds.includes(f.id)).map(l => l.id)) || (f.natureza === 'cambio' ? t('conversões') : t('referência contextual'))]) },
    { k: 'p', nota: true, txt: t('Graus A, B e C são categorias metodológicas da ferramenta (A: dado do país; B: estimativa regional ou referência publicada; C: convenção da ferramenta); não são percentuais de precisão. A presença de fonte oficial não torna o custo final uma observação oficial.') }] });

  s3.push({ id: 'memoria-sensibilidade', titulo: t('Sensibilidade'), blocos: [
    { k: 'tabela', cab: [t('Cenário'), t('Variável alterada'), t('Total'), t('Diferença')], alinhar: ['l', 'l', 'r', 'r'], linhas: res.sensibilidade.map(c => [c.rotulo, c.variavel, F.m(c.total), (c.diferenca >= 0 ? '+' : '−') + F.m(Math.abs(c.diferenca))]) },
    { k: 'grafico', gr: { g: 'barras', itens: res.sensibilidade.map(c => ({ rotulo: c.rotulo, valor: Math.abs(c.diferenca), txt: (c.diferenca >= 0 ? '+' : '−') + F.m(Math.abs(c.diferenca)) })) } },
    { k: 'p', nota: true, txt: t('Cenários hipotéticos de sensibilidade; não representam intervalo de confiança.') + ' ' + t('Cada cenário recalcula todo o demonstrativo, inclusive os adicionais, e mantém as demais premissas fixas. Taxa zero é uma hipótese de forma de execução, não prova de que ela é viável.') + (parcial ? ' ' + t('Plano parcial: a análise vale só para a parcela calculável; os componentes sem valor continuam fora.') : '') }] });

  s3.push({ id: 'memoria-reconciliacao', titulo: t('Reconciliação'), blocos: [{ k: 'tabela', cab: [t('Identidade'), t('Soma'), t('Total'), t('Fecha')], alinhar: ['l', 'r', 'r', 'l'], linhas: identidadesDe(inp, res).map(i => [i.nome, F.m(i.a), F.m(i.b), i.ok ? '✓' : '✗']) },
    { k: 'p', nota: true, txt: t('Todas as identidades são conferidas na menor unidade monetária (centavos).') }] });

  const titulo = inp.context.nome;
  const sitR = t(ROTULO_SITUACAO[situ]);
  return {
    titulo, situacao: situ, situacaoRotulo: sitR,
    subtitulo: [inp.context.rede, inp.context.paisNome].filter(Boolean).join(' · ') + (inp.context.rede || inp.context.paisNome ? ' · ' : '') + t('revisão {r}', { r: inp.revision }) + ' · ' + dataG,
    identificacao: [[t('Plano'), titulo], [t('Situação'), sitR], [t('Gerado em'), dataExibicao(inp.geradoEm, inp.fuso, true) + (inp.fuso ? ' (' + inp.fuso + ')' : '')], [t('Aplicação'), inp.versions.app], [t('Motor de cálculo'), inp.versions.motor], [t('Catálogo de opções'), inp.versions.catalogo], [t('Conteúdo do relatório'), inp.versions.conteudo], [t('Revisão do plano'), String(inp.revision)]],
    camadas: [
      { id: 'sintese', n: 1, titulo: t('Síntese para decisão'), desc: t('O que se propõe, o que será entregue, quanto custa, o que ainda falta e o que se pede.'), secoes: s1 },
      { id: 'execucao', n: 2, titulo: t('Execução e orçamento'), desc: t('Fichas das opções, cronograma, orçamento no tempo, adicionais e plano de ação.'), secoes: s2 },
      { id: 'memoria', n: 3, titulo: t('Memória de cálculo'), desc: t('Cada linha de custo, suas bases, fontes, sensibilidade e reconciliação.'), secoes: s3 },
    ],
    input: inp, res, arquivo: 'relatorio-governanca-' + (inp.planId || 'plano'),
  };
}

/** AJ-01: as identidades do demonstrativo e a igualdade com o plano principal da ferramenta (mesma conta). */
export function identidadesDe(inp: PlanInput, res: Resultado) {
  const plano = (inp as any).__planoMinor, ativa = (inp as any).__govAtiva;
  return [...res.identidades, ...(ativa && typeof plano === 'number' ? [{ nome: t('Plano principal = relatório'), ok: plano === res.totais.econ, a: plano, b: res.totais.econ }] : [])];
}
/** parte de um valor mensal de uma linha em cada classe [investimento, operação, consumo] */
function classeMes(l: CostLine, v: number): [number, number, number] {
  const sp = (l as any).classSplit as Record<string, number> | undefined;
  if (sp && l.amountMinor) { const k = Math.round(v * (sp.investment || 0) / l.amountMinor), u = Math.round(v * (sp.measured_consumption || 0) / l.amountMinor); return [k, v - k - u, u]; }
  return l.costClass === 'investment' ? [v, 0, 0] : l.costClass === 'measured_consumption' ? [0, 0, v] : [0, v, 0];
}

export const NIVEIS: Record<string, string> = { nacional: 'Nacional', estadual: 'Estadual ou regional', municipal: 'Municipal ou local', institucional: 'Institucional', outro: 'Outro' };
export const EXECUCAO: Record<OptionPlan['execucao'], string> = { a_definir: 'forma de execução a definir', equipe_propria: 'equipe própria', contratar_apoio: 'contratar apoio', combinar: 'equipe própria com apoio contratado' };
const REGRA: Record<string, string> = { option: 'prazo da opção', plan: 'todo o plano', own: 'prazo próprio', informed: 'informado' };
const ORIGEM: Record<string, string> = { user: 'informado pelo usuário', official_statistic: 'estatística oficial', market_reference: 'referência de mercado', study_or_case: 'estudo ou caso', model_assumption: 'premissa da ferramenta', fallback: 'valor de reserva' };
const ORIGEM_CUSTO: Record<string, string> = { official_statistic: 'estimativa composta a partir de estatística oficial', fallback: 'estimativa com valor de reserva', user: 'informado pelo usuário' };
const GRUPO: Record<number, string> = { 1: 'ISCO-08 grupo 1 (diretores e gerentes)', 2: 'ISCO-08 grupo 2 (profissionais das ciências e intelectuais)', 3: 'ISCO-08 grupo 3 (técnicos de nível médio)', 4: 'ISCO-08 grupo 4 (apoio administrativo)' };
/** AJ-10: de onde vem cada fator do custo mensal, com os IDs completos das linhas que o usam. */
function provenienciaDe(inp: PlanInput, roles: CostLine[], ri: Map<string, any>, cod: Map<string, string>, codigos: (ids: string[]) => string): string[][] {
  const out: string[][] = [], pais = inp.context.paisNome || t('país não informado');
  const porPerfil = new Map<number, CostLine[]>();
  for (const l of roles) { const r = ri.get(l.id); if (r?.salaryParameters?.metodo && r.salaryParameters.metodo !== 'informado') porPerfil.set(r.perfil, [...(porPerfil.get(r.perfil) || []), l]); }
  for (const [g, ls] of [...porPerfil.entries()].sort((a, b) => a[0] - b[0])) {
    const sp = ri.get(ls[0].id).salaryParameters;
    const orig = sp.metodo === 'pais' ? t('ILOSTAT, salário médio mensal dos empregados por ocupação; {g}; {p}; pesquisa: {f}', { g: t(GRUPO[g]), p: pais, f: sp.fonte || t('não informada') })
      : sp.metodo === 'mediana_regiao' ? t('ILOSTAT: mediana dos países do grupo regional e de renda; {g}', { g: t(GRUPO[g]) }) : t('ILOSTAT: mediana mundial; {g}', { g: t(GRUPO[g]) });
    out.push([t('Salário-base'), orig + ' · ' + t('grau da fonte: {x}', { x: sp.metodo === 'pais' ? 'A' : 'B' }), String(sp.ano ?? t('não informado')),
      (sp.baseCurrency === inp.currency.code ? t('valor original em {m}', { m: inp.currency.code }) : t('valor original em US$ ({v}), convertido pelo câmbio', { v: sp.baseUsd != null ? String(Math.round(sp.baseUsd * 100) / 100) : '—' })), codigos(ls.map(l => l.id))]);
  }
  const usam = (f: (sp: any) => boolean) => codigos(roles.filter(l => { const sp = ri.get(l.id)?.salaryParameters; return sp && f(sp); }).map(l => l.id));
  const inf = usam(sp => !!sp.inflacaoFator); if (inf) out.push([t('Atualização'), t('FMI, World Economic Outlook, inflação ao consumidor (PCPIPCH)'), t('do ano do salário ao ano de referência'), t('produto dos índices anuais'), inf]);
  const enc = usam(sp => !!sp.encargosFator); const fe = inp.fontes.find(f => f.id === 'ssa-encargos');
  if (enc) out.push([t('Encargos'), t('Social Security Programs Throughout the World (SSA e ISSA), contribuição patronal; {p}', { p: pais }), String(fe?.ano ?? t('não informado')), t('1 + taxa patronal; a publicação pode estar defasada em relação ao ano do plano'), enc]);
  const pr = usam(sp => !!sp.premioPct); if (pr) out.push([t('Prêmio'), t('Premissa da ferramenta baseada em Lightcast (2025)'), '2025', t('+28% nos papéis de IA, dados e segurança digital'), pr]);
  out.push([t('Equipe de referência'), t('Premissa da ferramenta (grau C): papéis, pessoas, dedicação e meses'), '—', t('a calibrar com a rede'), codigos(roles.map(l => l.id))]);
  const fx = inp.currency.fx; if (fx && inp.currency.code !== 'USD') out.push([t('Câmbio'), fx.source, fx.date || t('não informado'), t('{r} {m} por US$', { r: String(fx.rate), m: inp.currency.code }), usam(sp => sp.baseCurrency === 'USD') || '—']);
  return out;
}
const CLASSE: Record<string, string> = { investment: 'investimento', operation: 'operação', measured_consumption: 'consumo medido' };
const NATUREZA: Record<string, string> = { preco: 'preço', salario: 'salário', caso_comparativo: 'caso comparativo', premissa: 'premissa', cambio: 'câmbio', encargos: 'encargos', inflacao: 'atualização' };
export const pendenciasDe = (res: Resultado): ValidationIssue[] => res.issues;
