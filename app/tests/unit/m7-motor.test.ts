// Modelo 7: massa sintética da especificação (4.9) e casos de aceite de custos e tempo (CA-11 a CA-26),
// mais os de fluxo que o motor decide sozinho (CA-01, CA-02, CA-05, CA-08, CA-09).
import { describe, it, expect } from 'vitest';
import massa from '../fixtures/m7/massa-sintetica.json';
import { calcular, ratear } from '../../src/percurso/m7/motor';
import type { PlanInput } from '../../src/percurso/m7/tipos';

const base = () => JSON.parse(JSON.stringify(massa)) as PlanInput;
const R = (centavos: number) => centavos / 100;

describe('Modelo 7 · massa sintética', () => {
  const r = calcular(base());
  it('CA-11: trabalho de R$ 432.000,00 e total de R$ 658.800,00', () => {
    expect(R(r.totais.trabalho)).toBe(432000);
    expect(R(r.totais.econ)).toBe(658800);
    expect(r.linhas.filter(l => l.kind === 'role').map(l => R(l.amountMinor))).toEqual([60000, 160000, 64000, 96000, 40000, 12000]);
  });
  it('CA-12: 7 pessoas, 5,5 FTE no máximo simultâneo, 54 pessoas-mês', () => {
    expect(r.esforco).toEqual({ pessoas: 7, fteMax: 5.5, pessoasMes: 54 });
  });
  it('CA-13: viagens, indiretos e taxa', () => {
    const a = (id: string) => R(r.linhas.find(l => l.id === id)!.amountMinor);
    expect([a('viagens'), a('overhead'), a('taxa')]).toEqual([108000, 81000, 37800]);
    expect(r.linhas.find(l => l.id === 'taxa')!.basisLineIds).not.toContain('overhead');
  });
  it('CA-14: perfil mensal e anual', () => {
    expect(R(r.totais.mensal[0])).toBe(66337.5);
    expect(R(r.totais.mensal[7])).toBe(66337.5);
    expect(R(r.totais.mensal[8])).toBe(13725);
    expect(R(r.totais.mensal[12])).toBe(6100);
    expect(r.totais.porAno.map(a => R(a.econ))).toEqual([585600, 73200]);
    expect(R(r.totais.mediaMensal)).toBe(27450);
  });
  it('CAL-13: todas as identidades fecham na menor unidade', () => {
    expect(r.identidades.every(i => i.ok)).toBe(true);
    expect(R(r.totais.novo)).toBe(658800);
  });
  it('CA-15: coordenação já coberta → recurso novo de R$ 598.800,00', () => {
    const x = base(); x.roles[0].coveredBp = 10000;
    const v = calcular(x);
    expect(R(v.totais.econ)).toBe(658800);
    expect(R(v.totais.novo)).toBe(598800);
    expect(v.identidades.every(i => i.ok)).toBe(true);
  });
  it('CA-26: continuidade só de L4 por 12 meses = R$ 73.200,00, hipótese sem confirmação', () => {
    expect(R(r.continuidade.total)).toBe(73200);
    expect(r.continuidade.confirmada).toBe(false);
    expect(r.continuidade.elegiveis).toEqual(['L4']);
    const parte = (id: string) => R(r.continuidade.linhas.find(l => l.id === id)!.amountMinor);
    expect([parte('L4'), parte('viagens'), parte('overhead'), parte('taxa')]).toEqual([48000, 12000, 9000, 4200]);
  });
  it('CA-23 a CA-25: sensibilidade independente', () => {
    const c = (id: string) => R(r.sensibilidade.find(x => x.id === id)!.total);
    expect(c('salarios')).toBe(724680);
    expect(c('taxa_zero')).toBe(621000);
    expect(c('trabalho')).toBe(790560);
  });
  it('CA-22: trabalho com prazo determinado é operação, não gasto permanente', () => {
    expect(r.linhas.filter(l => l.kind === 'role').every(l => l.costClass === 'operation' && l.recurrence === 'fixed_term')).toBe(true);
  });
});

