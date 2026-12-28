// Modelo 7: monta o PlanInput a partir do caso (GER-01/GER-02). Os custos das opções continuam vindo do motor da
// ferramenta (orcamentoV16 → calcularTime), sem nova metodologia (CAL-01); aqui só se tornam explícitos os papéis,
// os meses, as bases dos adicionais, as coberturas e as proveniências. Os campos complementares do Modelo 7 ficam
// em caso.rel7 (Rel7); campo ausente entra como ausente ou sugerido, nunca como confirmado (DAT-02).
import { t } from '../textos';
import type { Estado14 } from '../../store/tipos';
import { orcamentoV16, duracaoGov, taxaV16 } from '../orcamentoV016';
import { chaveOpcao, salarioDoPais, MEDIANA_MUNDIAL, FONTES_GOV, FONTE_INFLACAO, type LinhaOpcao } from '../custosV017';
import { ADICIONAIS, naoSeAplica, PERGUNTAS_ADICIONAIS, type SalvoAdicionais } from '../adicionaisGov';
import { fatorEncargos, encargosDoPais } from '../encargosPais';
import { PAPEIS_ESPECIALISTA, PREMIO_ESPECIALISTA, premioEspecialista } from '../equipesGov';
import { URL_ILOSTAT } from '../salariosPais';
import { classeDaOpcao } from '../desafio2Gov';
import { taxaMoeda } from '../estimativasOrcamento';
import { estudantesLit, escolasLit, professoresPais } from '../letramentoV23';
import { CATEGORIAS, DESAFIOS_GOV_V016, NOMES_V016 } from '../../domain/catalogo_v016.js';
import { nomePais, paisDoCaso, LOC } from '../../domain';
import { TESTE } from '../canal';
import { cadastroDe, CATALOGO_M7_VERSAO } from './catalogo';
import { fxRatesDe as fxCompras, type CompraSalva } from './compras';
import { SCHEMA_M7, MOTOR_M7, CONTEUDO_M7, type PlanInput, type RoleAllocation, type GenericLine, type AdditionalCost, type OptionPlan, type Deliverable, type Risco, type Indicador, type Dependencia, type Fonte, type PurchasedComponent, type Selection, type Context } from './tipos';

export const REL7_VERSAO = 1;
type Status = 'confirmed' | 'pending';
export interface EntregaSalva { id: string; titulo?: string; descricao?: string; executor?: string; aceite?: string; inicio?: number | null; fim?: number | null; deps?: string[]; criterio?: string; evidencia?: string; status?: Status; retirada?: boolean; origem?: 'catalogo' | 'usuario' }
export type { CompraSalva } from './compras';
export interface OpcaoSalva {
  finalidade?: string; abrangencia?: string; exclusoes?: string; execucao?: OptionPlan['execucao'];
  entregas?: EntregaSalva[]; riscos?: Partial<Risco>[]; indicadores?: Partial<Indicador>[]; dependencias?: Record<string, Dependencia['situacao'] | { situacao: Dependencia['situacao']; responsavel?: string; quando?: string }>;
  papeis?: Record<string, { ded?: number | null; inicio?: number | null; coberto?: number | null; pessoa?: string; continua?: boolean }>;
}
export interface Rel7 {
  versao: number;
  contexto?: { nome?: string; nivel?: Context['nivel']; abrangencia?: string; area?: string; inicio?: string; responsavel?: string };
  opcoes?: Record<string, OpcaoSalva>;
  adicionais?: Partial<Record<'viagens' | 'overhead' | 'taxa', { coberto?: number | null }>>;
  decisao?: { texto?: string; condicoes?: string };
  aprovacao?: { registrada?: boolean; data?: string; escopo?: string; origem?: string };
  /** assinatura das premissas confirmadas: se as premissas mudam, a confirmação deixa de valer (FL-10) */
  confirmacoes?: { premissas?: string | null; adicionais?: string | null; rota?: string | null };
  continuidade?: { meses?: number; confirmada?: boolean };
  revisao?: number;
  /** moeda em que os custos mensais informados foram digitados (FL-12) */
  moedaValores?: string | null;
  revisao_plano?: number;
  /** recurso já identificado para o plano, na moeda do plano (resumo executivo) */
  orcamento?: { disponivel?: number | null; fonte?: string };
  /** cenário congelado por importação de JSON (EXP-05): vale até a pessoa atualizar as referências */
  congelado?: PlanInput | null;
}
export const lerRel7 = (s: Pick<Estado14, 'caso'>): Rel7 => {
  const r = (s.caso as any)?.rel7;
  return r && typeof r === 'object' && r.versao === REL7_VERSAO ? r : { versao: REL7_VERSAO };
};
/** DAT-03: rel7 de versão futura fica preservado e a interface avisa. */
export const rel7Incompativel = (s: Pick<Estado14, 'caso'>) => { const r = (s.caso as any)?.rel7; return !!r && typeof r === 'object' && typeof r.versao === 'number' && r.versao > REL7_VERSAO; };

