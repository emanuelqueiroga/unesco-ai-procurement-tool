// Relatório dinâmico, etapa 2: fatos do caso de demonstração (Brasil, 21 itens marcados), com o câmbio de 28/12/2026.
import { describe, it, expect, beforeAll } from 'vitest';
import caso from '../fixtures/relatorio9/caso-demo.json';
import cotacoes from '../fixtures/relatorio9/cotacoes-2026-12-28.json';
import { useCaso } from '../../src/store/caso';
import { setTabelaMoedas } from '../../src/domain';
import { fatos } from '../../src/percurso/relatorio9/fatos';
import { ID } from '../../src/percurso/relatorio9/regras';
import type { Fatos } from '../../src/percurso/relatorio9/tipos';

let f: Fatos;
beforeAll(() => {
  setTabelaMoedas(cotacoes as any);
  useCaso.getState().importar(JSON.parse(JSON.stringify(caso)));
  f = fatos(useCaso.getState().estado() as any);
});
const c = (v: number) => Math.round(v * 100);

describe('relatório dinâmico · fatos (demonstração)', () => {
  it('o total confere com a plataforma: R$ 2.595.070.637,12 desde a rodada 2, com a nuvem e a curadoria pagas pelo cronograma (R$ 2.596.159.266,94 antes; pacote: 2.596.067.515,32 com 9 séries)', () => { expect(f.total).toBe(2595070637.12); expect(f.faltam).toBe(0); expect(f.moeda).toBe('BRL'); expect(f.cambio.valor).toBe(5.6486); });
  it('desafios na ordem fixa e opções com id categoria.chave', () => {
    expect(f.desafios).toEqual(['G21', 'G22', 'G23', 'A11', 'A12', 'A16']);
    expect(f.opcoes.map(o => o.id)).toContain(ID.curso);
    expect(f.opcoes.filter(o => o.semCusto === 'parametro').map(o => o.categoria)).toEqual(['l11', 'l11']);
  });
  it('desafios mais custos adicionais somam o total, ao centavo', () => {
    const d = Object.values(f.porDesafio).reduce((n, v) => n + c(v as number), 0), a = f.adicionais.reduce((n, x) => n + c(x.total), 0);
    expect(d + a).toBe(c(f.total as number));
  });
  it('investimento, operação e uso de nuvem somam o total', () => { expect(c(f.capex) + c(f.opex) + c(f.uso)).toBe(c(f.total as number)); });
  it('o gasto por ano fecha com o total', () => { expect(f.porAno.reduce((n, x) => n + c(x.valor), 0)).toBe(c(f.total as number)); });
  it('fases do letramento: 4, 12 e 12 meses, com professores alcançados', () => {
    expect(f.fases.map(x => [x.id, x.de, x.ate])).toEqual([['piloto', 1, 4], ['implantacao', 5, 16], ['expansao', 17, 28]]);
    expect(f.fases.reduce((n, x) => n + (x.pessoas || 0), 0)).toBe(1719225);
    expect(f.mesesGov).toBe(24); expect(f.mesesLit).toBe(28);
  });
  it('a conta do curso de professores vem do motor e fecha com a linha', () => {
    const o = f.opcoes.find(x => x.id === ID.curso)!, fo = o.formacao!;
    expect([fo.pessoas, fo.horas, fo.presencial, fo.horasPresenciais, fo.dias, fo.turmas]).toEqual([1719225, 30, 50, 15, 3, 68769]);
    expect(fo.partes.reduce((n, p) => n + c(p.valor), 0)).toBe(c(o.total as number));
    expect(fo.partes.find(p => p.rotulo.startsWith('Sala'))!.valor).toBe(1100020671.72);
  });
  it('escala com origem e grau', () => {
    expect(f.escala.professores).toMatchObject({ v: 1719225, origem: 'pais', grau: 'A' });
    expect(f.escala.escolas).toMatchObject({ v: 91510, origem: 'referencia', grau: 'C' });
  });
  it('alternativas de formato recalculadas pelo motor: um dia de sala mal usado (1 hora) e formação toda online', () => {
    expect(f.formato?.diaMalUsado?.resto).toBe(1); expect(f.formato?.diaMalUsado?.horasPara).toBe(14);
    expect(f.formato!.diaMalUsado!.economia).toBeGreaterThan(0); expect(f.formato!.online!.economia).toBeGreaterThan(f.formato!.diaMalUsado!.economia);
  });
  it('sensibilidade ordenada, só acima de 0,05% do total', () => {
    expect(f.sensibilidade.length).toBeGreaterThan(3);
    for (const x of f.sensibilidade) expect(Math.abs(x.delta)).toBeGreaterThan((f.total as number) * 0.0005);
    expect(f.sensibilidade.map(x => x.delta)).toEqual([...f.sensibilidade.map(x => x.delta)].sort((a, b) => a - b));
  });
  it('sem respostas da tela "Sobre o seu plano": rel9 vazio, versão 1', () => { expect(f.respostas).toEqual({ versao: 1 }); });
});

describe('séries do país nos materiais para estudantes', () => {
  it('Brasil: 5 anos de primário + 7 de secundário = 12 séries; Quênia: 6 + 6; Reino Unido: 6 + 7; país sem dado usa a mediana', async () => {
    const { seriesPais } = await import('../../src/percurso/letramentoV23');
    expect(seriesPais({ caso: { pais: 'BRA' } } as any).v).toBe(12);
    expect(seriesPais({ caso: { pais: 'KEN' } } as any).v).toBe(12);
    expect(seriesPais({ caso: { pais: 'GBR' } } as any).v).toBe(13);
    expect(seriesPais({ caso: { pais: 'XXX' } } as any).v).toBe(12);
    const mat = f.opcoes.find(o => o.id === 'l21.materiais-adequados-a-idade')!;
    expect(mat.total).toBe(217740); // 12 séries × 10 h × 38 h × R$ 47,75
    expect(mat.conta.map(c => c.texto).join(' ')).toContain('12 séries');
  });
});

describe('número de escolas alcançadas', () => {
  it('sem número digitado, estudantes ÷ 400; digitado na tela das fases, vale o número e muda o apoio às escolas', async () => {
    const { escolasLit, CAMPO_ESCOLAS_LIT } = await import('../../src/percurso/letramentoV23');
    const { alterarLit } = await import('../../src/percurso/letramento');
    expect(f.escala.escolas.v).toBe(91510); expect(f.escala.escolas.origem).toBe('referencia');
    const apoio = (x: any) => x.opcoes.find((o: any) => o.id === 'l33.apoio-a-implementacao-nas-escolas').total;
    const antes = apoio(f);
    const c = JSON.parse(JSON.stringify(caso)); c.ctx.letramento = alterarLit(c.ctx.letramento, CAMPO_ESCOLAS_LIT, { valor: 178800, situacao: 'informado', origem: 'informado' });
    useCaso.getState().importar(c);
    const est = useCaso.getState().estado() as any;
    expect(escolasLit(est).v).toBe(178800);
    const g = fatos(est);
    expect(g.escala.escolas).toMatchObject({ v: 178800, origem: 'informado' });
    expect(apoio(g) / antes).toBeCloseTo(178800 / 91510, 2);
    useCaso.getState().importar(JSON.parse(JSON.stringify(caso)));
  });
});
