// Modelo 7 · resumo executivo: painel, prontidão por critérios explícitos, riscos P × I, TCO e recomendação por regras.
import { describe, it, expect } from 'vitest';
import caso from '../fixtures/m7/protecao-dados.json';
import { planInputDe } from '../../src/percurso/m7/deEstado';
import { calcular } from '../../src/percurso/m7/motor';
import { modeloDe } from '../../src/percurso/m7/modelo';
import { nivelDe, prontidaoDe, recomendacaoDe, piDe } from '../../src/percurso/m7/resumo';

const F = { m: (v: number) => 'R$ ' + (v / 100).toFixed(2), n: (v: number) => String(v), data: '28/12/2026' };
const K = 'protecao-de-dados-pessoais-e-privacidade';
const montar = (ajuste?: (r: any) => void) => { const s = JSON.parse(JSON.stringify(caso)); if (ajuste) { s.caso.rel7 = s.caso.rel7 || { versao: 1 }; ajuste(s.caso.rel7); } const inp = planInputDe(s, new Date('2026-12-28T12:00:00Z')); return { inp, res: calcular(inp) }; };

describe('Modelo 7 · resumo executivo', () => {
  it('níveis de risco pelos limites documentados (1–3, 4–7, 8–14, 15–25)', () => {
    expect([nivelDe(1, 3), nivelDe(2, 2), nivelDe(2, 4), nivelDe(3, 5)]).toEqual(['baixo', 'moderado', 'alto', 'critico']);
  });
  it('sem avaliação da rede, P × I usa a sugestão do cadastro, marcada como sugestão', () => {
    const { inp } = montar(); const r = inp.optionPlans[K].risks[0];
    expect(r.probabilidade).toBeNull(); expect(piDe(r)).toEqual({ p: 2, i: 4, sugerido: true });
  });
  it('caso inicial: pendências levam a "Revisar planejamento", com prontidão baixa', () => {
    const { inp, res } = montar(); const d = prontidaoDe(inp, res);
    expect(d.map(x => x.id)).toEqual(['tecnica', 'financeira', 'institucional', 'conformidade', 'sustentabilidade']);
    expect(recomendacaoDe(inp, res, d).rec).toBe('revisar');
  });
  it('painel antes da narrativa, com as seções da proposta e sem números inventados', () => {
    const { inp, res } = montar(); const m = modeloDe(inp, res, F), s1 = m.camadas[0];
    expect(s1.titulo).toBe('Resumo executivo');
    expect(s1.secoes.map(x => x.id)).toEqual(['painel', 'identificacao', 'contexto-just', 'objeto', 'escopo', 'beneficiarios', 'procurement', 'alternativas', 'viabilidade', 'financeira', 'cronograma', 'equipe-gov', 'riscos', 'resultados', 'sustentabilidade', 'ia', 'recomendacao']);
    const txt = JSON.stringify(s1);
    expect(txt).toContain(F.m(res.totais.econ));
    expect(txt).toContain('Disponibilidade orçamentária'); expect(txt).toContain('não calculável sem a disponibilidade');
  });
  it('TCO: plano + continuidade anual nos anos depois do horizonte', () => {
    const { inp, res } = montar(); const m = modeloDe(inp, res, F);
    const anual = Math.round(res.continuidade.total / res.continuidade.meses * 12);
    const alt = JSON.stringify(m.camadas[0].secoes.find(x => x.id === 'alternativas'));
    expect(alt).toContain(F.m(res.totais.econ + anual)); expect(alt).toContain(F.m(res.totais.econ + 3 * anual));
  });
  it('disponibilidade informada calcula o déficit', () => {
    const { inp, res } = montar(r => { r.orcamento = { disponivel: 100000, fonte: 'orçamento da secretaria' }; });
    expect(inp.orcamento?.disponivelMinor).toBe(10000000);
    const fin = JSON.stringify(modeloDe(inp, res, F).camadas[0].secoes.find(x => x.id === 'financeira'));
    expect(fin).toContain(F.m(res.totais.novo - 10000000));
  });
  it('probabilidade e impacto informados pela rede substituem a sugestão', () => {
    const { inp } = montar(r => { r.opcoes = { [K]: { riscos: [{ id: 'R1', probabilidade: 5, impacto: 5 }] } }; });
    const r = inp.optionPlans[K].risks.find(x => x.id === 'R1')!;
    expect(piDe(r)).toEqual({ p: 5, i: 5, sugerido: false }); expect(nivelDe(5, 5)).toBe('critico');
  });
});
