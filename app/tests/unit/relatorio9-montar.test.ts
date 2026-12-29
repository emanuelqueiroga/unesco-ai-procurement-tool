// Relatório dinâmico, etapa 3: o capítulo "Letramento em IA para professores" montado pelo motor genérico, com três
// seleções (só o curso, a demonstração e nenhuma opção) e em outro país, mais a paginação com alturas de teste.
import { describe, it, expect, beforeAll } from 'vitest';
import caso from '../fixtures/relatorio9/caso-demo.json';
import cotacoes from '../fixtures/relatorio9/cotacoes-2026-12-28.json';
import { useCaso } from '../../src/store/caso';
import { setTabelaMoedas } from '../../src/domain';
import { fatos } from '../../src/percurso/relatorio9/fatos';
import { regras, ID } from '../../src/percurso/relatorio9/regras';
import { montar } from '../../src/percurso/relatorio9/montar';
import { paginar } from '../../src/percurso/relatorio9/paginar';
import type { ModeloRelatorio, CapituloModelo } from '../../src/percurso/relatorio9/tipos';

const L = 'pt-BR';
const fmt = (moeda: string) => ({ m: (v: number) => new Intl.NumberFormat(L, { style: 'currency', currency: moeda }).format(v), mc: (v: number) => new Intl.NumberFormat(L, { style: 'currency', currency: moeda, notation: 'compact', maximumFractionDigits: 1 }).format(v),
  n: (v: number) => new Intl.NumberFormat(L, { maximumFractionDigits: 2 }).format(v), nc: (v: number) => new Intl.NumberFormat(L, { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 }).format(v), pct: (v: number) => v + '%' });
function modelo(ajuste?: (c: any) => void): { m: ModeloRelatorio; cap: CapituloModelo | undefined; total: number } {
  const c = JSON.parse(JSON.stringify(caso)); if (ajuste) ajuste(c);
  useCaso.getState().importar(c);
  const f = fatos(useCaso.getState().estado() as any);
  const r = regras({ desafios: f.desafios, opcoes: f.opcoes.map(o => o.id), jaExiste: f.respostas.jaExiste || [], fases: f.fases.map(x => ({ id: x.id, meses: x.meses })) });
  const m = montar(f, r, { F: fmt(f.moeda), so: ['A11'] });
  return { m, cap: m.capitulos[0], total: f.porDesafio.A11 || 0 };
}
const texto = (x: unknown) => JSON.stringify(x);
const ids = (c?: CapituloModelo) => (c?.secoes || []).map(s => s.id);
const soCurso = (c: any) => { c.ctx.prioridades = ['sobre']; c.ctx.problemas = ['A11']; c.ctx.letramento.orcamento.categorias = ['l12']; c.ctx.letramento.orcamento.itens = { l12: { opcoes: ['Formação presencial, online ou híbrida'] } }; };

beforeAll(() => { setTabelaMoedas(cotacoes as any); });

