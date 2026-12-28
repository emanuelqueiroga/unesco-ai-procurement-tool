// Relatório dinâmico, etapa 6: os capítulos de G21, G22, G23, A12 e A16 montados pelo mesmo motor do A11,
// as fichas de todas as opções do catálogo, as condições dos blocos próprios e o texto do país só no próprio país.
import { describe, it, expect, beforeAll } from 'vitest';
import caso from '../fixtures/relatorio9/caso-demo.json';
import cotacoes from '../fixtures/relatorio9/cotacoes-2026-12-28.json';
import { useCaso } from '../../src/store/caso';
import { setTabelaMoedas } from '../../src/domain';
import { fatos } from '../../src/percurso/relatorio9/fatos';
import { regras } from '../../src/percurso/relatorio9/regras';
import { montar } from '../../src/percurso/relatorio9/montar';
import { OPCOES } from '../../src/percurso/relatorio9/conteudo/opcoes';
import { DESAFIOS } from '../../src/percurso/relatorio9/conteudo/desafios';
import { CATEGORIAS } from '../../src/domain/catalogo_v016.js';
import { chaveOpcao } from '../../src/percurso/custosV017';
import type { ModeloRelatorio, CapituloModelo } from '../../src/percurso/relatorio9/tipos';

const L = 'pt-BR';
const fmt = (moeda: string) => ({ m: (v: number) => new Intl.NumberFormat(L, { style: 'currency', currency: moeda }).format(v), mc: (v: number) => new Intl.NumberFormat(L, { style: 'currency', currency: moeda, notation: 'compact', maximumFractionDigits: 1 }).format(v),
  n: (v: number) => new Intl.NumberFormat(L, { maximumFractionDigits: 2 }).format(v), nc: (v: number) => new Intl.NumberFormat(L, { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 }).format(v), pct: (v: number) => v + '%' });
const NOVOS = ['G21', 'G22', 'G23', 'A12', 'A16'];
function modelo(ajuste?: (c: any) => void, so = NOVOS): ModeloRelatorio {
  const c = JSON.parse(JSON.stringify(caso)); if (ajuste) ajuste(c);
  useCaso.getState().importar(c);
  const f = fatos(useCaso.getState().estado() as any);
  const r = regras({ desafios: f.desafios, opcoes: f.opcoes.map(o => o.id), jaExiste: f.respostas.jaExiste || [], fases: f.fases.map(x => ({ id: x.id, meses: x.meses })) });
  return montar(f, r, { F: fmt(f.moeda), so });
}
const texto = (x: unknown) => JSON.stringify(x);
const cap = (m: ModeloRelatorio, id: string) => m.capitulos.find(c => c.id === id) as CapituloModelo;
const ids = (c?: CapituloModelo) => (c?.secoes || []).map(s => s.id);

beforeAll(() => { setTabelaMoedas(cotacoes as any); });

describe('relatório dinâmico · capítulos dos outros cinco desafios', () => {
  it('a demonstração monta os cinco capítulos, numerados, sem marcador vazio, NaN ou undefined', () => {
    const m = modelo();
    expect(m.capitulos.map(c => c.id)).toEqual(NOVOS);
    const t = texto(m);
    expect(t).not.toMatch(/\{[\w.]+\}|NaN|undefined/);
    for (const c of m.capitulos) {
      expect(ids(c)).toEqual(expect.arrayContaining(['abertura', 'oQueE', 'situacao', 'propoe', 'comoFazer', 'quantoCusta', 'riscos', 'comoMedir', 'deFora']));
      c.secoes.filter(s => s.id !== 'abertura').forEach((s, i) => expect(s.n).toBe(c.n + '.' + (i + 1)));
    }
  });
  it('cada capítulo mostra o próprio total, vindo do motor', () => {
    const m = modelo();
    useCaso.getState().importar(JSON.parse(JSON.stringify(caso)));
    const f = fatos(useCaso.getState().estado() as any), F = fmt(f.moeda);
    for (const d of NOVOS) expect(texto(cap(m, d).secoes.find(s => s.id === 'quantoCusta'))).toContain(F.m(f.porDesafio[d as 'G21']!));
  });
  it('toda opção do catálogo tem ficha com o que muda e o que se perde sem ela', () => {
    const faltam: string[] = [];
    for (const fr of ['governanca', 'letramento']) for (const c of (CATEGORIAS as any)[fr]) {
      const ops: string[] = c.opcoes.length ? c.opcoes : [c.nome];
      for (const o of ops) { const id = c.id + '.' + chaveOpcao(o), x = OPCOES[id]; if (!x || !x.mudaNaPratica || !x.semEla) faltam.push(id); }
    }
    expect(faltam).toEqual([]);
    expect(Object.keys(DESAFIOS).sort()).toEqual(['A11', 'A12', 'A16', 'G21', 'G22', 'G23']);
  });
  it('blocos próprios: cláusulas com guia ou compra, pergunta com nuvem, papéis com G23, etapas e disciplina', () => {
    const m = modelo();
    expect(ids(cap(m, 'G21'))).toContain('clausulas');
    expect(ids(cap(m, 'G22'))).toContain('perguntaFornecedor');
    expect(ids(cap(m, 'G23'))).toContain('quemFaz');
    expect(ids(cap(m, 'A12'))).toContain('ensinarEtapa');
    expect(ids(cap(m, 'A16'))).toContain('disciplina');
    // cada bloco entra logo depois do que o plano propõe
    for (const d of NOVOS) { const s = ids(cap(m, d)); expect(s.indexOf('propoe') + 1).toBe(s.findIndex(x => ['clausulas', 'perguntaFornecedor', 'quemFaz', 'ensinarEtapa', 'disciplina'].includes(x))); }
  });
  it('sem guia de contratação, sem compra e sem nuvem: não há cláusulas nem pergunta ao fornecedor', () => {
    const m = modelo(c => {
      c.ctx.govOrcamento.itens.g13.opcoes = ['Políticas de uso de IA por professores e estudantes'];
      c.ctx.govOrcamento.itens.g22.opcoes = [];
      c.ctx.letramento.orcamento.itens.l22 = { opcoes: [] };
    });
    expect(ids(cap(m, 'G21'))).not.toContain('clausulas');
    expect(ids(cap(m, 'G22'))).not.toContain('perguntaFornecedor');
    // o guia de contratação ausente passa a ser destaque no que ficou de fora
    expect(texto(cap(m, 'G21').secoes.find(s => s.id === 'deFora'))).toContain('Diretrizes de contratação de IA');
  });
  it('outro país: nenhum texto do Brasil nos cinco capítulos, e a situação vira lista do que levantar', () => {
    const m = modelo(c => { c.caso.pais = 'KEN'; c.moeda = { cod: 'KES', taxa: '', taxaDe: '', doPais: 'KEN' }; c.ctx.letramento.orcamento.moeda = 'KES'; c.ctx.govOrcamento.moeda = 'KES'; });
    const t = texto(m.capitulos);
    expect(t).not.toMatch(/Brasil|brasileir|R\$|Base Nacional|Censo Escolar|1º ao 5º/);
    for (const d of NOVOS) expect(texto(cap(m, d).secoes.find(s => s.id === 'situacao'))).toContain('Informações do país a levantar');
  });
  it('fontes numeradas pela ordem em que aparecem, sem buracos', () => {
    const m = modelo(undefined, ['G21', 'G22', 'G23', 'A11', 'A12', 'A16']);
    expect(m.fontes.map(x => x.n)).toEqual(m.fontes.map((_, i) => i + 1));
  });
});