const ehN = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const minor = (v: number | null | undefined) => (ehN(v) ? Math.round(v * 100) : null);
const bp = (v: number | null | undefined) => (ehN(v) ? Math.round(v * 100) : null);   // percentual (0..100) → pontos-base
/** assinatura estável de um objeto (FL-10) */
export function assinatura(x: unknown): string {
  const s = JSON.stringify(x); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36);
}

export function cadastroDaOpcao(opcao: string) { return cadastroDe(opcao); }

/** entregas da opção: as salvas, ou as sugestões do cadastro (pendentes), sem marcar nada como confirmado */
export function entregasDe(opcao: string, optionId: string, salvo?: OpcaoSalva): Deliverable[] {
  const cat = cadastroDe(opcao);
  const lista: EntregaSalva[] = salvo?.entregas ?? cat.entregas.map(e => ({ id: e.id, origem: 'catalogo' as const }));
  return lista.map(e => {
    const c = cat.entregas.find(x => x.id === e.id);
    return { id: e.id, title: e.titulo ?? (c ? t(c.titulo) : ''), description: e.descricao ?? (c ? t(c.descricao) : ''), optionId, executor: e.executor ?? '', approver: e.aceite ?? '',
      startMonth: e.inicio === undefined ? null : e.inicio, endMonth: e.fim === undefined ? null : e.fim, dependencyIds: e.deps ?? c?.deps ?? [],
      acceptanceCriterion: e.criterio ?? (c ? t(c.criterio) : ''), evidence: e.evidencia ?? (c ? t(c.evidencia) : ''),
      confirmationStatus: e.status === 'confirmed' ? 'confirmed' : 'pending', origem: e.origem ?? (c ? 'catalogo' : 'usuario'), retirada: !!e.retirada, sugeridoInicio: c?.inicio, sugeridoFim: c?.fim };
  });
}

interface Opcao { cat: { id: string; n: string; nome: string; desafio: string }; rotulo: string; linha: LinhaOpcao }

/** As opções escolhidas da governança, com a linha de custo que a ferramenta já calcula. */
function opcoesDoCaso(o: ReturnType<typeof orcamentoV16>): Opcao[] {
  const out: Opcao[] = [];
  for (const it of o.itens) {
    if (it.id === 'adicionais') continue;
    const c = (CATEGORIAS as any).governanca.find((x: any) => x.id === it.id) || { id: it.id, n: it.n, nome: it.nome, desafio: '' };
    for (const l of it.linhas) out.push({ cat: c, rotulo: l.rotulo, linha: l });
  }
  return out;
}