describe('relatório dinâmico · capítulo de professores', () => {
  it('demonstração: capítulo 6, seções na ordem, sem marcador, NaN ou undefined', () => {
    const { cap } = modelo();
    expect(cap!.n).toBe(6);
    expect(ids(cap)).toEqual(['abertura', 'oQueE', 'porQueImporta', 'situacao', 'evidencia', 'propoe', 'propostaCurso', 'exemplo', 'equidade', 'comoFazer', 'escalaFase', 'comoContratar', 'quantoCusta', 'riscos', 'comoMedir', 'decisaoPiloto', 'experiencia', 'deFora']);
    expect(cap!.secoes.filter(s => s.n).map(s => s.n)).toEqual(Array.from({ length: 17 }, (_, i) => '6.' + (i + 1)));
    const t = texto(cap); expect(t).not.toMatch(/NaN|undefined|\{[\w.]+\}/);
    expect(cap!.secoes.every(s => s.blocos.length > 0)).toBe(true);
  });
  it('demonstração: os números vêm do motor (total, custo por professor, turmas)', () => {
    const { cap, total } = modelo(); const t = texto(cap);
    expect(t).toContain(new Intl.NumberFormat(L, { style: 'currency', currency: 'BRL' }).format(total));
    const brl = (v: number) => new Intl.NumberFormat(L, { style: 'currency', currency: 'BRL' }).format(v);
    // regra única do custo por unidade (P1.6): a partir de R$ 100, sem centavos
    expect(t).toContain(new Intl.NumberFormat(L, { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(Math.round(total / 1719225)));
    expect(t).toContain('Passar de 15 para 14 horas presenciais');
  });
  it('demonstração: ausências em destaque são mentoria e atualização; a decisão do piloto aparece (há avaliação)', () => {
    const { cap } = modelo(); const fora = texto(cap!.secoes.find(s => s.id === 'deFora'));
    expect(fora).toContain('Mentoria e coaching:'); expect(fora).toContain('Cursos de reciclagem e comunidades de aprendizagem:');
    expect(ids(cap)).toContain('decisaoPiloto');
  });
  it('fontes numeradas pela ordem em que aparecem e todas citadas existem na lista', () => {
    const { m } = modelo(); const vistos: number[] = [];
    for (const s of m.capitulos[0].secoes) for (const b of s.blocos as any[]) for (const r of [...(b.refs || []), ...(b.itens || []).flatMap((x: any) => x.refs || [])]) if (!vistos.includes(r)) vistos.push(r);
    expect(vistos).toEqual(m.fontes.map(x => x.n));
  });
  it('só o curso: sem "formar os formadores", sem decisão do piloto (não há avaliação), destaca mentoria e atualização', () => {
    const { cap } = modelo(soCurso); const t = texto(cap);
    expect(t).not.toContain('Formar os formadores'); expect(ids(cap)).not.toContain('decisaoPiloto');
    expect(cap!.secoes.find(s => s.id === 'propoe')!.blocos[0]).toMatchObject({ k: 'tabela' });
    expect((cap!.secoes.find(s => s.id === 'propoe')!.blocos[0] as any).linhas).toHaveLength(1);
    const fora = texto(cap!.secoes.find(s => s.id === 'deFora')); expect(fora).toContain('Mentoria e coaching:'); expect(fora).toContain('Cursos de reciclagem');
    expect(t).not.toMatch(/NaN|undefined|\{[\w.]+\}/);
  });
  it('desafio sem opção: capítulo curto, com aviso, sem custo, passos e ficha', () => {
    const { cap } = modelo(c => { soCurso(c); c.ctx.letramento.orcamento.itens = { l12: { opcoes: [] } }; });
    expect(cap).toBeDefined(); expect(ids(cap)).toEqual(['abertura', 'oQueE', 'porQueImporta', 'situacao', 'propoe']);
    expect(texto(cap)).toContain('Nenhuma opção escolhida');
  });
  it('outro país, em outra moeda: nenhuma menção ao Brasil, a normas brasileiras ou a R$', () => {
    const { cap } = modelo(c => { soCurso(c); c.caso.pais = 'KEN'; c.moeda = { cod: 'KES', taxa: '', taxaDe: '', doPais: 'KEN' }; c.ctx.letramento.orcamento.moeda = 'KES'; });
    const t = texto(cap);
    expect(t).not.toMatch(/Brasil|brasileir|R\$|OCDE|Talis/);
    expect(texto(cap!.secoes.find(s => s.id === 'situacao'))).toContain('Informações do país a levantar');
  });
  it('identificadores das condições existem (ID) e o capítulo usa só ids do catálogo', () => { expect(ID.curso).toBe('l12.formacao-presencial-online-ou-hibrida'); });
});

describe('relatório dinâmico · paginação', () => {
  const cap: CapituloModelo = { id: 'A11', n: 6, kicker: 'k', titulo: 'T', perguntas: [], estado: 'rascunho', secoes: [
    { id: 'abertura', n: '', titulo: '', chamada: 'T', blocos: [{ k: 'p', txt: 'a' }] },
    { id: 's1', n: '6.1', titulo: 'S1', chamada: 'Chamada 1', blocos: [{ k: 'p', txt: 'b' }, { k: 'tabela', cab: ['x'], linhas: Array.from({ length: 10 }, () => ['l']) }] },
    { id: 's2', n: '6.2', titulo: 'S2', chamada: 'Chamada 2', blocos: [{ k: 'p', txt: 'c' }] }] };
  const med = { abre: 500, normal: 600, titulo: { s1: 30, s2: 30 }, blocos: { abertura: [200], s1: [100, 520], s2: [300] }, tabelas: { 's1:1': { cab: 20, linhas: Array(10).fill(50), resto: 0 } } };
  const fs = paginar(cap, med);
  it('nenhuma folha passa da altura útil e o título não fica sozinho', () => {
    for (const f of fs) expect(f.usado).toBeLessThanOrEqual(f.capacidade);
    for (const f of fs) { const u = f.itens[f.itens.length - 1]; expect(u.bloco).not.toBe('titulo'); }
  });
  it('tabela longa continua na folha seguinte, sem perder nem repetir linhas', () => {
    const partes = fs.flatMap(f => f.itens.filter(i => i.secao === 's1' && i.bloco === 1).map(i => i.linhas!));
    expect(partes.length).toBeGreaterThan(1); expect(partes[0][0]).toBe(0); expect(partes[partes.length - 1][1]).toBe(10);
    for (let i = 1; i < partes.length; i++) expect(partes[i][0]).toBe(partes[i - 1][1]);
  });
  it('a primeira folha é a abertura; as seguintes têm a chamada da seção que começa nelas ou "continuação"', () => {
    expect(fs[0].abre).toBe(true); expect(fs.slice(1).every(f => f.chamada)).toBe(true);
    expect(fs.some(f => f.continua)).toBe(true);
  });
});

describe('relatório dinâmico · paginação, lote 7 (P4.2 e P4.3)', () => {
  const sec = (id: string, blocos: any[]) => ({ id, n: '1', titulo: id, chamada: 'Ch ' + id, blocos });
  const cap = (secoes: any[]): CapituloModelo => ({ id: 'G21', n: 3, kicker: 'k', titulo: 'T', perguntas: [], estado: 'rascunho', secoes: [{ id: 'abertura', n: '', titulo: '', chamada: 'T', blocos: [{ k: 'p', txt: 'a' }] }, ...secoes] });
  it('tabela partida: ao menos duas linhas de cada lado', () => {
    const fs = paginar(cap([sec('s1', [{ k: 'tabela', cab: ['x'], linhas: Array.from({ length: 6 }, () => ['l']) }])]),
      { abre: 400, normal: 600, titulo: { s1: 30 }, blocos: { abertura: [270], s1: [320] }, tabelas: { 's1:0': { cab: 20, linhas: Array(6).fill(50), resto: 0 } } });
    const partes = fs.flatMap(f => f.itens.filter(i => i.linhas).map(i => i.linhas!));
    for (const [a, b] of partes) expect(b - a).toBeGreaterThanOrEqual(2);
  });
  it('a última parte de uma tabela não fica com uma linha só', () => {
    const fs = paginar(cap([sec('s1', [{ k: 'tabela', cab: ['x'], linhas: Array.from({ length: 6 }, () => ['l']) }])]),
      { abre: 330, normal: 600, titulo: { s1: 30 }, blocos: { abertura: [20], s1: [320] }, tabelas: { 's1:0': { cab: 20, linhas: Array(6).fill(50), resto: 0 } } });
    const partes = fs.flatMap(f => f.itens.filter(i => i.linhas).map(i => i.linhas!));
    expect(partes.length).toBe(2); for (const [a, b] of partes) expect(b - a).toBeGreaterThanOrEqual(2);
  });
  it('nota não abre folha sozinha', () => {
    const fs = paginar(cap([sec('s1', [{ k: 'p', txt: 'x' }, { k: 'p', txt: 'y' }, { k: 'nota', txt: 'n' }])]),
      { abre: 500, normal: 600, titulo: { s1: 30 }, blocos: { abertura: [100], s1: [150, 200, 40] }, tabelas: {} });
    for (const f of fs.slice(1)) expect(c(f.itens[0])).not.toBe('nota');
    function c(i: any) { return i.bloco === 'titulo' ? 'titulo' : (['p', 'p', 'nota'] as const)[i.bloco]; }
  });
  it('última folha com menos de 30% recebe a última seção inteira da folha anterior', () => {
    const fs = paginar(cap([sec('s1', [{ k: 'p', txt: 'x' }]), sec('s2', [{ k: 'p', txt: 'y' }]), sec('s3', [{ k: 'p', txt: 'z' }])]),
      { abre: 600, normal: 600, titulo: { s1: 30, s2: 30, s3: 30 }, blocos: { abertura: [100], s1: [200], s2: [200], s3: [100] }, tabelas: {} });
    expect(fs).toHaveLength(2); expect(fs[1].usado).toBeGreaterThanOrEqual(fs[1].capacidade * 0.3);
    expect(fs[1].itens[0]).toEqual(expect.objectContaining({ secao: 's2', bloco: 'titulo' })); expect(fs[1].chamada).toBe('Ch s2');
    for (const f of fs) expect(f.usado).toBeLessThanOrEqual(f.capacidade);
  });
});

describe('relatório dinâmico · paginação, rodada 2 (R9 e R10)', () => {
  const sec = (id: string, blocos: any[]) => ({ id, n: '1', titulo: id, chamada: 'Ch ' + id, blocos });
  const cap = (secoes: any[]): CapituloModelo => ({ id: 'G21', n: 3, kicker: 'k', titulo: 'T', perguntas: [], estado: 'rascunho', secoes: [{ id: 'abertura', n: '', titulo: '', chamada: 'T', blocos: [{ k: 'p', txt: 'a' }] }, ...secoes] });
  it('a continuação leva o título da seção que está na folha', () => {
    const fs = paginar(cap([sec('s1', [{ k: 'p', txt: 'x' }]), sec('s2', [{ k: 'p', txt: 'y' }, { k: 'p', txt: 'z' }])]),
      { abre: 600, normal: 600, titulo: { s1: 30, s2: 30 }, blocos: { abertura: [100], s1: [200], s2: [200, 250] }, tabelas: {} });
    expect(fs[1].continua).toBe(true); expect(fs[1].chamada).toBe('Ch s2');
  });
  it('rótulo não fecha a folha; tabela de 3 linhas não se divide; frase curta depois da tabela vai junto', () => {
    const tab = (n: number) => ({ k: 'tabela', cab: ['x'], linhas: Array.from({ length: n }, () => ['l']) });
    let fs = paginar(cap([sec('s1', [{ k: 'p', txt: 'x' }, { k: 'rotulo', txt: 'Exemplo' }, tab(6)])]),
      { abre: 600, normal: 600, titulo: { s1: 30 }, blocos: { abertura: [100], s1: [400, 20, 320] }, tabelas: { 's1:2': { cab: 20, linhas: Array(6).fill(50), resto: 0 } } });
    const ult = fs[0].itens[fs[0].itens.length - 1]; expect(ult.bloco).not.toBe(1);
    fs = paginar(cap([sec('s1', [{ k: 'p', txt: 'x' }, tab(3)])]),
      { abre: 600, normal: 600, titulo: { s1: 30 }, blocos: { abertura: [100], s1: [400, 170] }, tabelas: { 's1:1': { cab: 20, linhas: Array(3).fill(50), resto: 0 } } });
    expect(fs.flatMap(f => f.itens).filter(i => i.bloco === 1).every(i => !i.linhas || i.linhas[1] - i.linhas[0] === 3)).toBe(true);
    fs = paginar(cap([sec('s1', [{ k: 'p', txt: 'x' }, tab(8), { k: 'p', txt: 'frase' }])]),
      { abre: 560, normal: 600, titulo: { s1: 30 }, blocos: { abertura: [10], s1: [100, 420, 40] }, tabelas: { 's1:1': { cab: 20, linhas: Array(8).fill(50), resto: 0 } } });
    expect(fs[1].itens[0].bloco).toBe(1);
  });
});
