// Relatório dinâmico: ajustes pedidos depois do teste só com governança (lista "Ajustes do relatório dinâmico:
// governança"). Caso de referência: Brasil, só governança, as 9 opções, R$ 4.624.136,44 em 24 meses.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import caso from '../fixtures/relatorio9/caso-demo.json';
import cotacoes from '../fixtures/relatorio9/cotacoes-2026-12-28.json';
import { useCaso } from '../../src/store/caso';
import { setTabelaMoedas } from '../../src/domain';
import { fatos } from '../../src/percurso/relatorio9/fatos';
import { regras, ID } from '../../src/percurso/relatorio9/regras';
import { montar, lerMoeda } from '../../src/percurso/relatorio9/montar';
import { fmtRelatorio9 } from '../../src/screens/Relatorio9';
import type { ModeloRelatorio, Fatos, Regras } from '../../src/percurso/relatorio9/tipos';

const gov = (c: any) => { c.ctx.prioridades = ['governar']; c.ctx.problemas = ['G21', 'G22', 'G23']; };
export function rel(ajuste?: (c: any) => void, base = gov): { m: ModeloRelatorio; f: Fatos; r: Regras } {
  const c = JSON.parse(JSON.stringify(caso)); base(c); if (ajuste) ajuste(c);
  useCaso.getState().importar(c);
  const f = fatos(useCaso.getState().estado() as any);
  const r = regras({ desafios: f.desafios, opcoes: f.opcoes.map(o => o.id), jaExiste: f.respostas.jaExiste || [], fases: f.fases.map(x => ({ id: x.id, meses: x.meses })) });
  return { m: montar(f, r, { F: fmtRelatorio9(f.moeda) }), f, r };
}
const nada = () => undefined;
const sec = (m: ModeloRelatorio, c: string, s: string) => m.capitulos.find(x => x.id === c)?.secoes.find(x => x.id === s);
const texto = (x: unknown) => JSON.stringify(x);
const soNuvem = (c: any) => { c.ctx.problemas = ['G22']; c.ctx.govOrcamento.categorias = ['g22']; c.ctx.govOrcamento.itens = { g22: { opcoes: ['Hospedagem segura e armazenamento de dados'] } }; };
const soPolitica = (c: any) => { c.ctx.problemas = ['G21']; c.ctx.govOrcamento.categorias = ['g13']; c.ctx.govOrcamento.itens = { g13: { opcoes: ['Políticas de uso de IA por professores e estudantes'] } }; };

beforeAll(() => { setTabelaMoedas(cotacoes as any); });
afterEach(() => { setTabelaMoedas(cotacoes as any); });

describe('ajustes do relatório dinâmico · prioridade 1', () => {
  it('caso de referência: R$ 4.624.136,44 em 24 meses', () => { const { f } = rel(); expect(f.total).toBe(4624136.44); expect(f.mesesGov).toBe(24); });
  it('P1.1: em todo exemplo de "como o custo é calculado", as linhas somam o total', () => {
    for (const [base, aj] of [[gov, undefined], [gov, soNuvem], [gov, soPolitica], [nada, undefined]] as const) {
      const { m } = rel(aj as any, base as any);
      const tabs = sec(m, 'financas', 'conta')!.blocos.filter(b => b.k === 'tabela') as any[];
      expect(tabs.length).toBeGreaterThan(0);
      for (const tb of tabs) {
        const soma = tb.linhas.reduce((n: number, l: string[]) => n + (lerMoeda(l[l.length - 1]) || 0), 0);
        expect(Math.round(soma * 100)).toBe(Math.round((lerMoeda(tb.total[tb.total.length - 1]) || 0) * 100));
      }
    }
    // inventário: equipe, curadoria contínua e catálogo
    const inv = texto(sec(rel().m, 'financas', 'conta'));
    expect(inv).toContain('Curadoria contínua'); expect(inv).toContain('Catálogo de dados');
  });
  it('P1.6: custo por estudante nunca aparece como zero e é igual no sumário e nas finanças', () => {
    for (const aj of [undefined, soNuvem, soPolitica]) {
      const { m } = rel(aj as any);
      const t = texto([sec(m, 'resumo', 'quanto'), sec(m, 'financas', 'medida')]);
      expect(t).not.toMatch(/R\$\s?0(,00)?["\s]/);
      const res = /equivale a (R\$\s?[\d.,]+) por (estudante|escola)/.exec(texto(sec(m, 'resumo', 'quanto')))!;
      expect(res).not.toBeNull();
      expect(texto(sec(m, 'financas', 'medida'))).toContain(res[1]);
    }
  });
});
