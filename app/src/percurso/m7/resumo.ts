// Modelo 7, camada 1: painel e resumo executivo (proposta "Resumo executivo: estrutura e requisitos funcionais").
// Tudo deriva do PlanInput e do Resultado (fonte única); o que não foi registrado aparece como lacuna, nunca inventado.
// Pontuações de prontidão são proporções de critérios explícitos atendidos, não probabilidades.
import { t } from '../textos';
import type { PlanInput, Resultado, OptionPlan, Deliverable, Risco, Selection, CostLine } from './tipos';
import type { Bloco, Secao, Fmt } from './modelo';
import { cadastroDe, type DimIA } from './catalogo';
import { EXPLICACOES_GOV } from '../explicacoesGov';
import { dataExibicao } from './deEstado';

export type NivelRisco = 'baixo' | 'moderado' | 'alto' | 'critico';
export const NIVEL_RISCO: Record<NivelRisco, string> = { baixo: 'Baixo', moderado: 'Moderado', alto: 'Alto', critico: 'Crítico' };
/** escala 1 a 5; limites: baixo 1–3, moderado 4–7, alto 8–14, crítico 15–25 */
export const nivelDe = (p: number, i: number): NivelRisco => { const x = p * i; return x >= 15 ? 'critico' : x >= 8 ? 'alto' : x >= 4 ? 'moderado' : 'baixo'; };
const ORDEM: NivelRisco[] = ['baixo', 'moderado', 'alto', 'critico'];
/** probabilidade e impacto em uso: os informados ou, na falta, a sugestão do cadastro (marcada como sugestão) */
export function piDe(r: Risco): { p: number; i: number; sugerido: boolean } | null {
  if (r.probabilidade && r.impacto) return { p: r.probabilidade, i: r.impacto, sugerido: false };
  if (r.piSugerido) return { p: r.probabilidade || r.piSugerido[0], i: r.impacto || r.piSugerido[1], sugerido: true };
  return null;
}

export type Recomendacao = 'prosseguir' | 'condicionantes' | 'revisar' | 'nao_prosseguir';
export const ROTULO_REC: Record<Recomendacao, string> = { prosseguir: 'Prosseguir', condicionantes: 'Prosseguir com condicionantes', revisar: 'Revisar planejamento', nao_prosseguir: 'Não prosseguir' };
export const SIGNIFICADO_REC: Record<Recomendacao, string> = { prosseguir: 'Requisitos essenciais atendidos.', condicionantes: 'Pendências mitigáveis.', revisar: 'Lacunas relevantes exigem revisão.', nao_prosseguir: 'Impedimentos críticos.' };

export interface Dimensao { id: string; rotulo: string; pct: number; criterios: { txt: string; ok: number }[]; faltam: string[] }

const frac = (a: number, b: number) => (b > 0 ? a / b : 0);
const cheio = (s?: string | null) => !!String(s ?? '').trim();
const ents = (ops: OptionPlan[]) => ops.flatMap(o => o.deliverables.filter(d => !d.retirada));

/** Prontidão por dimensão: média simples dos critérios (cada um de 0 a 1), com o que falta para chegar a 100%. */
export function prontidaoDe(inp: PlanInput, res: Resultado): Dimensao[] {
  const sel = inp.selections.filter(s => s.active && s.optionId !== '__comum');
  const ops = sel.map(s => inp.optionPlans[s.optionId]).filter(Boolean) as OptionPlan[];
  const es = ents(ops), riscos = ops.flatMap(o => o.risks), inds = ops.flatMap(o => o.indicators), deps = ops.flatMap(o => o.dependencies);
  const linhas = res.linhas.filter(l => l.completeness !== 'inactive');
  const dim = (id: string, rotulo: string, cs: { txt: string; ok: number; falta: string }[]): Dimensao => ({ id, rotulo,
    pct: Math.round(100 * cs.reduce((a, c) => a + c.ok, 0) / Math.max(1, cs.length)), criterios: cs.map(c => ({ txt: c.txt, ok: c.ok })), faltam: cs.filter(c => c.ok < 1).map(c => c.falta) });
  const entOk = (f: (d: Deliverable) => boolean) => (es.length ? frac(es.filter(f).length, es.length) : 0);
  const depOk = (d: OptionPlan['dependencies'][number]) => d.situacao === 'resolvida' || (d.situacao === 'condicao' && cheio(d.responsavel) && cheio(d.quando));
  return [
    dim('tecnica', t('Viabilidade técnica'), [
      { txt: t('Entregas com critério de aceite e evidência'), ok: entOk(d => cheio(d.acceptanceCriterion) && cheio(d.evidence)), falta: t('critério de aceite ou evidência em alguma entrega') },
      { txt: t('Entregas com mês de início e de conclusão'), ok: entOk(d => !!d.startMonth && !!d.endMonth), falta: t('prazo de alguma entrega') },
      { txt: t('Entregas confirmadas pela rede'), ok: entOk(d => d.confirmationStatus === 'confirmed'), falta: t('confirmação de entregas') },
    ]),
    dim('financeira', t('Viabilidade financeira'), [
      { txt: t('Componentes com valor conhecido'), ok: frac(linhas.filter(l => l.completeness === 'complete').length, linhas.length), falta: t('valor de algum componente') },
      { txt: t('Equipe, prazos e salários confirmados'), ok: inp.confirmations.premissas ? 1 : 0, falta: t('confirmação das premissas de equipe e salários') },
      { txt: t('Custos adicionais confirmados'), ok: inp.confirmations.adicionais ? 1 : 0, falta: t('confirmação dos custos adicionais') },
      { txt: t('Recurso disponível informado'), ok: inp.orcamento?.disponivelMinor != null ? 1 : 0, falta: t('disponibilidade orçamentária') },
    ]),
    dim('institucional', t('Capacidade institucional'), [
      { txt: t('Responsável pelo plano designado'), ok: cheio(inp.context.responsavel) ? 1 : 0, falta: t('responsável pelo plano') },
      { txt: t('Entregas com área executora e área de aceite'), ok: entOk(d => cheio(d.executor) && cheio(d.approver)), falta: t('área executora ou de aceite em alguma entrega') },
      { txt: t('Dependências resolvidas ou acompanhadas'), ok: deps.length ? frac(deps.filter(depOk).length, deps.length) : 1, falta: t('responsável ou prazo de alguma dependência') },
    ]),
    dim('conformidade', t('Conformidade e governança'), [
      { txt: t('Indicadores definidos ou dispensados com motivo'), ok: inds.length ? frac(inds.filter(i => cheio(i.dispensa) || (cheio(i.inicial) && cheio(i.alvo) && cheio(i.prazo) && cheio(i.responsavel))).length, inds.length) : 0, falta: t('definição de indicadores') },
      { txt: t('Riscos com probabilidade e impacto avaliados pela rede'), ok: riscos.length ? frac(riscos.filter(r => r.probabilidade && r.impacto).length, riscos.length) : 0, falta: t('avaliação de probabilidade e impacto dos riscos') },
      { txt: t('Riscos com responsável e mitigação'), ok: riscos.length ? frac(riscos.filter(r => cheio(r.responsavel) && cheio(r.mitigacao)).length, riscos.length) : 0, falta: t('responsável de algum risco') },
    ]),
    dim('sustentabilidade', t('Sustentabilidade'), [
      { txt: t('Componentes que continuam depois do plano identificados'), ok: res.continuidade.elegiveis.length ? 1 : 0, falta: t('componentes de continuidade') },
      { txt: t('Continuidade confirmada pela rede'), ok: inp.continuity.confirmed ? 1 : 0, falta: t('decisão sobre a continuidade') },
    ]),
  ];
}

