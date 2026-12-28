// Modelo 7: motor determinístico (GER-03 a GER-06). Recebe um PlanInput já resolvido e devolve o demonstrativo
// canônico de custos (CostLedger), o perfil mensal e anual, as identidades de reconciliação, a continuidade, a
// sensibilidade, as pendências e a situação do plano. Não lê o estado da aplicação nem formata moeda: a interface e o
// PDF só consomem o resultado (TEC-02). Toda conta é inteira (centavos e pontos-base), com BigInt nos produtos.
import { t } from '../textos';
import type { PlanInput, CostLine, Resultado, ValidationIssue, Totais, CostClass, Num, RoleAllocation, PurchasedComponent, AdditionalCost, Cenario, Situation, Continuidade, Esforco } from './tipos';

const BP = 10000;
export const ehNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const B = (x: number) => BigInt(Math.round(x));
/** produto de inteiros dividido por d, arredondado metade para cima (valores não negativos) */
export function mulDiv(fatores: number[], d: number): number {
  let n = 1n; for (const f of fatores) n *= B(f);
  const D = B(d);
  return Number((2n * n + D) / (2n * D));
}
/** TMP-03: reparte `total` em partes proporcionais aos pesos pelo método dos maiores restos (empate: ordem cronológica). */
export function ratear(total: number, pesos: number[]): number[] {
  const W = pesos.reduce((a, b) => a + Math.max(0, b), 0);
  if (!pesos.length) return [];
  if (W <= 0) { const z = pesos.map(() => 0); if (total) z[0] = total; return z; }
  const T = B(total), Wb = B(W);
  const base = pesos.map(w => (T * B(Math.max(0, w))) / Wb);
  const resto = pesos.map((w, i) => ({ i, r: (T * B(Math.max(0, w))) % Wb }));
  let falta = Number(T - base.reduce((a, b) => a + b, 0n));
  resto.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1));
  const out = base.map(Number);
  for (let k = 0; falta > 0 && k < resto.length; k++, falta--) out[resto[k].i] += 1;
  return out;
}
export const somar = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

type EstadoNum = 'valor' | 'ausente' | 'na' | 'invalido';
function estadoNum(x: Num | undefined, ok: (v: number) => boolean): EstadoNum {
  if (x === null || x === undefined) return 'ausente';
  if (x === 'na') return 'na';
  return ehNum(x) && ok(x) ? 'valor' : 'invalido';
}
const inteiroNaoNeg = (v: number) => Number.isInteger(v) && v >= 0;
const inteiroPos = (v: number) => Number.isInteger(v) && v >= 1;
const naoNeg = (v: number) => v >= 0;
const pctBp = (v: number) => v >= 0 && v <= BP;

let seq = 0;
const issue = (code: string, severity: ValidationIssue['severity'], fieldPath: string, message: string, nextAction: string, blocos: string[], bloqueia = true, impactMinor: number | null = null): ValidationIssue =>
  ({ id: code + ':' + fieldPath + ':' + (seq++), code, severity, fieldPath, message, nextAction, affectedReportBlocks: blocos, bloqueiaCompleto: bloqueia, impactMinor });

/** Meses de incidência de uma linha de compra (1 = primeiro mês). */
function mesesCompra(p: PurchasedComponent, inicio: number, dur: number): number[] {
  if (p.pricePeriod === 'once') return [inicio];
  if (p.pricePeriod === 'month') return Array.from({ length: dur }, (_, k) => inicio + k);
  return Array.from({ length: Math.ceil(dur / 12) }, (_, k) => inicio + 12 * k);
}

interface Livro { linhas: CostLine[]; issues: ValidationIssue[]; H: number }

