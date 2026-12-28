// Relatório dinâmico, etapa 7: capítulos de contexto, implementação e anexos, e as respostas da tela
// "Sobre o seu plano" (caso.rel9) chegando ao relatório.
import { describe, it, expect, beforeAll } from 'vitest';
import caso from '../fixtures/relatorio9/caso-demo.json';
import cotacoes from '../fixtures/relatorio9/cotacoes-2026-12-28.json';
import { useCaso } from '../../src/store/caso';
import { setTabelaMoedas } from '../../src/domain';
import { fatos } from '../../src/percurso/relatorio9/fatos';
import { regras, ID } from '../../src/percurso/relatorio9/regras';
import { montar } from '../../src/percurso/relatorio9/montar';
import type { ModeloRelatorio, CapituloModelo, Fatos } from '../../src/percurso/relatorio9/tipos';

const L = 'pt-BR';
const fmt = (moeda: string) => ({ m: (v: number) => new Intl.NumberFormat(L, { style: 'currency', currency: moeda }).format(v), mc: (v: number) => new Intl.NumberFormat(L, { style: 'currency', currency: moeda, notation: 'compact', maximumFractionDigits: 1 }).format(v),
  n: (v: number) => new Intl.NumberFormat(L, { maximumFractionDigits: 2 }).format(v), nc: (v: number) => new Intl.NumberFormat(L, { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 }).format(v), pct: (v: number) => v + '%' });
function modelo(ajuste?: (c: any) => void): { m: ModeloRelatorio; f: Fatos } {
  const c = JSON.parse(JSON.stringify(caso)); if (ajuste) ajuste(c);
  useCaso.getState().importar(c);
  const f = fatos(useCaso.getState().estado() as any);
  const r = regras({ desafios: f.desafios, opcoes: f.opcoes.map(o => o.id), jaExiste: f.respostas.jaExiste || [], fases: f.fases.map(x => ({ id: x.id, meses: x.meses })) });
  return { m: montar(f, r, { F: fmt(f.moeda) }), f };
}
const texto = (x: unknown) => JSON.stringify(x);
const cap = (m: ModeloRelatorio, id: string) => m.capitulos.find(c => c.id === id) as CapituloModelo;
const ids = (c?: CapituloModelo) => (c?.secoes || []).map(s => s.id);
const sec = (c: CapituloModelo, id: string) => c.secoes.find(s => s.id === id)!;
const soDois = (c: any) => { c.ctx.problemas = ['G21', 'A11']; };

beforeAll(() => { setTabelaMoedas(cotacoes as any); });