/** Recomendação por regras fixas; não substitui a decisão humana. */
export function recomendacaoDe(inp: PlanInput, res: Resultado, dims: Dimensao[]): { rec: Recomendacao; motivos: string[] } {
  const ops = inp.selections.filter(s => s.active && s.optionId !== '__comum').map(s => inp.optionPlans[s.optionId]).filter(Boolean) as OptionPlan[];
  const riscos = ops.flatMap(o => o.risks), niveis = riscos.map(r => { const x = piDe(r); return x ? { r, n: nivelDe(x.p, x.i) } : null; }).filter(Boolean) as { r: Risco; n: NivelRisco }[];
  const criticoSemMit = niveis.filter(x => x.n === 'critico' && !cheio(x.r.mitigacao));
  const pendDeps = ops.flatMap(o => o.dependencies.filter(d => d.situacao === 'pendente'));
  const conds = ops.flatMap(o => o.dependencies.filter(d => d.situacao === 'condicao'));
  const fracas = dims.filter(d => d.pct < 50), medias = dims.filter(d => d.pct < 80);
  const novo = res.totais.novo, disp = inp.orcamento?.disponivelMinor ?? null;
  const m: string[] = [];
  if (res.situacao === 'rascunho' || res.situacao === 'parcial' || criticoSemMit.length || res.issues.some(i => i.severity === 'erro')) {
    if (res.situacao === 'rascunho' || res.situacao === 'parcial') m.push(t('O custo ainda não pode ser calculado por inteiro.'));
    for (const x of criticoSemMit) m.push(t('Risco crítico sem mitigação: {r}.', { r: x.r.descricao }));
    if (res.issues.some(i => i.severity === 'erro')) m.push(t('Há erros de preenchimento a corrigir.'));
    return { rec: 'nao_prosseguir', motivos: m };
  }
  if (res.situacao === 'calculado_pendencias' || fracas.length || pendDeps.length) {
    if (res.situacao === 'calculado_pendencias') m.push(t('O plano tem pendências que impedem a revisão final.'));
    for (const d of fracas) m.push(t('{d} abaixo de 50% ({p}%).', { d: d.rotulo, p: d.pct }));
    if (pendDeps.length) m.push(t('Dependências sem resolução: {x}.', { x: pendDeps.map(d => d.texto).join('; ') }));
    return { rec: 'revisar', motivos: m };
  }
  if (conds.length) m.push(t('Condições externas ainda em aberto: {x}.', { x: conds.map(d => d.texto).join('; ') }));
  const altos = niveis.filter(x => x.n === 'alto' || x.n === 'critico');
  if (altos.length) m.push(t('{n} risco(s) de nível alto ou crítico, com mitigação definida.', { n: altos.length }));
  if (disp == null) m.push(t('Disponibilidade orçamentária não informada.'));
  else if (disp < novo) m.push(t('O recurso disponível não cobre todo o recurso novo.'));
  for (const d of medias) m.push(t('{d} em {p}%.', { d: d.rotulo, p: d.pct }));
  return m.length ? { rec: 'condicionantes', motivos: m } : { rec: 'prosseguir', motivos: [t('Entregas, custos, responsáveis, indicadores e riscos registrados e confirmados.')] };
}