/** GER-04/GER-05: as linhas de custo (pessoas, compras, valores de outras opções e adicionais). */
export function livroDe(inp: PlanInput, H: number): Livro {
  const issues: ValidationIssue[] = [], linhas: CostLine[] = [];
  const ativa = new Set(inp.selections.filter(s => s.active).map(s => s.optionId));
  const vazio = () => Array.from({ length: H }, () => 0);
  const nova = (o: Partial<CostLine> & Pick<CostLine, 'id' | 'kind' | 'rotulo' | 'formulaId' | 'componentId'>): CostLine => ({
    optionId: null, amountMinor: 0, outsideMinor: 0, newMinor: 0, coveredMinor: 0, costClass: 'operation', recurrence: 'fixed_term',
    months: vazio(), newMonths: vazio(), completeness: 'complete', faltam: [], sourceIds: [], originType: 'model_assumption', confirmationStatus: 'pending', inputs: {}, ...o });
  /** reparte o valor nos meses, separa o que cai fora do horizonte e aplica a cobertura */
  const fechar = (l: CostLine, total: number, pesosAbs: { mes: number; w: number }[], coveredBp: number) => {
    const partes = ratear(total, pesosAbs.map(p => p.w));
    const m = vazio(); let fora = 0;
    pesosAbs.forEach((p, i) => { if (p.mes >= 1 && p.mes <= H) m[p.mes - 1] += partes[i]; else fora += partes[i]; });
    l.months = m; l.outsideMinor = fora; l.amountMinor = total - fora;
    l.newMinor = mulDiv([l.amountMinor, BP - coveredBp], BP); l.coveredMinor = l.amountMinor - l.newMinor;
    l.newMonths = ratear(l.newMinor, m);
  };
  const cobertura = (c: Num, path: string, rot: string): number => {
    const e = estadoNum(c, pctBp);
    if (e === 'invalido') { issues.push(issue('VAL-06', 'erro', path, t('Cobertura de "{x}" fora de 0% a 100%.', { x: rot }), t('Corrija a parcela já coberta.'), ['execucao', 'memoria'])); return 0; }
    return e === 'valor' ? c as number : 0;
  };

  // ---------------- trabalho de pessoas (CAL-03, CAL-04)
  for (const r of inp.roles) {
    const l = nova({ id: r.id, optionId: r.optionId, componentId: r.roleId, formulaId: 'personnel_v1', kind: 'role', rotulo: r.rotulo, costClass: (r as any).costClass || 'operation',
      recurrence: 'fixed_term', sourceIds: r.sourceIds, originType: r.originType, confirmationStatus: r.confirmationStatus,
      inputs: { quantity: r.quantity as any, dedicationBp: r.dedicationBp as any, startMonth: r.startMonth as any, durationMonths: r.durationMonths as any, monthlyMinor: r.monthlyMinor as any, coveredBp: r.coveredBp as any } });
    linhas.push(l);
    if (!ativa.has(r.optionId)) { l.completeness = 'inactive'; continue; }
    const e = { q: estadoNum(r.quantity, inteiroNaoNeg), d: estadoNum(r.dedicationBp, pctBp), s: estadoNum(r.startMonth, inteiroPos), m: estadoNum(r.durationMonths, inteiroPos), u: estadoNum(r.monthlyMinor, naoNeg) };
    const path = 'roles.' + r.id;
    const inval: [keyof typeof e, string, string][] = [['q', 'VAL-01', t('Quantidade de pessoas de "{x}" deve ser um inteiro não negativo.', { x: r.rotulo })], ['d', 'VAL-02', t('Dedicação de "{x}" deve ficar entre 0% e 100%.', { x: r.rotulo })],
      ['s', 'VAL-03', t('Mês de início de "{x}" deve ser um inteiro positivo.', { x: r.rotulo })], ['m', 'VAL-03', t('Meses de "{x}" devem ser um inteiro positivo; zero não é duração ausente.', { x: r.rotulo })], ['u', 'VAL-04', t('Custo mensal de "{x}" deve ser um valor finito não negativo.', { x: r.rotulo })]];
    const erros = inval.filter(([k]) => e[k] === 'invalido');
    if (erros.length) { l.completeness = 'invalid'; erros.forEach(([, c, msg]) => issues.push(issue(c, 'erro', path, msg, t('Corrija o valor; enquanto isso, o papel fica fora do total.'), ['execucao', 'memoria']))); continue; }
    const faltam = ([['q', t('quantidade')], ['d', t('dedicação')], ['s', t('mês de início')], ['m', t('meses')], ['u', t('custo mensal')]] as [keyof typeof e, string][]).filter(([k]) => e[k] !== 'valor').map(x => x[1]);
    if (faltam.length) { l.completeness = 'pending'; l.faltam = faltam; issues.push(issue('CAL-11', 'pendencia', path, t('Valor pendente em "{x}": {f}.', { x: r.rotulo, f: faltam.join(', ') }), t('Informe o que falta para incluir o papel no total.'), ['sintese', 'execucao', 'memoria'])); continue; }
    const q = r.quantity as number, d = r.dedicationBp as number, s0 = r.startMonth as number, dur = r.durationMonths as number, u = r.monthlyMinor as number;
    const total = mulDiv([q, d, dur, u], BP);
    fechar(l, total, Array.from({ length: dur }, (_, k) => ({ mes: s0 + k, w: 1 })), cobertura(r.coveredBp, path + '.coveredBp', r.rotulo));
    if (l.outsideMinor > 0) issues.push(issue('VAL-11', 'erro', path, t('"{x}" vai além do horizonte do plano; parte do valor fica fora do período.', { x: r.rotulo }), t('Ajuste os meses do papel ou o horizonte do plano.'), ['execucao', 'memoria'], true, l.outsideMinor));
  }
  // VAL-09: a mesma pessoa vinculada a mais de um papel não passa de 100% num mês
  const porPessoa = new Map<string, RoleAllocation[]>();
  for (const r of inp.roles) if (r.personId && ativa.has(r.optionId)) porPessoa.set(r.personId, [...(porPessoa.get(r.personId) || []), r]);
  for (const [pid, rs] of porPessoa) for (let m = 1; m <= H; m++) {
    const soma = rs.filter(r => ehNum(r.startMonth) && ehNum(r.durationMonths) && m >= r.startMonth && m < (r.startMonth as number) + (r.durationMonths as number)).reduce((n, r) => n + (ehNum(r.dedicationBp) ? r.dedicationBp : 0), 0);
    if (soma > BP) { issues.push(issue('VAL-09', 'aviso', 'roles.person.' + pid, t('A pessoa vinculada a vários papéis passa de 100% de dedicação no mês {m}.', { m }), t('Reveja as dedicações ou os meses dos papéis vinculados.'), ['execucao'], false)); break; }
  }

  // ---------------- compras e serviços (CAL-05)
  for (const p of inp.purchases) {
    const l = nova({ id: p.id, optionId: p.optionId, componentId: p.category, formulaId: 'purchase_v1', kind: 'purchase', rotulo: p.rotulo, costClass: p.costClass,
      recurrence: p.pricePeriod === 'once' ? 'one_off' : p.continuityEligible ? 'continuous' : 'fixed_term', sourceIds: p.sourceIds, originType: p.originType, confirmationStatus: p.confirmationStatus,
      inputs: { quantity: p.quantity as any, unitPriceMinor: p.unitPriceMinor as any, originalCurrency: p.originalCurrency, pricePeriod: p.pricePeriod, startMonth: p.startMonth as any, durationMonths: p.durationMonths as any } });
    linhas.push(l);
    const opcoes = p.shared?.length ? p.shared.map(x => x.optionId) : [p.optionId];
    if (!opcoes.some(o => ativa.has(o))) { l.completeness = 'inactive'; continue; }
    const path = 'purchases.' + p.id;
    const e = { q: estadoNum(p.quantity, inteiroNaoNeg), u: estadoNum(p.unitPriceMinor, naoNeg), s: estadoNum(p.startMonth, inteiroPos), m: p.pricePeriod === 'once' ? 'valor' as EstadoNum : estadoNum(p.durationMonths, inteiroPos) };
    if (e.u === 'na' || e.q === 'na') { l.completeness = 'complete'; l.inputs.naoAplica = 1; continue; }
    const erros = (Object.keys(e) as (keyof typeof e)[]).filter(k => e[k] === 'invalido');
    if (erros.length) { l.completeness = 'invalid'; issues.push(issue(erros.includes('u') ? 'VAL-04' : erros.includes('q') ? 'VAL-01' : 'VAL-03', 'erro', path, t('Valor inválido em "{x}".', { x: p.rotulo }), t('Corrija o valor; enquanto isso, o item fica fora do total.'), ['execucao', 'memoria'])); continue; }
    const faltam: string[] = [];
    if (e.q !== 'valor') faltam.push(t('quantidade')); if (e.u !== 'valor') faltam.push(t('preço')); if (e.s !== 'valor') faltam.push(t('mês de início')); if (e.m !== 'valor') faltam.push(t('meses'));
    let preco = p.unitPriceMinor as number, semCambio = false;
    if (!faltam.length && p.originalCurrency && p.originalCurrency !== inp.currency.code) {
      const tx = inp.currency.fxRates?.[p.originalCurrency];
      if (!ehNum(tx) || tx <= 0) semCambio = true, faltam.push(t('câmbio de {m} para {n}', { m: p.originalCurrency, n: inp.currency.code }));
      else { preco = Math.round(preco * tx); l.inputs.fx = tx; }
    }
    if (faltam.length) { l.completeness = 'pending'; l.faltam = faltam; issues.push(issue(semCambio ? 'VAL-10' : 'CAL-11', 'pendencia', path, t('Valor pendente em "{x}": {f}.', { x: p.rotulo, f: faltam.join(', ') }), t('Valor pendente; não incluído no total conhecido.'), ['sintese', 'execucao', 'memoria'])); continue; }
    if (preco === 0 && !p.justificativaZero) issues.push(issue('CA-17', 'aviso', path, t('Preço zero em "{x}" sem justificativa.', { x: p.rotulo }), t('Justifique o zero ou informe o preço.'), ['memoria'], false));
    const ms = mesesCompra(p, p.startMonth as number, (p.durationMonths as number) || 1);
    const total = mulDiv([p.quantity as number, preco, ms.length], 1);
    fechar(l, total, ms.map(m => ({ mes: m, w: 1 })), cobertura(p.coveredBp, path + '.coveredBp', p.rotulo));
    if (l.outsideMinor > 0) issues.push(issue('VAL-11', 'erro', path, t('"{x}" vai além do horizonte do plano; parte do valor fica fora do período.', { x: p.rotulo }), t('Ajuste os meses do item ou o horizonte do plano.'), ['execucao', 'memoria'], true, l.outsideMinor));
    if (p.shared?.length) {
      const soma = p.shared.reduce((n, x) => n + x.shareBp, 0);
      if (soma !== BP) issues.push(issue('VAL-06', 'erro', path + '.shared', t('O rateio de "{x}" soma {p}% e precisa fechar em 100%.', { x: p.rotulo, p: soma / 100 }), t('Ajuste as parcelas do rateio.'), ['execucao', 'memoria']));
      else { const a = ratear(l.amountMinor, p.shared.map(x => x.shareBp)); l.allocations = p.shared.map((x, i) => ({ optionId: x.optionId, amountMinor: a[i] })); }
    }
  }
  // ---------------- valores de outras opções, distribuídos de modo uniforme (TMP-02)
  for (const g of inp.lines) {
    const l = nova({ id: g.id, optionId: g.optionId, componentId: g.id, formulaId: 'generic_uniform_v1', kind: 'generic', rotulo: g.rotulo, costClass: g.costClass, sourceIds: g.sourceIds, originType: g.originType, confirmationStatus: g.confirmationStatus, inputs: { amountMinor: g.amountMinor as any, uniforme: 1, trabalho: g.trabalho ? 1 : 0 } });
    linhas.push(l);
    if (!ativa.has(g.optionId)) { l.completeness = 'inactive'; continue; }
    const e = estadoNum(g.amountMinor, naoNeg);
    if (e === 'invalido') { l.completeness = 'invalid'; issues.push(issue('VAL-04', 'erro', 'lines.' + g.id, t('Valor inválido em "{x}".', { x: g.rotulo }), t('Corrija o valor; enquanto isso, o item fica fora do total.'), ['memoria'])); continue; }
    if (e !== 'valor') { l.completeness = 'pending'; l.faltam = [t('valor')]; issues.push(issue('CAL-11', 'pendencia', 'lines.' + g.id, t('Valor pendente em "{x}": {f}.', { x: g.rotulo, f: t('valor') }), t('Valor pendente; não incluído no total conhecido.'), ['sintese', 'execucao', 'memoria'])); continue; }
    fechar(l, g.amountMinor as number, Array.from({ length: H }, (_, k) => ({ mes: k + 1, w: 1 })), 0);
  }

  // ---------------- custos adicionais (CAL-07): ordem pelas dependências; ciclo é rejeitado (CA-20)
  const ads = inp.additions, ids = new Set(ads.map(a => a.id));
  const ordem: AdditionalCost[] = [], visit = new Map<string, 0 | 1 | 2>(), emCiclo = new Set<string>();
  const dfs = (a: AdditionalCost, pilha: string[]) => {
    const st = visit.get(a.id);
    if (st === 2) return; if (st === 1) { pilha.slice(pilha.indexOf(a.id)).forEach(x => emCiclo.add(x)); return; }
    visit.set(a.id, 1);
    for (const b of a.basis) if (ids.has(b)) dfs(ads.find(x => x.id === b)!, [...pilha, a.id]);
    visit.set(a.id, 2); ordem.push(a);
  };
  ads.forEach(a => dfs(a, []));
  if (emCiclo.size) issues.push(issue('CA-20', 'erro', 'additions', t('As bases dos custos adicionais formam um ciclo: {x}.', { x: [...emCiclo].map(i => ads.find(a => a.id === i)?.rotulo || i).join(' → ') }), t('Retire um dos adicionais da base do outro.'), ['execucao', 'memoria']));
  const porId = new Map<string, CostLine>();
  const opc = () => linhas.filter(l => l.kind !== 'additional' && l.completeness === 'complete');
  for (const a of ordem) {
    const l = nova({ id: a.id, optionId: null, componentId: a.type, formulaId: 'additional_v1', kind: 'additional', rotulo: a.rotulo, sourceIds: a.sourceIds, originType: a.originType, confirmationStatus: a.confirmationStatus, costClass: 'operation', inputs: { rateBp: a.rateBp as any, enabled: a.enabled ? 1 : 0 } });
    linhas.push(l); porId.set(a.id, l);
    if (emCiclo.has(a.id)) { l.completeness = 'invalid'; continue; }
    if (!a.enabled) { l.rateBp = 0; l.basisLineIds = []; l.baseMinor = 0; l.inputs.naoAplica = 1; continue; }
    const max = a.regraExcecional ? Infinity : (a.rateMaxBp ?? BP);
    const e = estadoNum(a.rateBp, v => v >= 0 && v <= max);
    if (e === 'invalido') { l.completeness = 'invalid'; issues.push(issue('VAL-07', 'erro', 'additions.' + a.id, t('Percentual de "{x}" fora da faixa permitida.', { x: a.rotulo }), t('Corrija o percentual; acima de 100% exige regra excepcional explícita.'), ['execucao', 'memoria'])); continue; }
    if (e !== 'valor') { l.completeness = 'pending'; l.faltam = [t('percentual')]; issues.push(issue('CAL-11', 'pendencia', 'additions.' + a.id, t('Valor pendente em "{x}": {f}.', { x: a.rotulo, f: t('percentual') }), t('Valor pendente; não incluído no total conhecido.'), ['sintese', 'execucao', 'memoria'])); continue; }
    const base: CostLine[] = [];
    for (const b of a.basis) {
      if (b === 'trabalho') base.push(...opc().filter(x => x.kind === 'role' || (x.kind === 'generic' && x.inputs.trabalho === 1)));
      else if (b === 'diretos') base.push(...opc());
      else { const x = porId.get(b); if (x && x.completeness === 'complete') base.push(x); }
    }
    const uniq = [...new Map(base.filter(x => !a.exclusions.includes(x.id)).map(x => [x.id, x])).values()];
    const baseMes = Array.from({ length: H }, (_, k) => somar(uniq.map(x => x.months[k])));
    const baseTot = somar(baseMes), rate = a.rateBp as number;
    l.basisLineIds = uniq.map(x => x.id); l.baseMinor = baseTot; l.rateBp = rate;
    const total = mulDiv([baseTot, rate], BP);
    l.months = ratear(total, baseMes); l.amountMinor = total;
    const cov = cobertura(a.coveredBp, 'additions.' + a.id + '.coveredBp', a.rotulo);
    l.newMinor = mulDiv([total, BP - cov], BP); l.coveredMinor = total - l.newMinor; l.newMonths = ratear(l.newMinor, l.months);
    // classe do adicional: proporcional às classes das linhas da base (como na metodologia da ferramenta)
    const cls: CostClass[] = ['investment', 'operation', 'measured_consumption'];
    const pesoCls = cls.map(c => somar(uniq.map(x => x.kind === 'additional' ? ((x as any).classSplit?.[c] || 0) : x.costClass === c ? x.amountMinor : 0)));
    const split = ratear(total, pesoCls.some(v => v > 0) ? pesoCls : [0, 1, 0]);
    (l as any).classSplit = { investment: split[0], operation: split[1], measured_consumption: split[2] };
    l.costClass = split[0] > split[1] ? 'investment' : 'operation';
    // rateio do adicional entre as opções, na proporção da base (alocação; não soma de novo: REL-10/CAL-08)
    const porOp = new Map<string, number>();
    for (const x of uniq) { const al = x.allocations || (x.optionId ? [{ optionId: x.optionId, amountMinor: x.amountMinor }] : (x.allocations || [])); for (const y of al) porOp.set(y.optionId, (porOp.get(y.optionId) || 0) + y.amountMinor); }
    if (porOp.size) { const ks = [...porOp.keys()], a2 = ratear(total, ks.map(k => porOp.get(k)!)); l.allocations = ks.map((k, i) => ({ optionId: k, amountMinor: a2[i] })); }
  }
  return { linhas, issues, H };
}