describe('Modelo 7 · estados e validações', () => {
  it('CA-18: R$ 100,00 em três meses = 33,34 + 33,33 + 33,33', () => {
    expect(ratear(10000, [1, 1, 1])).toEqual([3334, 3333, 3333]);
  });
  it('CA-16: preço ausente → total conhecido parcial, item pendente', () => {
    const x = base();
    x.purchases.push({ id: 'C1', optionId: 'protecao-dados', rotulo: 'Licença de ferramenta', category: 'licenca', quantity: 2, unit: 'licença', unitPriceMinor: null, originalCurrency: 'BRL',
      pricePeriod: 'month', startMonth: 1, durationMonths: 12, costClass: 'operation', coveredBp: 0, continuityEligible: false, originType: 'user', sourceIds: [], confirmationStatus: 'pending' });
    const v = calcular(x);
    expect(v.situacao).toBe('parcial');
    expect(v.totais.parcial).toBe(true);
    expect(R(v.totais.econ)).toBe(658800);
    expect(v.linhas.find(l => l.id === 'C1')!.completeness).toBe('pending');
  });
  it('CA-17: preço zero justificado é preservado e diferente de ausência', () => {
    const x = base();
    x.purchases.push({ id: 'C2', optionId: 'protecao-dados', rotulo: 'Espaço cedido', category: 'servico', quantity: 1, unit: 'mês', unitPriceMinor: 0, originalCurrency: 'BRL', justificativaZero: 'cedido pela secretaria',
      pricePeriod: 'month', startMonth: 1, durationMonths: 6, costClass: 'operation', coveredBp: 0, continuityEligible: false, originType: 'user', sourceIds: [], confirmationStatus: 'confirmed' });
    const v = calcular(x);
    const l = v.linhas.find(l => l.id === 'C2')!;
    expect(l.completeness).toBe('complete');
    expect(l.amountMinor).toBe(0);
    expect(v.situacao).not.toBe('parcial');
  });
  it('CA-05: dedicação inválida não entra no cálculo', () => {
    const x = base(); x.roles[1].dedicationBp = 15000;
    const v = calcular(x);
    expect(v.linhas.find(l => l.id === 'L2')!.completeness).toBe('invalid');
    expect(v.issues.some(i => i.code === 'VAL-02')).toBe(true);
    expect(v.situacao).toBe('parcial');
  });
  it('CA-19: componente compartilhado fecha com a linha original sem duplicar', () => {
    const x = base();
    x.selections.push({ ...x.selections[0], optionId: 'outra', option: 'Outra opção' });
    x.purchases.push({ id: 'C3', optionId: 'protecao-dados', rotulo: 'Plataforma de consulta', category: 'servico', quantity: 1, unit: 'serviço', unitPriceMinor: 1000001, originalCurrency: 'BRL',
      pricePeriod: 'once', startMonth: 2, durationMonths: 1, costClass: 'investment', coveredBp: 0, continuityEligible: false, originType: 'user', sourceIds: [], confirmationStatus: 'confirmed',
      shared: [{ optionId: 'protecao-dados', shareBp: 5000 }, { optionId: 'outra', shareBp: 5000 }] });
    const v = calcular(x), l = v.linhas.find(l => l.id === 'C3')!;
    expect(l.allocations!.reduce((n, a) => n + a.amountMinor, 0)).toBe(1000001);
    expect(v.identidades.every(i => i.ok)).toBe(true);
  });
  it('CA-20: ciclo nas bases dos adicionais é rejeitado', () => {
    const x = base(); x.additions[0].basis = ['trabalho', 'taxa'];
    const v = calcular(x);
    expect(v.issues.some(i => i.code === 'CA-20')).toBe(true);
  });
  it('CA-21: papel além do horizonte aponta a parcela fora', () => {
    const x = base(); x.roles[3].startMonth = 7;
    const v = calcular(x), l = v.linhas.find(l => l.id === 'L4')!;
    expect(R(l.outsideMinor)).toBe(24000);
    expect(v.issues.some(i => i.code === 'VAL-11')).toBe(true);
    expect(v.situacao).not.toBe('completo_revisao');
  });
  it('CA-01/CA-02: opção desmarcada sai dos totais e do relatório', () => {
    const x = base(); x.selections[0].active = false;
    const v = calcular(x);
    expect(v.totais.econ).toBe(0);
    expect(v.situacao).toBe('rascunho');
    expect(v.linhas.filter(l => l.kind === 'role').every(l => l.completeness === 'inactive')).toBe(true);
  });
  it('VAL-10: moedas diferentes sem câmbio ficam pendentes; com câmbio, convertem', () => {
    const x = base();
    x.purchases.push({ id: 'C4', optionId: 'protecao-dados', rotulo: 'Curso', category: 'servico', quantity: 1, unit: 'curso', unitPriceMinor: 10000, originalCurrency: 'USD',
      pricePeriod: 'once', startMonth: 1, durationMonths: 1, costClass: 'operation', coveredBp: 0, continuityEligible: false, originType: 'user', sourceIds: [], confirmationStatus: 'confirmed' });
    expect(calcular(x).issues.some(i => i.code === 'VAL-10')).toBe(true);
    x.currency.fxRates = { USD: 5.5 };
    expect(calcular(x).linhas.find(l => l.id === 'C4')!.amountMinor).toBe(55000);
  });
  it('CA-08: sem entregas confirmadas, o plano não fica completo', () => {
    const v = calcular(base());
    expect(v.situacao).toBe('calculado_pendencias');
    expect(v.issues.some(i => i.code === 'REV-02')).toBe(true);
  });
});
