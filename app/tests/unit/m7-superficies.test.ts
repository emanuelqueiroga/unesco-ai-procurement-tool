// Modelo 7 · AJ-01, AJ-02 e AJ-04: plano principal (orcamentoV16) e relatório com a mesma conta, hierarquia ativa e
// cobertura numa só informação. A massa sintética da avaliação (seção 7) é montada dentro do caso da ferramenta.
import { describe, it, expect } from 'vitest';
import caso from '../fixtures/m7/protecao-dados.json';
import { planInputDe } from '../../src/percurso/m7/deEstado';
import { calcular } from '../../src/percurso/m7/motor';
import { identidadesDe } from '../../src/percurso/m7/modelo';
import { orcamentoV16 } from '../../src/percurso/orcamentoV016';

const K = 'protecao-de-dados-pessoais-e-privacidade';
function massa(ajuste: (p: Record<string, any>) => void = () => {}) {
  const s = JSON.parse(JSON.stringify(caso));
  const papeis: Record<string, any> = {
    'Coordenação': { qtd: 1, unit: 10000 }, 'Especialista em direito de proteção de dados': { qtd: 2, unit: 10000 }, 'Especialista em dados educacionais': { qtd: 1, unit: 8000 },
    'Encarregado de proteção de dados': { qtd: 1, unit: 8000 }, 'Analista de consulta pública': { qtd: 1, unit: 5000 }, 'Apoio administrativo': { qtd: 1, unit: 3000 } };
  ajuste(papeis);
  s.ctx.govOrcamento.itens.g11.custos = { [K]: { papeis } };
  s.ctx.govOrcamento.duracao = 24;
  s.ctx.govOrcamento.adicionais = { viagens: 25, overhead: 15, taxa: 7, temViagens: 'sim', overheadCoberto: 'nao', executor: 'onu', temFormacao: 'nao' };
  return s;
}
const plano = (s: any) => { const o = orcamentoV16(s, 'governanca'); return { total: Math.round((o.informado + o.estimado) * 100), novo: Math.round((o.informado + o.estimado - o.existentes) * 100) }; };

describe('Modelo 7 · uma só conta em todas as superfícies (AJ-01)', () => {
  it('massa: R$ 658.800,00 no plano e no relatório', () => {
    const s = massa(), r = calcular(planInputDe(s));
    expect(r.totais.econ).toBe(65880000);
    expect(plano(s).total).toBe(65880000);
    expect(identidadesDe(planInputDe(s), r).every(i => i.ok)).toBe(true);
  });
  it('coordenação a 25%: R$ 613.050,00 nos dois; adicionais da variante', () => {
    const s = massa(p => { p['Coordenação'].ded = 25; }), r = calcular(planInputDe(s));
    expect(r.totais.econ).toBe(61305000);
    expect(r.totais.trabalho).toBe(40200000);
    expect(r.linhas.filter(l => l.kind === 'additional').map(l => l.amountMinor)).toEqual([10050000, 7537500, 3517500]);
    expect(plano(s).total).toBe(61305000);
  });
  it('AJ-04: coordenação coberta (caixa ou parcela) dá recurso novo de R$ 598.800,00 nos dois', () => {
    for (const aj of [(p: any) => { p['Coordenação'].existente = true; }, (p: any) => { p['Coordenação'].coberto = 100; }]) {
      const s = massa(aj), r = calcular(planInputDe(s));
      expect(r.totais.econ).toBe(65880000); expect(r.totais.novo).toBe(59880000); expect(plano(s).novo).toBe(59880000);
    }
    const s = massa(p => { p['Coordenação'].ded = 25; p['Coordenação'].coberto = 100; });
    expect(calcular(planInputDe(s)).totais.novo).toBe(58305000); expect(plano(s).novo).toBe(58305000);
  });
  it('compras entram nas duas contas; sem preço ficam fora das duas', () => {
    const s = massa(); s.ctx.govOrcamento.itens.g11.custos[K].compras = [{ id: 'c1', rotulo: 'Plataforma', qtd: 1, preco: 1200, periodo: 'month', inicio: 1, meses: 12, classe: 'operation' }, { id: 'c2', rotulo: 'Sem preço', qtd: 1, preco: null, periodo: 'once', inicio: 1 }];
    const r = calcular(planInputDe(s));
    expect(r.totais.econ).toBe(plano(s).total);
    expect(r.situacao).toBe('parcial');
  });
  it('papel além do horizonte: só a parte dentro dele entra, nos dois', () => {
    const s = massa(p => { p['Encarregado de proteção de dados'].inicio = 7; }), r = calcular(planInputDe(s));
    expect(r.totais.econ).toBe(plano(s).total);
    expect(r.linhas.find(l => l.rotulo === 'Encarregado de proteção de dados')!.outsideMinor).toBe(2400000);
    expect(r.situacao).not.toBe('completo_revisao');
  });
});

describe('Modelo 7 · hierarquia ativa (AJ-02)', () => {
  it('sem a prioridade de governança, nenhuma opção entra; as respostas continuam guardadas', () => {
    const s = massa(); s.ctx.prioridades = ['sobre'];
    const inp = planInputDe(s);
    expect(inp.selections).toHaveLength(0);
    expect(calcular(inp).situacao).toBe('rascunho');
    expect(s.ctx.govOrcamento.itens.g11.custos[K].papeis['Coordenação'].unit).toBe(10000);
  });
  it('sem o desafio, a opção sai', () => {
    const s = massa(); s.ctx.problemas = [];
    expect(planInputDe(s).selections).toHaveLength(0);
  });
});

describe('Modelo 7 · fechamento operacional (AJ-03)', () => {
  const completar = (s: any, confirmadas: number, condResp: boolean, indicadores: boolean) => {
    s.caso.rel7 = { versao: 1, contexto: { nome: 'Plano', nivel: 'institucional', abrangencia: 'Rede', responsavel: 'Dados' },
      opcoes: { [K]: { entregas: ['ENT-01', 'ENT-02', 'ENT-03', 'ENT-04'].map((id, i) => ({ id, origem: 'catalogo', status: i < confirmadas ? 'confirmed' : 'pending', executor: 'Jurídico', aceite: 'Gabinete', inicio: 1 + i, fim: 2 + i })),
        dependencias: { D1: { situacao: 'condicao', ...(condResp ? { responsavel: 'Jurídico', quando: 'mês 2' } : {}) }, D2: 'resolvida', D3: 'resolvida' },
        indicadores: indicadores ? ['I1', 'I2', 'I3'].map(id => ({ id, inicial: '0', alvo: '100%', prazo: 'mês 24', responsavel: 'Dados' })) : [] } } };
    const inp = planInputDe(s), sig = (inp as any).__sig;
    s.caso.rel7.confirmacoes = { premissas: sig.premissas, adicionais: sig.adicionais, rota: sig.adicionais };
    return calcular(planInputDe(s));
  };
  it('1 de 4 entregas confirmada, indicadores vazios e condição sem responsável: continua com pendências', () => {
    const r = completar(massa(), 1, false, false);
    expect(r.situacao).toBe('calculado_pendencias');
    expect(r.issues.filter(i => i.code === 'TXT-08')).toHaveLength(3);
    expect(r.issues.some(i => i.code === 'EXE-02')).toBe(true);
    expect(r.issues.some(i => i.code === 'OPT-03')).toBe(true);
  });
  it('todas as entregas, indicadores e condições definidos: completo para revisão', () => {
    expect(completar(massa(), 4, true, true).situacao).toBe('completo_revisao');
  });
});
