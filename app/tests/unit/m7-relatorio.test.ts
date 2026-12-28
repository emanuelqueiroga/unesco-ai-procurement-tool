// Modelo 7: caso de referência (só Proteção de dados) montado a partir do estado da ferramenta, e coerência entre camadas.
import { describe, it, expect } from 'vitest';
import caso from '../fixtures/m7/protecao-dados.json';
import massa from '../fixtures/m7/massa-sintetica.json';
import { planInputDe } from '../../src/percurso/m7/deEstado';
import { calcular } from '../../src/percurso/m7/motor';
import { modeloDe } from '../../src/percurso/m7/modelo';
import { orcamentoV16 } from '../../src/percurso/orcamentoV016';
import type { PlanInput } from '../../src/percurso/m7/tipos';

const F = { m: (v: number) => 'R$ ' + (v / 100).toFixed(2), n: (v: number) => String(v), data: '27/12/2026' };
const texto = (x: unknown) => JSON.stringify(x);

describe('Modelo 7 · caso de referência a partir do estado', () => {
  const s = JSON.parse(JSON.stringify(caso));
  const inp = planInputDe(s, new Date('2026-12-27T12:00:00Z'));
  const res = calcular(inp);
  it('CA-01: só a opção ativa e seus adicionais', () => {
    expect(inp.selections.map(x => x.option)).toEqual(['Proteção de dados pessoais e privacidade']);
    expect(inp.roles).toHaveLength(6);
    expect(res.linhas.filter(l => l.kind === 'additional').map(l => l.id)).toEqual(['viagens', 'overhead', 'taxa']);
  });
  it('CAL-01: total igual ao do motor da ferramenta (mesma metodologia)', () => {
    const o = orcamentoV16(s, 'governanca');
    const antigo = Math.round(((o.totalComEstimativas ?? (o.informado + o.estimado)) as number) * 100);
    expect(Math.abs(res.totais.econ - antigo)).toBeLessThanOrEqual(3);
    expect(res.identidades.every(i => i.ok)).toBe(true);
  });
  it('CA-04/CA-08: entregas sugeridas ficam propostas; sem aprovação presumida', () => {
    const d = inp.optionPlans['protecao-de-dados-pessoais-e-privacidade'].deliverables;
    expect(d.map(x => x.id)).toEqual(['ENT-01', 'ENT-02', 'ENT-03', 'ENT-04']);
    expect(d.every(x => x.confirmationStatus === 'pending')).toBe(true);
    expect(res.situacao).toBe('calculado_pendencias');
  });
  it('CA-09: sem data de início, meses relativos', () => { expect(inp.context.startDate).toBeNull(); });
  const m = modeloDe(inp, res, F);
  it('CA-27/CA-31: síntese com opção nomeada, pedido padrão e sem aprovação', () => {
    const s1 = texto(m.camadas[0]);
    expect(s1).toContain('Proteção de dados pessoais e privacidade');
    expect(s1).toContain('Validar escopo e premissas para concluir o planejamento.');
    expect(s1).not.toMatch(/Aprove|aprovar R\$/);
    expect(s1).toContain('Média de');
  });
  it('CA-29: anexo de equipe lista todos os papéis', () => {
    const t3 = texto(m.camadas[2]);
    for (const r of inp.roles) expect(t3).toContain(r.rotulo);
  });
  it('CA-32: mesmo total nas três camadas', () => {
    const tot = F.m(res.totais.econ);
    for (const c of m.camadas) expect(texto(c)).toContain(tot);
  });
  it('CA-38: singular correto com uma opção', () => { expect(texto(m.camadas[0])).not.toContain('1 opções'); });
  it('CA-10: alternativas não comparadas', () => { expect(texto(m.camadas[1])).toContain('Alternativas não comparadas.'); });
});

describe('Modelo 7 · massa sintética no relatório', () => {
  const inp = JSON.parse(JSON.stringify(massa)) as PlanInput;
  const m = modeloDe(inp, calcular(inp), F);
  it('síntese traz os números da referência editorial (4.11)', () => {
    const s1 = texto(m.camadas[0]);
    for (const v of ['R$ 658800.00', 'R$ 432000.00', 'R$ 226800.00', 'R$ 585600.00', 'R$ 73200.00', 'R$ 27450.00']) expect(s1).toContain(v);
  });
});