function totaisDe(linhas: CostLine[], H: number): Totais {
  const ok = linhas.filter(l => l.completeness === 'complete');
  const mensal = Array.from({ length: H }, (_, k) => somar(ok.map(l => l.months[k])));
  const mensalNovo = Array.from({ length: H }, (_, k) => somar(ok.map(l => l.newMonths[k])));
  const econ = somar(ok.map(l => l.amountMinor)), novo = somar(ok.map(l => l.newMinor));
  const porClasse: Record<CostClass, number> = { investment: 0, operation: 0, measured_consumption: 0 };
  for (const l of ok) { const sp = (l as any).classSplit; if (sp) (Object.keys(porClasse) as CostClass[]).forEach(c => { porClasse[c] += sp[c] || 0; }); else porClasse[l.costClass] += l.amountMinor; }
  const porOpcao: Record<string, number> = {};
  for (const l of ok.filter(l => l.kind !== 'additional')) for (const a of l.allocations || [{ optionId: l.optionId as string, amountMinor: l.amountMinor }]) porOpcao[a.optionId] = (porOpcao[a.optionId] || 0) + a.amountMinor;
  const porAno = Array.from({ length: Math.ceil(H / 12) }, (_, i) => ({ ano: i + 1, de: i * 12 + 1, ate: Math.min(H, i * 12 + 12),
    econ: somar(mensal.slice(i * 12, i * 12 + 12)), novo: somar(mensalNovo.slice(i * 12, i * 12 + 12)) }));
  const pend = linhas.filter(l => l.completeness === 'pending' || l.completeness === 'invalid');
  return { econ, novo, coberto: econ - novo, direto: somar(ok.filter(l => l.kind !== 'additional').map(l => l.amountMinor)), adicionais: somar(ok.filter(l => l.kind === 'additional').map(l => l.amountMinor)),
    trabalho: somar(ok.filter(l => l.kind === 'role' || (l.kind === 'generic' && l.inputs.trabalho === 1)).map(l => l.amountMinor)), porClasse, porOpcao, porAno, mensal, mensalNovo,
    mediaMensal: H ? mulDiv([econ], H) : 0, parcial: pend.length > 0, pendentes: pend.length, fora: somar(linhas.map(l => l.outsideMinor)) };
}