describe('relatório dinâmico · contexto, implementação e anexos', () => {
  it('ordem e numeração: sumário, contexto 1, finanças 2, desafios, implementação e anexos', () => {
    const { m } = modelo();
    expect(m.capitulos.map(c => c.id)).toEqual(['resumo', 'contexto', 'financas', 'G21', 'G22', 'G23', 'A11', 'A12', 'A16', 'implementacao', 'anexos']);
    expect(cap(m, 'contexto').n).toBe(1); expect(cap(m, 'implementacao').n).toBe(9);
    expect(texto(m)).not.toMatch(/\{[\w.]+\}|NaN|undefined/);
    expect(m.fontes.map(x => x.n)).toEqual(m.fontes.map((_, i) => i + 1));
  });
  it('com dois desafios, eles são os capítulos 3 e 4 e a implementação é o 5', () => {
    const { m } = modelo(soDois);
    expect(m.capitulos.map(c => [c.id, c.n])).toEqual([['resumo', null], ['contexto', 1], ['financas', 2], ['G21', 3], ['A11', 4], ['implementacao', 5], ['anexos', null]]);
    // o contexto mostra os desafios que ficaram de fora
    expect(texto(sec(cap(m, 'contexto'), 'foraCtx'))).toContain('Soberania');
  });
  it('anexos: uma ficha por opção escolhida e o orçamento item a item fecha com o total', () => {
    const { m, f } = modelo(); const F = fmt(f.moeda), an = cap(m, 'anexos');
    expect(sec(an, 'fichas').blocos.filter(b => b.k === 'ficha')).toHaveLength(f.opcoes.length);
    const orc = sec(an, 'orcamento').blocos.filter(b => b.k === 'tabela') as any[];
    expect(orc[0].total[1]).toBe(F.m(f.porFrente.governanca));
    expect(orc[1].total.slice(1)).toEqual([...f.fases.map(x => F.m(x.valor)), F.m(f.porFrente.letramento)]);
    expect(orc[2].total[1]).toBe(F.m(f.total!));
    // cada fase: opções mais custos adicionais somam o valor da fase
    for (const x of f.fases) {
      const soma = f.opcoes.filter(o => o.frente === 'letramento').reduce((n, o) => n + (o.porFase[x.id] || 0), 0) + f.adicionais.filter(a => a.frente === 'letramento').reduce((n, a) => n + (a.porFase?.[x.id] || 0), 0);
      expect(Math.abs(soma - x.valor)).toBeLessThan(0.05);
    }
  });
  it('implementação: ajuste recomendado com piloto, tarefas com condição e decisões por fase', () => {
    const { m } = modelo(); const im = cap(m, 'implementacao');
    expect(ids(im)).toEqual(['abertura', 'antes', 'cronograma', 'ajuste', 'dias', 'papeis', 'ouvir', 'decisoes', 'painel', 'riscosPlano', 'depois']);
    const dias = texto(sec(im, 'dias'));
    expect(dias).toContain('Cotar sala'); expect(dias).toContain('Comparar o plano com as normas nacionais');
    expect((sec(im, 'decisoes').blocos[0] as any).linhas).toHaveLength(4);
    expect((sec(im, 'painel').blocos[0] as any).linhas).toHaveLength(7);
  });
  it('sem piloto e sem formação presencial: sem ajuste recomendado e sem tarefa de cotar sala', () => {
    const { m } = modelo(c => { c.ctx.prioridades = ['governar']; c.ctx.problemas = ['G21', 'G22', 'G23']; });
    const im = cap(m, 'implementacao');
    expect(ids(im)).not.toContain('ajuste');
    expect(texto(sec(im, 'dias'))).not.toContain('Cotar sala');
    expect(texto(im)).not.toContain('Passar para');
  });
  it('as respostas da tela "Sobre o seu plano" entram no relatório e saem das pendências', () => {
    const vazio = texto(sec(cap(modelo().m, 'anexos'), 'pendencias'));
    expect(vazio).toContain('Mês de início'); expect(vazio).toContain('Quem coordena');
    const { m, f } = modelo(c => { c.caso.rel9 = { versao: 1, problema: 'Professores usam IA sem preparo.', coordenacao: 'Secretaria de Educação Básica', inicio: '2027-03', disponivel: 1000000, fonteRecurso: 'Tesouro', jaExiste: [ID.politica], jaPago: { [ID.curso]: 10 } }; });
    const pend = texto(sec(cap(m, 'anexos'), 'pendencias'));
    for (const x of ['Mês de início', 'Quem coordena', 'Recurso já disponível', 'Problema principal', 'Pessoas, contratos']) expect(pend).not.toContain(x);
    // P1.5: o problema abre "Por que agir" no sumário, sem se repetir no contexto
    expect(texto(cap(m, 'resumo'))).toContain('Professores usam IA sem preparo.'); expect(texto(cap(m, 'contexto'))).not.toContain('Professores usam IA sem preparo.');
    expect(texto(sec(cap(m, 'contexto'), 'existe'))).toContain('Informado na tela');
    expect(texto(sec(cap(m, 'implementacao'), 'antes'))).toContain('Já existe');
    expect(f.novo).not.toBeNull();
  });
  it('outro país: o contexto usa os números do cálculo e não traz texto do Brasil', () => {
    const { m } = modelo(c => { c.caso.pais = 'KEN'; c.moeda = { cod: 'KES', taxa: '', taxaDe: '', doPais: 'KEN' }; c.ctx.letramento.orcamento.moeda = 'KES'; c.ctx.govOrcamento.moeda = 'KES'; });
    const t = texto([cap(m, 'contexto'), cap(m, 'implementacao'), cap(m, 'anexos')]);
    expect(t).not.toMatch(/Brasil|brasileir|R\$|Censo Escolar|Base Nacional|Ministério da Educação/);
    expect(texto(sec(cap(m, 'contexto'), 'existe'))).toContain('Sobre o seu plano');
  });
});