export interface CtxResumo { F: Fmt; H: number; faixa: (de: number | null, ate: number | null) => string; horizonteTxt: string; area: (x: string) => string; semPonto: (s: string) => string; minuscula: (s: string) => string; NIVEIS: Record<string, string>; EXECUCAO: Record<string, string> }

export function resumoExecutivo(inp: PlanInput, res: Resultado, c: CtxResumo): Secao[] {
  const { F, H } = c, T = res.totais, ADEF = () => t('a definir'), NI = () => t('não informado');
  const sel = inp.selections.filter(s => s.active && s.optionId !== '__comum');
  const ops = sel.map(s => inp.optionPlans[s.optionId]).filter(Boolean) as OptionPlan[];
  const es = ents(ops), riscos = ops.flatMap(o => o.risks), inds = ops.flatMap(o => o.indicators), deps = ops.flatMap(o => o.dependencies);
  const cads = sel.map(s => cadastroDe(s.optionPt || ''));
  const semTec = cads.length > 0 && cads.every(k => k.semTecnologia) && !inp.purchases.length;
  const linhas = res.linhas.filter(l => l.completeness === 'complete');
  const soma = (f: (l: CostLine) => boolean) => linhas.filter(f).reduce((a, l) => a + l.amountMinor, 0);
  const pct = (v: number, tot = T.econ) => (tot > 0 ? Math.round(v / tot * 100) : 0) + '%';
  const est = inp.context.quantidades.find(q => q.valor && /estud|student|élève|estudiant|طالب|学生|wanafunzi/i.test(q.rotulo)) || inp.context.quantidades.find(q => q.valor);
  const benef = est?.valor || null;
  const porBenef = benef ? F.m(Math.round(T.econ / benef)) : null;
  const dims = prontidaoDe(inp, res), { rec, motivos } = recomendacaoDe(inp, res, dims);
  const nivR = riscos.map(r => { const x = piDe(r); return x ? nivelDe(x.p, x.i) : null; }).filter(Boolean) as NivelRisco[];
  const global = nivR.length ? ORDEM[Math.max(...nivR.map(n => ORDEM.indexOf(n)))] : null;
  const piSug = riscos.some(r => { const x = piDe(r); return x?.sugerido; });
  const cont = res.continuidade, anual = cont.semBase || !cont.meses ? 0 : Math.round(cont.total / cont.meses * 12);
  const tco = (anos: number) => T.econ + Math.round(anual * Math.max(0, anos * 12 - H) / 12);
  const disp = inp.orcamento?.disponivelMinor ?? null, deficit = disp == null ? null : Math.max(0, T.novo - disp);
  const taxa = linhas.find(l => l.kind === 'additional' && l.id === 'taxa'), viag = linhas.find(l => l.kind === 'additional' && l.id === 'viagens'), over = linhas.find(l => l.kind === 'additional' && l.id === 'overhead');
  const trab = soma(l => l.kind === 'role'), compras = soma(l => l.kind === 'purchase'), outras = soma(l => l.kind === 'generic');
  const nPessoas = res.esforco.pessoas, conds = deps.filter(d => d.situacao === 'condicao'), pendDeps = deps.filter(d => d.situacao === 'pendente');
  const exec = [...new Set(ops.map(o => o.execucao))];
  const contrata = exec.some(e => e === 'contratar_apoio' || e === 'combinar');
  const meses = c.horizonteTxt;
  const vp = cads.map(k => k.valorPublico ? t(k.valorPublico) : '').filter(Boolean).join(' '), vpTxt = vp ? c.minuscula(vp) + '.' : t('a descrever pela rede.');
  const s: Secao[] = [];

  // ---------- painel executivo
  const trl = semTec ? t('Não se aplica') : NI();
  s.push({ id: 'painel', titulo: t('Painel executivo'), revisar: 'revisao', blocos: [
    { k: 'numeros', itens: [{ rotulo: t('Investimento estimado'), valor: F.m(T.econ), sub: T.parcial ? t('total conhecido, parcial') : t('custo econômico no período') }, { rotulo: t('Duração'), valor: t('{n} meses', { n: H }) },
      { rotulo: t('Beneficiários'), valor: benef ? F.n(benef) : NI(), sub: est ? est.rotulo + (est.nacional ? ' · ' + t('referência nacional') : '') : undefined }, { rotulo: t('Custo por beneficiário'), valor: porBenef || NI(), sub: porBenef ? t('custo total ÷ beneficiários') : undefined }] },
    { k: 'numeros', itens: [{ rotulo: t('Maturidade tecnológica'), valor: trl, sub: semTec ? t('opção sem tecnologia a adquirir ou desenvolver') : t('TRL atual e pretendido') }, { rotulo: t('Entregáveis'), valor: String(es.length), sub: t('{n} confirmados', { n: es.filter(d => d.confirmationStatus === 'confirmed').length }) },
      { rotulo: t('Risco global'), valor: global ? t(NIVEL_RISCO[global]) : t('não avaliado'), sub: global ? (piSug ? t('maior nível; inclui sugestões da ferramenta') : t('maior nível entre os riscos')) : undefined }, { rotulo: t('Recomendação'), valor: t(ROTULO_REC[rec]) }] },
    { k: 'grafico', titulo: t('Prontidão por dimensão'), gr: { g: 'barras', itens: dims.map(d => ({ rotulo: d.rotulo, valor: d.pct, txt: d.pct + '%', forte: d.pct >= 80 })) } },
    { k: 'p', nota: true, txt: t('Cada pontuação é a proporção de critérios atendidos nos dados registrados (critérios na seção Viabilidade); não é probabilidade de sucesso.') },
  ] });

  // ---------- 1 identificação
  s.push({ id: 'identificacao', titulo: t('Identificação'), revisar: 'contexto', blocos: [{ k: 'kv', itens: [
    [t('Projeto'), inp.context.nome], [t('Organização demandante'), [inp.context.rede, inp.context.abrangencia].filter(cheio).map(c.semPonto).join(' · ') || ADEF()],
    [t('País'), inp.context.paisNome || NI()], [t('Nível'), inp.context.nivel ? t(c.NIVEIS[inp.context.nivel]) : ADEF()], [t('Responsável pelo plano'), c.area(inp.context.responsavel)],
    [t('Versão e data'), t('revisão {r}', { r: inp.revision }) + ' · ' + inp.versions.app + ' · ' + dataExibicao(inp.geradoEm, inp.fuso)],
  ] }] });

  // ---------- 2 contexto e justificativa
  const desafios = [...new Map(sel.map(x => [x.challengeId, x])).values()];
  const cats = [...new Map(sel.map(x => [x.categoryId, x])).values()];
  const expl = (pt: string | undefined) => (pt && EXPLICACOES_GOV[pt] ? t(EXPLICACOES_GOV[pt]) : '');
  const ptDe = (lab: string) => Object.keys(EXPLICACOES_GOV).find(k => t(k) === lab);
  const probl = desafios.map(d => { const e = expl(ptDe(d.challenge)); return t('O plano responde ao desafio “{d}”, que trata de {e}', { d: d.challenge, e: e ? c.minuscula(e) + '.' : ADEF() + '.' }); });
  const nec = sel.map((x, i) => { const e = expl(x.optionPt) || cads[i].finalidade; return t('A necessidade institucional está na opção “{o}”: {e}', { o: x.option, e: e ? c.minuscula(t(e)) : ADEF() }); });
  s.push({ id: 'contexto-just', titulo: t('Contexto e justificativa'), revisar: 'opcoes', blocos: [
    { k: 'p', txt: probl.join(' ') },
    { k: 'p', txt: nec.map(z => c.semPonto(z) + '.').join(' ') + ' ' + cats.map(x => { const e = expl(ptDe(x.category)); return e ? t('A categoria {n} {c} reúne {e}', { n: x.categoryN, c: x.category, e: c.minuscula(e.split('. ')[0]) + '.' }) : ''; }).filter(Boolean).join(' ') },
    { k: 'p', txt: t('Do ponto de vista estratégico, o plano se alinha à prioridade “{p}”, no desafio “{d}”.', { p: sel[0]?.priority || '', d: desafios.map(d => d.challenge).join('”, “') }) },
  ] });

  // ---------- 3 objeto e objetivos
  const res_ = inds.filter(i => i.tipo === 'resultado' && !cheio(i.dispensa));
  s.push({ id: 'objeto', titulo: t('Objeto e objetivos'), revisar: 'opcoes', blocos: [
    { k: 'p', txt: t('O objeto do plano é {x}.', { x: (ops.length ? ops.map(o => t('a opção “{o}”, para {f}', { o: o.rotulo, f: c.minuscula(o.finalidade || ADEF()) })).join('; ') : sel.map(x => x.option).join('; ') || ADEF()) }) + ' ' + (!exec.length || (exec.length === 1 && exec[0] === 'a_definir') ? t('A forma de execução (equipe própria, apoio contratado ou combinação) ainda está a definir.') : t('Forma de execução: {x}.', { x: exec.map(e => t(c.EXECUCAO[e])).join('; ') })) },
    { k: 'p', txt: t('O objetivo estratégico é acompanhado por: {x}.', { x: res_.length ? res_.map(i => '“' + i.nome + '”' + (cheio(i.alvo) ? ' ' + t('de {a} para {b} até {p}', { a: i.inicial || '—', b: i.alvo, p: i.prazo || ADEF() }) : '')).join('; ') : t('resultado a definir') }) + ' '
      + (es.length ? t('No plano operacional, as {n} entregas terminam até {m}, começando por {e}.', { n: es.length, m: c.faixa(Math.max(...es.map(d => (d.endMonth as number) || d.sugeridoFim || 0)), Math.max(...es.map(d => (d.endMonth as number) || d.sugeridoFim || 0))), e: c.minuscula(es[0].title) }) : t('As entregas operacionais ainda estão a definir.')) },
  ] });

  // ---------- 4 escopo
  const rolesTxt = inp.roles.filter(r => sel.some(x => x.optionId === r.optionId)).map(r => r.rotulo).join(', ');
  const limites = ops.map(o => [o.limites, o.exclusoes ? t('Exclusões') + ': ' + o.exclusoes : ''].filter(Boolean).join(' ')).filter(Boolean);
  s.push({ id: 'escopo', titulo: t('Escopo'), revisar: 'entregas', blocos: [
    { k: 'kv', itens: [[t('Componentes'), t('equipe de {n} pessoas ({r})', { n: nPessoas, r: rolesTxt || ADEF() }) + (inp.purchases.length ? '; ' + t('{n} item(ns) adquirido(s)', { n: inp.purchases.length }) : '') + (viag || over || taxa ? '; ' + t('viagens, custos indiretos e taxa, quando se aplicam') : '')],
      [t('Serviços'), ops.flatMap(o => o.atividades).map(c.minuscula).join('; ') || ADEF()]] },
    { k: 'tabela', cab: [t('Entregável'), t('Critério de aceite'), t('Prazo')], linhas: es.length ? es.map(d => [d.id + ' ' + d.title, d.acceptanceCriterion || ADEF(), c.faixa(d.startMonth as number || d.sugeridoInicio || null, d.endMonth as number || d.sugeridoFim || null)]) : [[t('Entregas a definir.'), '', '']] },
    ...(limites.length ? [{ k: 'p', nota: true, txt: t('O escopo tem limites: {x}', { x: c.minuscula(limites.join(' ')) + '.' }) } as Bloco] : []),
  ] });

  // ---------- 5 beneficiários
  s.push({ id: 'beneficiarios', titulo: t('Beneficiários'), revisar: 'contexto', blocos: [
    { k: 'p', txt: t('Abrangência: {a}.', { a: c.semPonto(inp.context.abrangencia || ADEF()) }) + ' ' + (benef ? t('O custo equivale a {v} por pessoa, tomando como referência: {b}.', { v: porBenef!, b: (est!.rotulo || '').toLocaleLowerCase() }) : t('Público-alvo não quantificado.')) },
    ...(inp.context.quantidades.length ? [{ k: 'tabela', cab: [t('Público'), t('Quantidade'), t('Custo por pessoa ou unidade'), t('Origem')], alinhar: ['l', 'r', 'r', 'l'], linhas: inp.context.quantidades.map(q => [q.rotulo, q.valor ? F.n(q.valor) : '—', q.valor ? F.m(Math.round(T.econ / q.valor)) : '—', q.origem + (q.nacional ? ' · ' + t('referência nacional') : '')]) } as Bloco] : []),
    { k: 'p', txt: t('Como impacto esperado, {x}', { x: vpTxt }) },
    ...(inp.context.quantidades.some(q => q.nacional) ? [{ k: 'p', nota: true, txt: t('Quantidades de referência nacional: não representam automaticamente a rede abrangida; o custo por pessoa é uma ordem de grandeza.') } as Bloco] : []),
  ] });

  // ---------- 6 estratégia de procurement
  const viaInter = !!taxa && taxa.amountMinor > 0;
  s.push({ id: 'procurement', titulo: t('Estratégia de procurement'), revisar: 'execucao', blocos: [
    { k: 'kv', itens: [
      [t('Modelo de contratação'), exec.map(e => t(c.EXECUCAO[e])).join('; ') || ADEF()],
      [t('Rota de execução'), viaInter ? t('por intermediário (agência ou organismo), com taxa administrativa de {p}', { p: pct(taxa!.amountMinor, taxa!.baseMinor || 1) }) : t('execução direta, sem taxa de intermediário')],
      [t('Modalidade'), t('a definir pela área de compras, conforme as regras do país')],
      [t('Lotes possíveis'), es.length ? es.map(d => d.id + ' ' + d.title).join('; ') : ADEF()],
    ] },
    { k: 'p', txt: contrata ? t('O apoio contratado traz competências que a equipe não tem, e os critérios de aceite de cada entrega servem de base para o termo de referência.') : t('Com equipe própria, a contratação se limita a apoios pontuais, e os critérios de aceite de cada entrega servem de base se houver contratação.') },
    { k: 'p', nota: true, txt: t('O relatório não escolhe modalidade jurídica nem afirma que a contratação está autorizada.') },
  ] });

  // ---------- 7 alternativas e value for money
  const tz = res.sensibilidade.find(x => x.id === 'taxa_zero');
  const alt: { nome: string; inv: number; novo: number; t3: number; t5: number; impl: string; vant: string; lim: string }[] = [
    { nome: t('Plano proposto'), inv: T.econ, novo: T.novo, t3: tco(3), t5: tco(5), impl: t('{n} meses', { n: H }), vant: t('cobre todas as entregas e mantém o que é essencial depois do plano'), lim: conds.length ? t('depende de {n} condição(ões) externa(s)', { n: conds.length }) : t('exige a equipe descrita') },
    ...(viaInter && tz ? [{ nome: t('Execução direta'), inv: tz.total, novo: Math.max(0, T.novo + tz.diferenca), t3: tco(3) + tz.diferenca, t5: tco(5) + tz.diferenca, impl: t('{n} meses', { n: H }), vant: t('sem taxa de intermediário ({v} a menos)', { v: F.m(-tz.diferenca) }), lim: t('exige capacidade própria de contratar e gerir a equipe') }] : []),
    ...(anual > 0 ? [{ nome: t('Plano sem continuidade'), inv: T.econ, novo: T.novo, t3: T.econ, t5: T.econ, impl: t('{n} meses', { n: H }), vant: t('sem custo depois do mês {m}', { m: H }), lim: t('regras e procedimentos podem ficar sem responsável depois do plano') }] : []),
    { nome: t('Não fazer'), inv: 0, novo: 0, t3: 0, t5: 0, impl: '—', vant: t('nenhum gasto'), lim: t('o problema descrito continua sem resposta') },
  ];
  s.push({ id: 'alternativas', titulo: t('Análise de alternativas e value for money'), revisar: 'recursos', blocos: [
    { k: 'tabela', cab: [t('Critério'), ...alt.map(a => a.nome)], alinhar: ['l', ...alt.map(() => 'r' as const)], linhas: [
      [t('Investimento no período'), ...alt.map(a => F.m(a.inv))], [t('Recurso novo'), ...alt.map(a => F.m(a.novo))],
      [t('TCO em 3 anos'), ...alt.map(a => F.m(a.t3))], [t('TCO em 5 anos'), ...alt.map(a => F.m(a.t5))], [t('Implantação'), ...alt.map(a => a.impl)],
    ] },
    { k: 'tabela', cab: [t('Alternativa'), t('Vantagem'), t('Limitação')], linhas: alt.map(a => [a.nome, a.vant, a.lim]) },
    { k: 'p', nota: true, txt: t('TCO = custo do plano mais a continuidade anual ({v} por ano) nos anos seguintes ao horizonte.', { v: F.m(anual) }) + (semTec ? ' ' + t('Desenvolvimento próprio, solução comercial, aberta ou híbrida não se comparam aqui: a opção não envolve tecnologia a adquirir.') : '') },
  ] });

  // ---------- 8 viabilidade
  s.push({ id: 'viabilidade', titulo: t('Viabilidade'), revisar: 'revisao', blocos: [
    { k: 'tabela', cab: [t('Dimensão'), t('Pontuação'), t('Critérios verificados'), t('O que falta')], alinhar: ['l', 'r', 'l', 'l'],
      linhas: dims.map(d => [d.rotulo, d.pct + '%', d.criterios.map(x => x.txt + ' (' + Math.round(x.ok * 100) + '%)').join('; '), d.faltam.join('; ') || '—']) },
    { k: 'p', nota: true, txt: t('Pontuação = média dos critérios da dimensão, cada um de 0% a 100% conforme os dados registrados. Não é probabilidade.') },
  ] });

  // ---------- 9 estimativa financeira
  const comp = [[t('Recursos humanos'), trab], [t('Aquisições'), compras], [t('Outros componentes'), outras], [t('Viagens e missões'), viag?.amountMinor || 0], [t('Custos indiretos'), over?.amountMinor || 0], [t('Taxa administrativa'), taxa?.amountMinor || 0]].filter(x => (x[1] as number) > 0) as [string, number][];
  s.push({ id: 'financeira', titulo: t('Estimativa financeira'), revisar: 'recursos', blocos: [
    { k: 'numeros', itens: [{ rotulo: t('Custo total'), valor: F.m(T.econ), sub: meses.split(' · ')[0] }, { rotulo: t('Diretos'), valor: F.m(T.direto), sub: pct(T.direto) }, { rotulo: t('Indiretos e taxas'), valor: F.m(T.adicionais), sub: pct(T.adicionais) }, { rotulo: t('Recorrente por ano'), valor: anual ? F.m(anual) : '—', sub: t('depois do plano') }] },
    { k: 'duas', esq: [{ k: 'tabela', cab: [t('Composição'), t('Valor'), t('Participação')], alinhar: ['l', 'r', 'r'], linhas: comp.map(([r, v]) => [r, F.m(v), pct(v)]), total: [t('Total'), F.m(T.econ), '100%'] }],
      dir: [{ k: 'grafico', titulo: t('Desembolso por ano'), gr: { g: 'colunas', itens: T.porAno.map(a => ({ rotulo: t('Ano {n}', { n: a.ano }), sub: t('meses {a} a {b}', { a: a.de, b: a.ate }), valor: a.econ, txt: F.m(a.econ) })) } }] },
    { k: 'kv', itens: [
      [t('CapEx e OpEx'), t('investimento {k}; operação {x}; consumo medido {u}', { k: F.m(T.porClasse.investment || 0), x: F.m(T.porClasse.operation || 0), u: F.m(T.porClasse.measured_consumption || 0) })],
      [t('Média mensal'), t('Média de {x} por mês no período; os desembolsos variam entre os meses', { x: F.m(T.mediaMensal) })],
      [t('TCO em 3 e 5 anos'), F.m(tco(3)) + ' · ' + F.m(tco(5))],
      [t('Recurso novo'), F.m(T.novo) + (T.coberto ? ' · ' + t('{v} já cobertos por recursos existentes', { v: F.m(T.coberto) }) : '')],
      [t('Disponibilidade orçamentária'), disp == null ? NI() : F.m(disp) + (inp.orcamento?.fonte ? ' · ' + inp.orcamento.fonte : '')],
      [t('Déficit de financiamento'), deficit == null ? t('não calculável sem a disponibilidade') : deficit > 0 ? F.m(deficit) : t('sem déficit')],
      [t('Contingência'), t('não prevista no cálculo; os cenários de variação estão na memória de cálculo')],
    ] },
  ] });

  // ---------- 10 cronograma
  const gantt = es.map(d => ({ rotulo: d.id + ' ' + d.title, de: (d.startMonth as number) || d.sugeridoInicio || 0, ate: (d.endMonth as number) || d.sugeridoFim || 0, tipo: 'entrega' as const, pendente: d.confirmationStatus !== 'confirmed' })).filter(x => x.de && x.ate);
  const marcos = [...es.map(d => ({ m: (d.endMonth as number) || d.sugeridoFim || 0, txt: t('{e} concluída', { e: d.title }) })), ...Array.from({ length: Math.floor(H / inp.reviewEveryMonths) }, (_, i) => ({ m: (i + 1) * inp.reviewEveryMonths, txt: t('revisão de custo e entregas') }))].filter(x => x.m).sort((a, b) => a.m - b.m);
  s.push({ id: 'cronograma', titulo: t('Cronograma'), revisar: 'execucao', blocos: [
    { k: 'p', txt: t('Duração: {h}.', { h: meses }) },
    ...(gantt.length ? [{ k: 'grafico', gr: { g: 'gantt', meses: H, linhas: gantt } } as Bloco] : []),
    { k: 'p', txt: t('As entregas terminam em: {e}; as revisões de custo e entregas ocorrem em {r}.', { e: es.length ? es.map(d => d.id + ' ' + t('em {m}', { m: c.faixa((d.endMonth as number) || d.sugeridoFim || null, (d.endMonth as number) || d.sugeridoFim || null) })).join('; ') : ADEF(), r: marcos.filter(x => !es.some(d => x.txt.includes(d.title))).map(x => c.faixa(x.m, x.m)).join(', ') || ADEF() }) },
  ] });

  // ---------- 11 equipe e governança
  const papeis = inp.roles.filter(r => sel.some(x => x.optionId === r.optionId) && r.quantity);
  s.push({ id: 'equipe-gov', titulo: t('Equipe e governança'), revisar: 'entregas', blocos: [
    { k: 'tabela', cab: [t('Papel'), t('Pessoas'), t('Dedicação'), t('Meses'), t('Responsabilidade')], alinhar: ['l', 'r', 'r', 'r', 'l'],
      linhas: papeis.map(r => [r.rotulo, String(r.quantity), Math.round((r.dedicationBp as number || 0) / 100) + '%', String(r.durationMonths ?? '—'), r.faz ? t(r.faz) : '—']) },
    { k: 'kv', itens: [[t('Responsável pelo plano'), c.area(inp.context.responsavel)], [t('Aceite das entregas'), [...new Set(es.map(d => d.approver).filter(cheio))].join('; ') || ADEF()],
      [t('Acompanhamento'), t('comparação de custo e entregas a cada {n} meses; {i} indicador(es)', { n: inp.reviewEveryMonths, i: inds.filter(i => !cheio(i.dispensa)).length })]] },
  ] });

  // ---------- 12 riscos e conformidade
  const linR = riscos.map(r => { const x = piDe(r); const n = x ? nivelDe(x.p, x.i) : null; return { r, x, n }; }).sort((a, b) => (b.x ? b.x.p * b.x.i : 0) - (a.x ? a.x.p * a.x.i : 0));
  s.push({ id: 'riscos', titulo: t('Riscos e conformidade'), revisar: 'execucao', blocos: [
    { k: 'tabela', cab: [t('Risco'), t('P × I'), t('Nível'), t('Mitigação'), t('Responsável')], linhas: linR.length ? linR.map(({ r, x, n }) => [r.descricao, x ? x.p + ' × ' + x.i + (x.sugerido ? ' *' : '') : '—', n ? t(NIVEL_RISCO[n]) : t('não avaliado'), r.mitigacao || ADEF(), r.responsavel || (r.sugerido ? t('sugerida: {a}', { a: r.sugerido }) : ADEF())]) : [[t('Riscos a identificar.'), '', '', '', '']] },
    { k: 'p', nota: true, txt: t('Escala de 1 a 5; nível pelo produto P × I: baixo 1–3, moderado 4–7, alto 8–14, crítico 15–25.') + (piSug ? ' ' + t('* sugestão da ferramenta, a confirmar pela rede.') : '') },
    { k: 'p', txt: pendDeps.length || conds.length ? t('São condições impeditivas para a contratação: {x}.', { x: [...pendDeps.map(d => d.texto + ' (' + t('a resolver') + ')'), ...conds.map(d => d.texto + ' (' + [d.responsavel, d.quando].filter(cheio).join(', ') + ')')].join('; ') }) : t('Não há condições impeditivas registradas para a contratação.') },
    ...(limites.length ? [{ k: 'p', txt: t('Quanto aos requisitos legais e institucionais, {x}', { x: c.minuscula(ops.map(o => o.limites).filter(Boolean).join(' ')) + '.' }) } as Bloco] : []),
  ] });

  // ---------- 13 resultados esperados
  s.push({ id: 'resultados', titulo: t('Resultados esperados'), revisar: 'execucao', blocos: [
    { k: 'tabela', cab: [t('Indicador'), t('Tipo'), t('Inicial'), t('Meta'), t('Prazo')], linhas: inds.length ? inds.map(i => cheio(i.dispensa) ? [i.nome, i.tipo === 'execucao' ? t('execução') : t('resultado'), t('dispensado: {m}', { m: c.semPonto(i.dispensa as string) }), '—', '—'] : [i.nome, i.tipo === 'execucao' ? t('execução') : t('resultado'), i.inicial || ADEF(), i.alvo || ADEF(), i.prazo || ADEF()]) : [[t('Indicadores a definir.'), '', '', '', '']] },
    { k: 'p', txt: t('Em termos de valor público, {x}', { x: vpTxt }) },
  ] });

  // ---------- 14 sustentabilidade
  const contNomes = cont.linhas.map(l => l.rotulo).join(', ');
  s.push({ id: 'sustentabilidade', titulo: t('Sustentabilidade'), revisar: 'recursos', blocos: [{ k: 'kv', itens: [
    [t('Manutenção'), cont.semBase ? t('nenhum componente marcado para continuar') : t('{c}: {v} por ano ({s})', { c: contNomes, v: F.m(anual), s: inp.continuity.confirmed ? t('confirmado') : t('hipótese') })],
    [t('Escalabilidade'), t('as regras e procedimentos valem para toda a abrangência declarada; ampliar a abrangência exige rever entregas e equipe')],
    [t('Independência tecnológica'), semTec ? t('não se aplica: não há tecnologia ou fornecedor de tecnologia envolvido') : NI()],
  ] }] });

  // ---------- 15 elementos específicos de IA
  const DIMS: [DimIA, string][] = [['maturidade', 'Maturidade tecnológica'], ['dados', 'Governança de dados'], ['privacidade', 'Privacidade'], ['responsavel', 'IA responsável'], ['pi', 'Propriedade intelectual'], ['soberania', 'Soberania tecnológica'], ['interop', 'Interoperabilidade'], ['avaliacao', 'Avaliação da IA'], ['seguranca', 'Segurança'], ['social', 'Impacto socioambiental'], ['saida', 'Estratégia de saída']];
  const PADRAO: Partial<Record<DimIA, () => string>> = {
    maturidade: () => (semTec ? t('Não se aplica: a opção produz regras e procedimentos, sem desenvolver ou adquirir sistema.') : t('TRL atual e pretendido não informados.')),
    pi: () => (contrata ? t('Titularidade dos documentos e produtos a definir no instrumento de contratação.') : t('Produtos elaborados pela própria equipe ficam com a instituição.')),
    soberania: () => (semTec ? t('Não se aplica: sem dependência de tecnologia ou fornecedor externo.') : NI()),
    interop: () => (semTec ? t('Não se aplica: sem sistema a integrar.') : NI()),
    social: () => t('Abrangência: {a}. Inclusão e acessibilidade das orientações não avaliadas.', { a: c.semPonto(inp.context.abrangencia || ADEF()) }),
  };
  const NA: DimIA[] = semTec ? ['maturidade', 'soberania', 'interop'] : [];
  const infoIA = (d: DimIA) => { const x = cads.map(k => k.ia?.[d]).find(Boolean); return x ? t(x) : PADRAO[d]?.() || t('Não informado no cadastro da opção; definir antes da contratação.'); };
  s.push({ id: 'ia', titulo: t('Elementos específicos de procurement de IA'), revisar: 'opcoes', blocos: [{ k: 'tabela', cab: [t('Dimensão'), t('Informação executiva')],
    linhas: [...DIMS.filter(([d]) => !NA.includes(d)).map(([d, r]) => [t(r), infoIA(d)]),
      ...(NA.length ? [[DIMS.filter(([d]) => NA.includes(d)).map(([, r]) => t(r)).join(', '), t('Não se aplicam: a opção produz regras e procedimentos, sem desenvolver ou adquirir sistema, e não cria dependência de tecnologia ou fornecedor externo.')]] : [])] }] });

  // ---------- 16 recomendação executiva
  const passos: string[][] = [];
  for (const d of [...pendDeps, ...conds]) passos.push([t('Resolver ou acompanhar: {x}', { x: c.semPonto(d.texto) }), cheio(d.responsavel) ? c.semPonto(d.responsavel!) : t('Área responsável a designar'), cheio(d.quando) ? c.semPonto(d.quando!) : ADEF()]);
  if (es.some(d => d.confirmationStatus !== 'confirmed')) passos.push([t('Confirmar entregas, áreas executoras e de aceite'), c.area(inp.context.responsavel), t('Antes de concluir o planejamento')]);
  if (disp == null || (deficit || 0) > 0) passos.push([disp == null ? t('Identificar a fonte de financiamento') : t('Cobrir o déficit de {v}', { v: F.m(deficit!) }), c.area(inp.context.responsavel), t('Antes da contratação')]);
  if (riscos.some(r => !(r.probabilidade && r.impacto))) passos.push([t('Avaliar probabilidade e impacto dos riscos'), c.area(inp.context.responsavel), t('Antes da aprovação')]);
  if (!inp.continuity.confirmed && anual) passos.push([t('Decidir a continuidade ({v} por ano)', { v: F.m(anual) }), c.area(inp.context.responsavel), t('Antes do mês {m}', { m: H })]);
  const decisoes = [t('Decidir sobre o plano de {v} em {n} meses, com recurso novo de {x}', { v: F.m(T.econ), n: H, x: F.m(T.novo) }),
    ...(exec.includes('a_definir') ? [t('Definir a forma de execução (equipe própria, apoio contratado ou combinação)')] : []),
    ...(viaInter ? [t('Confirmar a execução por intermediário, com taxa de {v}', { v: F.m(taxa!.amountMinor) })] : []),
    ...(anual ? [t('Decidir se os componentes de continuidade seguem depois do plano')] : [])];
  s.push({ id: 'recomendacao', titulo: t('Recomendação executiva'), revisar: 'revisao', blocos: [
    { k: 'aviso', tipo: rec === 'prosseguir' ? 'info' : 'pend', txt: t(ROTULO_REC[rec]) + ': ' + t(SIGNIFICADO_REC[rec]) + ' ' + t('Pedido: {p}', { p: inp.decisionRequest.informado ? c.semPonto(inp.decisionRequest.texto) + '.' : t('Validar escopo e premissas para concluir o planejamento.') }) },
    { k: 'duas', esq: [{ k: 'p', txt: t('Justificativa') }, { k: 'lista', itens: motivos.map(x => ({ txt: x })) }], dir: [{ k: 'p', txt: t('Decisões sujeitas à aprovação institucional') }, { k: 'lista', itens: decisoes.map(x => ({ txt: x })) }] },
    ...(passos.length ? [{ k: 'tabela', cab: [t('Próximo passo'), t('Responsável'), t('Quando')], linhas: passos } as Bloco] : []),
    { k: 'p', nota: true, txt: t('A recomendação segue regras fixas sobre os dados registrados e não substitui a decisão humana.') },
  ] });
  return s;
}