function esforcoDe(inp: PlanInput, linhas: CostLine[], H: number): Esforco {
  const ok = new Set(linhas.filter(l => l.kind === 'role' && l.completeness === 'complete').map(l => l.id));
  const rs = inp.roles.filter(r => ok.has(r.id));
  let fteMax = 0;
  for (let m = 1; m <= H; m++) fteMax = Math.max(fteMax, somar(rs.filter(r => m >= (r.startMonth as number) && m < (r.startMonth as number) + (r.durationMonths as number)).map(r => (r.quantity as number) * (r.dedicationBp as number))));
  return { pessoas: somar(rs.map(r => r.quantity as number)), fteMax: fteMax / BP, pessoasMes: somar(rs.map(r => (r.quantity as number) * (r.dedicationBp as number) * Math.min(r.durationMonths as number, Math.max(0, H - (r.startMonth as number) + 1)))) / BP };
}

/** TMP-06/07: cenário depois do plano, só com os componentes elegíveis, pelos meses informados. */
function continuidadeDe(inp: PlanInput, linhas: CostLine[]): Continuidade {
  const ok = new Set(linhas.filter(l => l.completeness === 'complete').map(l => l.id));
  const C = inp.continuity.months > 0 ? inp.continuity.months : 12;
  const roles = inp.roles.filter(r => r.continuityEligible && ok.has(r.id)).map(r => ({ ...r, startMonth: 1, durationMonths: C }));
  const purchases = inp.purchases.filter(p => p.continuityEligible && p.pricePeriod !== 'once' && ok.has(p.id)).map(p => ({ ...p, startMonth: 1, durationMonths: C }));
  const elegiveis = [...roles.map(r => r.id), ...purchases.map(p => p.id)];
  if (!elegiveis.length) return { elegiveis, confirmada: false, meses: C, linhas: [], total: 0, semBase: true };
  const sub: PlanInput = { ...inp, roles, purchases, lines: [] };
  const lv = livroDe(sub, C);
  return { elegiveis, confirmada: inp.continuity.confirmed, meses: C, linhas: lv.linhas.filter(l => l.completeness === 'complete' && l.amountMinor > 0), total: totaisDe(lv.linhas, C).econ, semBase: false };
}

