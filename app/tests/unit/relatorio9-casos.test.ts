// Relatório dinâmico, etapa 8: os casos obrigatórios da especificação, com o relatório inteiro montado.
// Em todos: desafios + custos adicionais = total; investimento + operação + uso = total; sem NaN, undefined,
// marcador vazio nem seção vazia; toda citação aponta para uma fonte da lista. (O caso "sem piloto, com mentoria"
// é de regras e está em relatorio9-regras.test.ts; a altura das folhas, em relatorio9-montar.test.ts.)
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import caso from '../fixtures/relatorio9/caso-demo.json';
import cotacoes from '../fixtures/relatorio9/cotacoes-2026-12-28.json';
import { useCaso } from '../../src/store/caso';
import { setTabelaMoedas } from '../../src/domain';
import { CATEGORIAS } from '../../src/domain/catalogo_v016.js';
import { fatos } from '../../src/percurso/relatorio9/fatos';
import { regras, ID } from '../../src/percurso/relatorio9/regras';
import { montar } from '../../src/percurso/relatorio9/montar';
import type { ModeloRelatorio, Fatos, Regras } from '../../src/percurso/relatorio9/tipos';

const L = 'pt-BR';
const fmt = (moeda: string) => ({ m: (v: number) => new Intl.NumberFormat(L, { style: 'currency', currency: moeda }).format(v), mc: (v: number) => new Intl.NumberFormat(L, { style: 'currency', currency: moeda, notation: 'compact', maximumFractionDigits: 1 }).format(v),
  n: (v: number) => new Intl.NumberFormat(L, { maximumFractionDigits: 2 }).format(v), nc: (v: number) => new Intl.NumberFormat(L, { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 }).format(v), pct: (v: number) => v + '%' });
function relatorio(ajuste?: (c: any) => void): { m: ModeloRelatorio; f: Fatos; r: Regras } {
  const c = JSON.parse(JSON.stringify(caso)); if (ajuste) ajuste(c);
  useCaso.getState().importar(c);
  const f = fatos(useCaso.getState().estado() as any);
  const r = regras({ desafios: f.desafios, opcoes: f.opcoes.map(o => o.id), jaExiste: f.respostas.jaExiste || [], fases: f.fases.map(x => ({ id: x.id, meses: x.meses })) });
  return { m: montar(f, r, { F: fmt(f.moeda) }), f, r };
}
const cent = (v: number) => Math.round(v * 100);
const texto = (x: unknown) => JSON.stringify(x);
const desafiosNoRelatorio = (m: ModeloRelatorio) => m.capitulos.map(c => c.id).filter(id => /^[GA]\d\d$/.test(id));
/** as verificações que valem para todo caso */
function comum({ m, f }: { m: ModeloRelatorio; f: Fatos }) {
  if (f.total !== null) {
    expect(Object.values(f.porDesafio).reduce((n, v) => n + cent(v || 0), 0) + f.adicionais.reduce((n, a) => n + cent(a.total), 0)).toBe(cent(f.total));
    expect(cent(f.capex) + cent(f.opex) + cent(f.uso)).toBe(cent(f.total));
  }
  expect(texto(m)).not.toMatch(/\{[\w.]+\}|NaN|undefined/);
  for (const c of m.capitulos) for (const s of c.secoes) expect(s.blocos.length, c.id + ' · ' + s.id).toBeGreaterThan(0);
  const refs = texto(m.capitulos).match(/"refs":\[[\d,]*\]/g) || [];
  const todas = refs.flatMap(x => (x.match(/\d+/g) || []).map(Number));
  expect(todas.every(n => n >= 1 && n <= m.fontes.length)).toBe(true);
}
const soCurso = (c: any) => { c.ctx.prioridades = ['sobre']; c.ctx.problemas = ['A11']; c.ctx.letramento.orcamento.categorias = ['l12']; c.ctx.letramento.orcamento.itens = { l12: { opcoes: ['Formação presencial, online ou híbrida'] } }; };

beforeAll(() => { setTabelaMoedas(cotacoes as any); });
afterEach(() => { setTabelaMoedas(cotacoes as any); });