export function planInputDe(s: Estado14, agora = new Date()): PlanInput {
  const o = orcamentoV16(s as any, 'governanca'), rel = lerRel7(s), H = duracaoGov(s as any), moeda = o.moeda;
  const taxa = taxaV16(moeda, s as any), conv = taxaMoeda(moeda, s as any), iso = (s.caso as any)?.pais as string | undefined;
  const fator = fatorEncargos(iso), premio = premioEspecialista(s as any);
  const fontes: Fonte[] = [];
  const fonte = (f: Fonte) => { if (!fontes.some(x => x.id === f.id)) fontes.push(f); return f.id; };
  // AJ-02: uma opção só está ativa com a prioridade, o desafio, a categoria e a própria opção ativos (os desafios e as
  // categorias já são filtrados por orcamentoV16; aqui, a prioridade). Respostas inativas ficam guardadas, fora do cálculo.
  const govAtiva = Array.isArray((s.ctx as any).prioridades) && (s.ctx as any).prioridades.includes('governar');
  const opcoes = govAtiva ? opcoesDoCaso(o) : [];
  const selections: Selection[] = [], roles: RoleAllocation[] = [], lines: GenericLine[] = [], purchases: PurchasedComponent[] = [], optionPlans: Record<string, OptionPlan> = {};
  const desafio = (id: string) => (DESAFIOS_GOV_V016 as any[]).find(d => d.id === id);
  const ilo = () => fonte({ id: 'ilostat', titulo: t('ILOSTAT (OIT): salário médio mensal dos empregados por ocupação'), url: URL_ILOSTAT, natureza: 'salario', territorio: iso ? nomePais(paisDoCaso(s.caso)) : '', unidade: t('salário mensal'), transformacao: t('atualizado pela inflação do FMI até o ano de referência; × encargos do país; × prêmio de especialista nos papéis de IA, dados e segurança') });
  for (const op of opcoes) {
    const optionId = chaveOpcao(op.rotulo), d = desafio(op.cat.desafio), salvo = rel.opcoes?.[optionId] || {};
    selections.push({ optionId, option: t(op.rotulo), optionPt: op.rotulo, categoryId: op.cat.id, categoryN: op.cat.n, category: t(op.cat.nome), challengeId: op.cat.desafio, challenge: d ? t(d.t) : '', priorityId: 'governar', priority: t((NOMES_V016 as any).governar), active: true });
    const classe = classeDaOpcao(op.rotulo) === 'capex' ? 'investment' : 'operation';
    const l = op.linha;
    if (l.tipo === 'time' && l.time) {
      const fonteEq = l.esforco?.base ? fonte({ id: 'gov-' + l.esforco.base, titulo: t(FONTES_GOV[l.esforco.base].titulo), url: FONTES_GOV[l.esforco.base].url, natureza: 'caso_comparativo', limitacoes: t('caso comparativo de outro país: serve para comparar a ordem de grandeza, não é origem de salário local') }) : null;
      l.time.forEach((p, i) => {
        const ov = salvo.papeis?.[p.extra || p.papel] || {};
        const sal = p.daRef ? salarioDoPais(iso, p.perfil, moeda, taxa) : null, esp = PAPEIS_ESPECIALISTA.has(p.papel);
        const regra: RoleAllocation['durationRule'] = p.mesesInformado ? 'informed' : p.prazo === 'plano' || l.continua ? 'plan' : typeof p.prazo === 'number' ? 'own' : 'option';
        const sources = p.daRef ? [p.viaPais ? ilo() : fonte({ id: 'ilostat-mediana', titulo: t('ILOSTAT: mediana mundial por perfil (sem dado do país)'), url: URL_ILOSTAT, natureza: 'salario', limitacoes: t('valor de reserva: não representa o salário local') })] : [];
        if (p.daRef && sal?.inflacao) sources.push(fonte({ id: 'fmi-inflacao', titulo: t(FONTE_INFLACAO.titulo), url: FONTE_INFLACAO.url, natureza: 'inflacao' }));
        if (p.daRef && p.viaPais) { const enc = encargosDoPais(iso); if (enc) sources.push(fonte({ id: 'ssa-encargos', titulo: t('Social Security Programs Throughout the World (SSA e ISSA)'), url: enc.url, natureza: 'encargos', ano: enc.ano })); }
        if (p.daRef && esp) sources.push(fonte({ id: 'premio', titulo: t(PREMIO_ESPECIALISTA.fonte.titulo), url: PREMIO_ESPECIALISTA.fonte.url, natureza: 'premissa' }));
        if (fonteEq) sources.push(fonteEq);
        sources.push(fonte({ id: 'equipe-ref', titulo: t('Equipe de referência da ferramenta (grau C)'), url: null, natureza: 'premissa', limitacoes: t('convenção da ferramenta, a calibrar com a rede') }));
        roles.push({
          id: optionId + ':' + (p.extra || 'p' + i), optionId, roleId: p.extra || p.papel, rotulo: p.extra ? p.papel : t(p.papel), perfil: p.perfil, faz: p.faz ? t(p.faz) : '',
          quantity: p.qtd, dedicationBp: Math.round(p.dedicacao * 10000), startMonth: p.inicio ?? 1,
          durationMonths: p.meses ?? null, durationRule: regra, monthlyMinor: minor(p.unit),
          salaryParameters: p.daRef ? { baseMinor: sal ? minor(sal.base) : (taxa === null ? null : minor(MEDIANA_MUNDIAL[p.perfil] * taxa)), baseCurrency: sal?.viaLCU ? moeda : 'USD', baseUsd: sal?.usd ?? MEDIANA_MUNDIAL[p.perfil], ano: sal?.ano ?? null,
            inflacaoFator: sal?.inflacao ? sal.inflacao.fator : null, premioPct: esp ? premio.pct : 0, encargosFator: sal ? fator : null, fonte: sal?.fonte || '', metodo: sal ? (sal.metodo === 'd' ? 'pais' : 'mediana_regiao') : 'mediana_mundial' }
            : { baseMinor: minor(p.unit), metodo: 'informado' },
          coveredBp: Math.round((p.coberto ?? (p.existente ? 100 : 0)) * 100),
          continuityEligible: ov.continua ?? (p.prazo === 'plano' || !!l.continua), personId: ov.pessoa || undefined,
          originType: p.daRef ? (p.viaPais ? 'official_statistic' : 'fallback') : 'user', sourceIds: sources, confirmationStatus: p.daRef ? 'pending' : 'confirmed',
          referenceYear: sal?.ano ?? null, confidenceGrade: p.daRef ? (sal ? (sal.metodo === 'd' ? 'A' : 'B') : 'B') : null,
        } as RoleAllocation & { costClass: string });
        (roles[roles.length - 1] as any).costClass = classe;
      });
    } else {
      // opção sem equipe por papel: os valores que a ferramenta calcula, por classe, distribuídos de modo uniforme
      const partes: [string, number | null | undefined, 'investment' | 'operation' | 'measured_consumption'][] = l.total === null
        ? [['', null, classe]] : [['k', l.capex ?? (classe === 'investment' ? l.total : 0), 'investment'], ['x', l.opex ?? (classe === 'operation' ? l.total : 0), 'operation'], ['u', l.uso ?? 0, 'measured_consumption']];
      const trab = l.total ? (l.pessoas ?? l.total) / l.total : 1;
      for (const [k, v, c] of partes) {
        if (v === 0) continue;
        const base = { optionId, costClass: c, uniforme: true as const, originType: (l.status === 'informado' ? 'user' : 'model_assumption') as any, sourceIds: [], confirmationStatus: (l.status === 'informado' ? 'confirmed' : 'pending') as any };
        if (v == null) { lines.push({ ...base, id: optionId + ':' + (k || 'v'), rotulo: t(op.rotulo), amountMinor: null }); continue; }
        const mv = minor(v) as number, mt = Math.round(mv * trab);
        if (mt > 0 && mt < mv) { lines.push({ ...base, id: optionId + ':' + k + 't', rotulo: t(op.rotulo) + ' · ' + t('trabalho de pessoas'), amountMinor: mt, trabalho: true }); lines.push({ ...base, id: optionId + ':' + k, rotulo: t(op.rotulo) + ' · ' + t('compras e serviços'), amountMinor: mv - mt }); }
        else lines.push({ ...base, id: optionId + ':' + k, rotulo: t(op.rotulo), amountMinor: mv, trabalho: trab >= 1 });
      }
    }
    // compras e serviços acrescentados no Modelo 7 (FL-04)
    // v022.1 (AJ-01): as compras ficam no orçamento da ferramenta, a mesma fonte do plano principal
    const custosOp = ((s.ctx as any).govOrcamento?.itens?.[op.cat.id]?.custos?.[chaveOpcao(op.rotulo)]) || {};
    for (const c of (custosOp.compras || []) as CompraSalva[]) purchases.push({ id: optionId + ':c:' + c.id, optionId, rotulo: c.rotulo || t('Item sem nome'), category: c.categoria || 'servico', quantity: c.qtd ?? null, unit: c.unidade || '',
      unitPriceMinor: c.preco === undefined ? null : c.preco === null ? null : minor(c.preco), originalCurrency: c.moeda || moeda, pricePeriod: c.periodo || 'once', startMonth: c.inicio ?? 1, durationMonths: c.periodo === 'once' ? 1 : (c.meses ?? null),
      costClass: c.classe || 'operation', coveredBp: ehN(c.coberto) ? bp(c.coberto) : 0, continuityEligible: !!c.continua, justificativaZero: c.justificativa || undefined,
      originType: 'user', sourceIds: [], confirmationStatus: c.status === 'confirmed' ? 'confirmed' : 'pending' });
    const cat = cadastroDe(op.rotulo);
    const dsel = (rot?: string) => !!rot && opcoes.some(x => x.rotulo === rot);
    optionPlans[optionId] = {
      optionId, active: true, rotulo: t(op.rotulo), finalidade: salvo.finalidade ?? t(cat.finalidade), limites: t(cat.limites), abrangencia: salvo.abrangencia ?? '', exclusoes: salvo.exclusoes ?? '',
      execucao: salvo.execucao || 'a_definir', atividades: cat.atividades.map(a => t(a)),
      deliverables: entregasDe(op.rotulo, optionId, salvo),
      dependencies: cat.dependencias.map(dp => ({ id: dp.id, optionId, texto: t(dp.texto), opcaoRelacionada: dp.opcaoRelacionada ? t(dp.opcaoRelacionada) : undefined, selecionada: dsel(dp.opcaoRelacionada),
        ...(() => { const v = salvo.dependencias?.[dp.id]; const o = typeof v === 'string' ? { situacao: v } : v || {} as any;
          return { situacao: (o.situacao ?? (dsel(dp.opcaoRelacionada) ? 'resolvida' : 'pendente')) as Dependencia['situacao'], responsavel: o.responsavel || '', quando: o.quando || '' }; })() })),
      risks: [...cat.riscos.map(r => { const sv = (salvo.riscos || []).find(x => x.id === r.id) || {};
        return { id: r.id, optionId, descricao: t(r.descricao), causa: t(r.causa), consequencia: t(r.consequencia), mitigacao: sv.mitigacao ?? t(r.mitigacao), prazo: sv.prazo ?? '', responsavel: sv.responsavel ?? '', sugerido: t(r.area),
          probabilidade: ehN(sv.probabilidade) ? sv.probabilidade : null, impacto: ehN(sv.impacto) ? sv.impacto : null, piSugerido: r.pi,
          confirmationStatus: sv.confirmationStatus === 'confirmed' ? 'confirmed' : 'pending', origem: 'catalogo' } as Risco; }),
        ...(salvo.riscos || []).filter(x => x.origem === 'usuario').map(x => ({ id: x.id!, optionId, descricao: x.descricao || '', consequencia: x.consequencia || '', mitigacao: x.mitigacao || '', prazo: x.prazo || '', responsavel: x.responsavel || '', probabilidade: ehN(x.probabilidade) ? x.probabilidade : null, impacto: ehN(x.impacto) ? x.impacto : null, confirmationStatus: x.confirmationStatus === 'confirmed' ? 'confirmed' : 'pending', origem: 'usuario' } as Risco))],
      indicators: cat.indicadores.map(i => { const sv = (salvo.indicadores || []).find(x => x.id === i.id) || {};
        return { id: i.id, optionId, nome: t(i.nome), tipo: i.tipo, inicial: sv.inicial ?? '', alvo: sv.alvo ?? '', prazo: sv.prazo ?? '', fonte: sv.fonte ?? t(i.fonte), responsavel: sv.responsavel ?? '', dispensa: sv.dispensa ?? '', confirmationStatus: sv.confirmationStatus === 'confirmed' ? 'confirmed' : 'pending', origem: 'catalogo' } as Indicador; }),
    };
  }
  // formação de pessoas (custos adicionais da ferramenta): entra como um item comum, fora das bases percentuais
  const form = o.itens.find(i => i.id === 'adicionais')?.linhas.find(l => l.chave === 'formacao');
  if (form && !form.naoAplica && (form.total ?? 0) > 0) {
    selections.push({ optionId: '__comum', option: t('Formação de pessoas'), categoryId: 'adicionais', categoryN: '', category: t('Custos adicionais'), challengeId: '', challenge: '', priorityId: 'governar', priority: t((NOMES_V016 as any).governar), active: true });
    lines.push({ id: '__comum:formacao', optionId: '__comum', rotulo: t('Formação de pessoas'), amountMinor: minor(form.total), costClass: 'operation', uniforme: true, originType: 'model_assumption', sourceIds: [], confirmationStatus: 'pending' });
  }
  // adicionais com base explícita (CAL-07): viagens sobre o trabalho; indiretos sobre trabalho + viagens; taxa sobre diretos + viagens
  const sa: SalvoAdicionais = o.itens.length ? ((s.ctx as any).govOrcamento?.adicionais || {}) : {};
  const bases: Record<string, string[]> = { viagens: ['trabalho'], overhead: ['trabalho', 'viagens'], taxa: ['diretos', 'viagens'] };
  const additions: AdditionalCost[] = ADICIONAIS.map(a => {
    const informado = ehN(sa[a.chave]) && (sa[a.chave] as number) >= 0, fid = fonte({ id: 'ad-' + a.chave, titulo: t(a.fonte.titulo), url: a.fonte.url, natureza: 'premissa', limitacoes: t(a.nota) });
    const respondeu = sa[PERGUNTAS_ADICIONAIS[a.chave].campo] !== undefined;
    return { id: a.chave, type: a.chave, rotulo: t(a.rotulo), enabled: !naoSeAplica(a.chave, sa), rateBp: Math.round((informado ? sa[a.chave] as number : a.padrao) * 100), basis: bases[a.chave], exclusions: [],
      coveredBp: ehN(sa.cobertura?.[a.chave]) ? bp(sa.cobertura![a.chave]) : 0,
      originType: informado ? 'user' : 'study_or_case', sourceIds: informado ? [] : [fid], confirmationStatus: informado && respondeu ? 'confirmed' : 'pending', confidenceGrade: informado ? null : 'B' };
  });
  if (conv) fonte({ id: 'cambio', titulo: conv.manual ? t('Taxa informada no caso') : conv.fonte, url: null, natureza: 'cambio', ano: conv.data || null });
  // contexto (FL-01): nada inventado; o que falta fica a definir
  const ctx = rel.contexto || {}, local = String((s.ctx as any).local || (s.ctx as any).olhando || '').trim();
  const quant: Context['quantidades'] = [];
  if (iso && iso !== 'outro') {
    const e = estudantesLit(s as any), p = professoresPais(s as any), sc = escolasLit(s as any);
    quant.push({ rotulo: t('Estudantes'), valor: e.v, origem: t(e.origem), nacional: !/informado/.test(e.origem) });
    quant.push({ rotulo: t('Professores'), valor: p.v, origem: t(p.origem), nacional: !/informado/.test(e.origem) });
    quant.push({ rotulo: t('Escolas'), valor: sc.v, origem: t(sc.origem), nacional: !/informado/.test(sc.origem) });
  }
  const context: Context = { nome: (ctx.nome || '').trim() || (local ? t('Plano de governança de IA: {r}', { r: local }) : t('Plano de governança de IA (título provisório)')), nomeProvisorio: !(ctx.nome || '').trim(),
    rede: local, pais: iso || '', paisNome: iso && iso !== 'outro' ? nomePais(paisDoCaso(s.caso)) : '', nivel: ctx.nivel || '', abrangencia: ctx.abrangencia || '', area: ctx.area || '', responsavel: ctx.responsavel || '',
    startDate: /^\d{4}-\d{2}$/.test(ctx.inicio || '') ? ctx.inicio! : null, horizonMonths: H, quantidades: quant };
  const hoje = agora.toISOString().slice(0, 10);
  const fxStatus = conv ? (conv.manual ? 'informada' : conv.data === hoje ? 'atual' : 'reserva') : 'atual';
  const premissasSig = assinatura(roles.map(r => [r.id, r.quantity, r.dedicationBp, r.startMonth, r.durationMonths, r.monthlyMinor, r.coveredBp]).concat(purchases.map(p => [p.id, p.quantity, p.unitPriceMinor, p.durationMonths] as any)));
  const adicionaisSig = assinatura(additions.map(a => [a.id, a.enabled, a.rateBp, a.coveredBp]));
  const input: PlanInput = {
    schemaVersion: SCHEMA_M7, planId: 'gov-' + assinatura([iso, local, (s.caso as any)?.titulo]), revision: rel.revisao_plano || 1, locale: String(s.lang || 'pt'), geradoEm: isoLocal(agora), fuso: fusoLocal(),
    versions: { schema: SCHEMA_M7, catalogo: CATALOGO_M7_VERSAO, referencias: 'cambio ' + (conv?.data || '—') + ' · ILOSTAT/FMI/SSA da ' + (TESTE || 'v022.1'), motor: MOTOR_M7, conteudo: CONTEUDO_M7, app: TESTE || '0.0.14' },
    currency: { code: moeda, minorUnitDigits: 2, fx: conv ? { pair: 'USD/' + moeda, rate: conv.taxa, date: conv.data, source: conv.manual ? t('Taxa informada no caso') : conv.fonte, status: fxStatus } : null, fxRates: fxCompras(moeda, s) },
    context, selections, optionPlans, roles, purchases, lines, additions,
    decisionRequest: { texto: (rel.decisao?.texto || '').trim(), condicoes: (rel.decisao?.condicoes || '').trim(), informado: !!(rel.decisao?.texto || '').trim() },
    approval: rel.aprovacao?.registrada ? { registrada: true, data: rel.aprovacao.data || '', escopo: rel.aprovacao.escopo || '', origem: rel.aprovacao.origem || '' } : null,
    confirmations: { premissas: rel.confirmacoes?.premissas === premissasSig, adicionais: rel.confirmacoes?.adicionais === adicionaisSig, rota: rel.confirmacoes?.rota === adicionaisSig },
    continuity: { months: ehN(rel.continuidade?.meses) && rel.continuidade!.meses! > 0 ? rel.continuidade!.meses! : 12, confirmed: !!rel.continuidade?.confirmada },
    reviewEveryMonths: ehN(rel.revisao) && rel.revisao > 0 ? rel.revisao : 6,
    moedaValores: rel.moedaValores && rel.moedaValores !== moeda ? rel.moedaValores : null,
    orcamento: { disponivelMinor: ehN(rel.orcamento?.disponivel) ? Math.round(rel.orcamento!.disponivel! * 100) : null, fonte: (rel.orcamento?.fonte || '').trim() },
    fontes,
  };
  (input as any).__sig = { premissas: premissasSig, adicionais: adicionaisSig };
  // AJ-01: total do plano principal (orcamentoV16), para conferir que todas as superfícies usam a mesma conta
  (input as any).__planoMinor = govAtiva ? Math.round((o.informado + o.estimado) * 100) : 0;
  (input as any).__govAtiva = govAtiva;
  return input;
}


/** AJ-11: instante com o deslocamento do fuso do navegador (o mesmo usado em todas as datas exibidas). */
export function isoLocal(d: Date): string {
  const p = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, '0'), off = -d.getTimezoneOffset();
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + (off >= 0 ? '+' : '-') + p(off / 60) + ':' + p(off % 60);
}
export const fusoLocal = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };
/** data de exibição de um instante, no fuso do caso */
export function dataExibicao(iso: string, fuso?: string, comHora = false): string {
  const d = new Date(iso); if (isNaN(+d)) return iso.slice(0, 10);
  try { return new Intl.DateTimeFormat(String(LOC()), { day: 'numeric', month: 'long', year: 'numeric', ...(comHora ? { hour: '2-digit', minute: '2-digit' } : {}), ...(fuso ? { timeZone: fuso } : {}) }).format(d); } catch { return iso.slice(0, 10); }
}