function escalar(inp: PlanInput, fator: number, filtro: { roles?: (r: RoleAllocation) => boolean; purchases?: (p: PurchasedComponent) => boolean; lines?: (id: string) => boolean }): PlanInput {
  const k = Math.round(fator * BP);
  return { ...inp,
    roles: inp.roles.map(r => filtro.roles?.(r) && ehNum(r.monthlyMinor) ? { ...r, monthlyMinor: mulDiv([r.monthlyMinor, k], BP) } : r),
    purchases: inp.purchases.map(p => filtro.purchases?.(p) && ehNum(p.unitPriceMinor) ? { ...p, unitPriceMinor: mulDiv([p.unitPriceMinor, k], BP) } : p),
    lines: inp.lines.map(g => filtro.lines?.(g.id) && ehNum(g.amountMinor) ? { ...g, amountMinor: mulDiv([g.amountMinor, k], BP) } : g) };
}

/** SEN-01 a SEN-04: cada cenário recalcula o demonstrativo inteiro a partir de uma cópia do cenário-base. */
function sensibilidadeDe(inp: PlanInput, H: number, base: Totais, linhas: CostLine[]): Cenario[] {
  const tot = (x: PlanInput) => totaisDe(livroDe(x, H).linhas, H).econ;
  const out: Cenario[] = [];
  const add = (id: Cenario['id'], rotulo: string, variavel: string, pct: number, x: PlanInput, afetados: string[]) => { const v = tot(x); out.push({ id, rotulo, variavel, pct, total: v, diferenca: v - base.econ, afetados, parcial: base.parcial }); };
  const papeis = linhas.filter(l => l.kind === 'role' && l.completeness === 'complete');
  if (papeis.length) add('salarios', t('Custos salariais +10%'), t('custo mensal de todos os papéis'), 10, escalar(inp, 1.1, { roles: () => true }), papeis.map(l => l.rotulo));
  const taxa = inp.additions.find(a => a.type === 'taxa' && a.enabled && ehNum(a.rateBp) && a.rateBp > 0);
  if (taxa) add('taxa_zero', t('Taxa administrativa zero'), t('{x}: de {p}% para 0%', { x: taxa.rotulo, p: (taxa.rateBp as number) / 100 }), -100, { ...inp, additions: inp.additions.map(a => a.id === taxa.id ? { ...a, rateBp: 0 } : a) }, [taxa.rotulo]);
  if (papeis.length) add('trabalho', t('Trabalho direto +20%'), t('todo o trabalho de pessoas'), 20, escalar(inp, 1.2, { roles: () => true }), papeis.map(l => l.rotulo));
  const ativas = Object.entries(base.porOpcao).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (ativas.length > 1) {
    const [op] = ativas[0], nome = inp.selections.find(s => s.optionId === op)?.option || op;
    add('maior_opcao', t('Maior opção +20%'), nome, 20, escalar(inp, 1.2, { roles: r => r.optionId === op, purchases: p => p.optionId === op, lines: id => inp.lines.find(g => g.id === id)?.optionId === op }), [nome]);
  } else {
    const maior = linhas.filter(l => l.kind !== 'additional' && l.completeness === 'complete').sort((a, b) => b.amountMinor - a.amountMinor)[0];
    if (maior) add('maior_opcao', t('Maior componente +20%'), maior.rotulo, 20, escalar(inp, 1.2, { roles: r => r.id === maior.id, purchases: p => p.id === maior.id, lines: id => id === maior.id }), [maior.rotulo]);
  }
  return out;
}