describe('relatório dinâmico · casos obrigatórios da especificação', () => {
  it('demonstração: R$ 2.595.070.637,12 (12 séries no Brasil); 28 meses, recomendado 35, preparação 5, sem alerta', () => {
    const x = relatorio(); comum(x);
    expect(x.f.total).toBe(2595070637.12); // rodada 2: nuvem e curadoria pagas pelo cronograma (antes, 2.596.159.266,94); // pacote: 2.596.067.515,32 com 9 séries; desde 28/12, séries do país (Brasil 12)
    expect([x.r.calculado, x.r.recomendado, x.r.preparo, x.r.alertas.length]).toEqual([28, 35, 5, 0]);
    expect(desafiosNoRelatorio(x.m)).toEqual(['G21', 'G22', 'G23', 'A11', 'A12', 'A16']);
  });
  it('só o curso de professores: alertas D1, D2 e D6 no relatório; destaca mentoria e atualização; 30 meses', () => {
    const x = relatorio(soCurso); comum(x);
    expect(x.r.alertas).toEqual(['D1', 'D2', 'D6']); expect(x.r.recomendado).toBe(30);
    const imp = texto(x.m.capitulos.find(c => c.id === 'implementacao'));
    expect(imp).toContain('Falta algo de que o plano depende');
    expect(x.r.faltas.A11).toEqual([ID.mentoria, ID.reciclagem]);
  });
  it('só o curso, em país que já tem política, guia e formadores (informado em "Sobre o seu plano"): nenhum alerta', () => {
    const x = relatorio(c => { soCurso(c); c.caso.rel9 = { versao: 1, jaExiste: [ID.politica, ID.guia, ID.formadores] }; }); comum(x);
    expect(x.r.alertas).toEqual([]);
    expect(texto(x.m.capitulos.find(c => c.id === 'implementacao'))).not.toContain('Falta algo de que o plano depende');
  });
  it('só nuvem: um capítulo de desafio (G22), alertas D2 e D3, sem comparação de prazo e sem professores no capítulo', () => {
    const x = relatorio(c => { c.ctx.prioridades = ['governar']; c.ctx.problemas = ['G22']; c.ctx.govOrcamento.categorias = ['g22']; c.ctx.govOrcamento.itens = { g22: { opcoes: ['Hospedagem segura e armazenamento de dados'] } }; });
    comum(x);
    expect(desafiosNoRelatorio(x.m)).toEqual(['G22']);
    expect(x.r.alertas).toEqual(['D2', 'D3']); expect(x.r.mostraSequencia).toBe(false);
    expect(x.r.faltas.G22).toEqual([ID.backup, ID.inventario]);
    const g22 = x.m.capitulos.find(c => c.id === 'G22')!;
    expect(texto(g22)).not.toMatch(/professor/i);
    expect(x.m.capitulos.find(c => c.id === 'implementacao')!.secoes.map(s => s.id)).not.toContain('ajuste');
  });
  it('todas as opções: nenhuma seção "o que ficou de fora" nos capítulos de desafio', () => {
    const x = relatorio(c => {
      c.ctx.problemas = ['G21', 'G22', 'G23', 'A11', 'A12', 'A16'];
      const tudo = (fr: string) => Object.fromEntries((CATEGORIAS as any)[fr].map((k: any) => [k.id, { opcoes: [...k.opcoes] }]));
      c.ctx.govOrcamento.categorias = (CATEGORIAS as any).governanca.map((k: any) => k.id); c.ctx.govOrcamento.itens = tudo('governanca');
      c.ctx.letramento.orcamento.categorias = (CATEGORIAS as any).letramento.map((k: any) => k.id); c.ctx.letramento.orcamento.itens = tudo('letramento');
    });
    comum(x);
    expect(x.f.naoEscolhidas).toEqual([]);
    for (const c of x.m.capitulos.filter(c => /^[GA]\d\d$/.test(c.id))) expect(c.secoes.map(s => s.id), c.id).not.toContain('deFora');
  });
  it('outro país, em dólar: nenhuma menção ao Brasil, a normas brasileiras ou a R$', () => {
    const x = relatorio(c => { c.caso.pais = 'KEN'; c.moeda = { cod: 'USD', taxa: '', taxaDe: '', doPais: 'KEN' }; c.ctx.letramento.orcamento.moeda = 'USD'; c.ctx.govOrcamento.moeda = 'USD'; });
    comum(x);
    expect(x.f.moeda).toBe('USD');
    expect(texto(x.m.capitulos)).not.toMatch(/Brasil|brasileir|R\$|Base Nacional|Censo Escolar|Ministério da Educação|1º ao 5º/);
  });
  it('desafio sem opção: capítulo curto, com aviso', () => {
    const x = relatorio(c => { soCurso(c); c.ctx.letramento.orcamento.itens = { l12: { opcoes: [] } }; });
    comum(x);
    const a11 = x.m.capitulos.find(c => c.id === 'A11')!;
    expect(a11.secoes.map(s => s.id)).toEqual(['abertura', 'oQueE', 'porQueImporta', 'situacao', 'propoe']);
    expect(texto(a11)).toContain('Nenhuma opção escolhida');
  });
  it('valores faltando: "pelo menos" no título e pendência listada nos anexos', () => {
    setTabelaMoedas({ fonte: '', data: '', taxas: { USD: 1, BRL: 5.6486 } } as any);
    const x = relatorio(); comum(x);
    expect(x.f.faltam).toBeGreaterThan(0);
    expect(x.m.capitulos[0].titulo).toContain('custa pelo menos');
    expect(texto(x.m.capitulos.find(c => c.id === 'anexos'))).toContain(x.f.faltam + ' valores sem preço no cálculo');
  });
  it('só governança: sem educação sobre IA no 5W2H, sem fases nas opções e começar pelo que destrava o resto', () => {
    const x = relatorio(c => { c.ctx.prioridades = ['governar']; c.ctx.problemas = ['G21', 'G22', 'G23']; });
    comum(x);
    expect(desafiosNoRelatorio(x.m)).toEqual(['G21', 'G22', 'G23']);
    const res = texto(x.m.capitulos[0]);
    expect(res).toContain('Um plano com 3 desafios de governança da IA.');
    expect(res).not.toContain('0 de educação');
    expect(res).not.toContain('Assume a ampliação');
    expect(res).toContain('Começar pelo que destrava o resto');
    expect(res).not.toContain('Começar pelo maior desafio');
  });
});