/** Pendências operacionais e de identificação (2.7) e a situação do plano. */
function operacional(inp: PlanInput, H: number, issues: ValidationIssue[]) {
  const c = inp.context;
  if (c.nomeProvisorio || !c.nome.trim()) issues.push(issue('FL-01', 'pendencia', 'context.nome', t('Nome do plano provisório.'), t('Informe o nome do plano.'), ['sintese']));
  if (!c.nivel) issues.push(issue('FL-01', 'pendencia', 'context.nivel', t('Nível administrativo a definir.'), t('Informe se o plano é nacional, estadual, municipal ou institucional.'), ['sintese', 'execucao']));
  if (!c.abrangencia.trim()) issues.push(issue('FL-01', 'pendencia', 'context.abrangencia', t('Abrangência a definir.'), t('Descreva quais órgãos, unidades e públicos entram no plano.'), ['sintese', 'execucao']));
  if (!c.responsavel.trim()) issues.push(issue('TXT-05', 'pendencia', 'context.responsavel', t('Responsável institucional a designar.'), t('Indique a área ou função responsável pelo plano.'), ['sintese'], false));
  if (!ehNum(c.horizonMonths) || !Number.isInteger(c.horizonMonths) || c.horizonMonths < 1) issues.push(issue('VAL-03', 'erro', 'context.horizonMonths', t('Horizonte do plano inválido.'), t('Informe a duração em meses inteiros.'), ['sintese', 'execucao']));
  if (!inp.confirmations.premissas) issues.push(issue('REV-02', 'pendencia', 'confirmations.premissas', t('Premissas de equipe, prazos e salários ainda não confirmadas.'), t('Revise e confirme as premissas na etapa 7.'), ['sintese', 'memoria']));
  if (!inp.confirmations.adicionais) issues.push(issue('REV-03', 'pendencia', 'confirmations.adicionais', t('Percentuais dos custos adicionais e rota de execução ainda não confirmados.'), t('Confirme viagens, indiretos e taxa na etapa 6.'), ['sintese', 'execucao']));
  if (inp.moedaValores && inp.moedaValores !== inp.currency.code) issues.push(issue('FL-12', 'erro', 'currency', t('Há valores informados em {a}, mas a moeda do plano agora é {b}.', { a: inp.moedaValores, b: inp.currency.code }), t('Converta os valores ou confirme que já estão na nova moeda (etapa 7).'), ['sintese', 'memoria']));
  for (const s of inp.selections.filter(x => x.active)) {
    const op = inp.optionPlans[s.optionId]; if (!op) continue;
    const ents = op.deliverables.filter(d => !d.retirada);
    const conf = ents.filter(d => d.confirmationStatus === 'confirmed');
    // AJ-03: toda entrega que continua ativa precisa estar confirmada e completa; a proposta mantida é pendência
    if (!ents.length) issues.push(issue('TXT-08', 'pendencia', 'optionPlans.' + s.optionId + '.deliverables', t('{x}: entregas a definir.', { x: s.option }), t('Inclua e confirme as entregas na etapa 4.'), ['sintese', 'execucao']));
    for (const d of ents.filter(d => d.confirmationStatus !== 'confirmed')) issues.push(issue('TXT-08', 'pendencia', 'deliverables.' + d.id, t('Entrega "{x}" ainda é uma proposta.', { x: d.title }), t('Confirme ou retire a entrega na etapa 4.'), ['sintese', 'execucao']));
    // AJ-03: indicadores definidos ou dispensados com motivo
    for (const ind of op.indicators) if (!(ind.dispensa || '').trim() && (!ind.inicial.trim() || !ind.alvo.trim() || !ind.prazo.trim() || !ind.responsavel.trim()))
      issues.push(issue('EXE-02', 'pendencia', 'indicators.' + ind.id, t('Indicador "{x}" sem valor inicial, alvo, prazo ou responsável.', { x: ind.nome }), t('Defina o indicador ou registre a dispensa com o motivo na etapa 5.'), ['execucao']));
    for (const d of conf) {
      const falt: string[] = [];
      if (!d.description.trim()) falt.push(t('descrição')); if (!d.executor.trim()) falt.push(t('área executora')); if (!d.approver.trim()) falt.push(t('área de aceite'));
      if (!d.acceptanceCriterion.trim()) falt.push(t('critério de aceite')); if (!d.evidence.trim()) falt.push(t('evidência'));
      const okM = ehNum(d.startMonth) && ehNum(d.endMonth);
      if (!okM) falt.push(t('prazo'));
      if (falt.length) issues.push(issue('EXE-01', 'pendencia', 'deliverables.' + d.id, t('Entrega "{x}" sem {f}.', { x: d.title, f: falt.join(', ') }), t('Complete a entrega na etapa 5.'), ['execucao']));
      if (okM && (d.endMonth as number) < (d.startMonth as number)) issues.push(issue('VAL-05', 'erro', 'deliverables.' + d.id, t('Entrega "{x}" termina antes de começar.', { x: d.title }), t('Corrija o início ou o fim.'), ['execucao']));
      if (okM && ehNum(c.horizonMonths) && ((d.endMonth as number) > c.horizonMonths || (d.startMonth as number) < 1)) issues.push(issue('VAL-11', 'erro', 'deliverables.' + d.id, t('Entrega "{x}" fora do horizonte do plano.', { x: d.title }), t('Ajuste o prazo da entrega ou o horizonte.'), ['execucao']));
    }
    // VAL-05: dependências sem ciclo
    const mapa = new Map(ents.map(d => [d.id, d])), est = new Map<string, number>();
    const ciclo = (id: string): boolean => { if (est.get(id) === 1) return true; if (est.get(id) === 2) return false; est.set(id, 1); const r = (mapa.get(id)?.dependencyIds || []).some(x => mapa.has(x) && ciclo(x)); est.set(id, 2); return r; };
    for (const d of ents) if (ciclo(d.id)) { issues.push(issue('VAL-05', 'erro', 'deliverables.' + d.id, t('As dependências das entregas de {x} formam um ciclo.', { x: s.option }), t('Retire uma das dependências.'), ['execucao'])); break; }
    for (const dp of op.dependencies.filter(x => x.situacao === 'condicao' && (!(x.responsavel || '').trim() || !(x.quando || '').trim())))
      issues.push(issue('OPT-03', 'pendencia', 'dependencies.' + dp.id, t('Condição assumida sem responsável ou momento de resolução: {x}.', { x: dp.texto }), t('Indique quem acompanha a condição e quando ela se resolve (etapa 5).'), ['sintese', 'execucao']));
    for (const dp of op.dependencies.filter(x => x.situacao === 'pendente')) issues.push(issue('OPT-03', 'pendencia', 'dependencies.' + dp.id, t('Dependência a resolver: {x}.', { x: dp.texto }), t('Marque como resolvida ou assuma como condição.'), ['execucao']));
  }
}

function situacaoDe(inp: PlanInput, linhas: CostLine[], issues: ValidationIssue[]): Situation {
  if (!inp.selections.some(s => s.active)) return 'rascunho';
  if (linhas.some(l => l.completeness === 'pending' || l.completeness === 'invalid')) return 'parcial';
  if (issues.some(i => i.bloqueiaCompleto && (i.severity === 'erro' || i.severity === 'pendencia'))) return 'calculado_pendencias';
  return 'completo_revisao';
}

/** GER-03 a GER-06: o resultado consolidado. */
export function calcular(inp: PlanInput): Resultado {
  seq = 0;
  const H = ehNum(inp.context.horizonMonths) && inp.context.horizonMonths >= 1 ? Math.round(inp.context.horizonMonths) : 1;
  const { linhas, issues } = livroDe(inp, H);
  const totais = totaisDe(linhas, H);
  const ok = linhas.filter(l => l.completeness === 'complete');
  const id = (nome: string, a: number, b: number) => ({ nome, ok: a === b, a, b });
  const identidades = [
    id(t('Opções diretas + adicionais = total'), somar(Object.values(totais.porOpcao)) + totais.adicionais, totais.econ),
    id(t('Investimento + operação + consumo medido = total'), totais.porClasse.investment + totais.porClasse.operation + totais.porClasse.measured_consumption, totais.econ),
    id(t('Soma dos meses = total do horizonte'), somar(totais.mensal), totais.econ),
    id(t('Soma dos anos = total do horizonte'), somar(totais.porAno.map(a => a.econ)), totais.econ),
    id(t('Recurso novo + parcela já coberta = custo econômico'), totais.novo + totais.coberto, totais.econ),
    id(t('Meses de cada linha = valor da linha'), somar(ok.map(l => somar(l.months))), somar(ok.map(l => l.amountMinor))),
  ];
  operacional(inp, H, issues);
  // REV-02: ordem por impacto conhecido (maior primeiro), depois erros, pendências e avisos
  const peso = { erro: 0, pendencia: 1, aviso: 2 } as const;
  issues.sort((a, b) => peso[a.severity] - peso[b.severity] || (b.impactMinor || 0) - (a.impactMinor || 0));
  return { linhas, totais, esforco: esforcoDe(inp, linhas, H), identidades, continuidade: continuidadeDe(inp, linhas),
    sensibilidade: sensibilidadeDe(inp, H, totais, linhas), issues, situacao: situacaoDe(inp, linhas, issues), horizonte: H };
}
