// v022.1 (relatório Modelo 4): caso de negócio detalhado. O perfil por ano soma o total do plano em cada tipo de custo,
// as opções do anexo somam os custos diretos, a opção preferida é o plano, a opção sem o maior item custa menos e cada
// desafio tem motivo e objetivos.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTabelaMoedas, setLang } from '../../src/domain';
import { relatorioDe } from '../../src/percurso/relatorio';
import { casoNegocioDe } from '../../src/percurso/casoNegocio';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const caso = (n: string) => JSON.parse(fs.readFileSync(path.join(AQUI, '..', 'fixtures', 'summary', n + '.json'), 'utf8'));
beforeAll(() => { setTabelaMoedas(JSON.parse(fs.readFileSync(path.join(AQUI, '..', '..', '..', 'data', 'moedas.json'), 'utf8'))); setLang('pt'); });
const f = (v: number) => String(Math.round(v));

describe('Caso de negócio (Modelo 4)', () => {
  const casos: [string, (s: any) => any][] = [['governanca', s => s], ['letramento', s => s], ['programa', s => { s.ctx.prioridades = ['governar', 'sobre']; return s; }]];
  for (const [n, prep] of casos) it(n, () => {
    const s = prep(caso(n));
    const r = relatorioDe(s, 'Brasil', () => f), c = casoNegocioDe(s, r, f);
    const soma = (k: 'k' | 'x' | 'u' | 'total') => c.anos.reduce((a, b) => a + b.v[k], 0);
    expect(Math.abs(soma('total') - r.d.total)).toBeLessThan(1);
    expect(Math.abs(soma('k') - r.d.capex)).toBeLessThan(1);
    expect(Math.abs(soma('u') - r.d.uso)).toBeLessThan(1);
    expect(c.anos.length).toBe(Math.ceil(r.meses / 12));
    const adic = r.adicionais.reduce((a, x) => a + (x.valor || 0), 0);
    expect(Math.abs(c.linhas.reduce((a, l) => a + l.v.total, 0) + adic - r.d.total)).toBeLessThan(1);
    const pref = c.opcoes.find(o => o.preferida)!, sem = c.opcoes.find(o => o.id === 'sem' || o.id === 'fases')!;
    expect(pref.custo).toBe(r.d.total);
    expect(sem.custo).toBeLessThan(r.d.total);
    expect(c.opcoes[0].custo).toBe(0);
    expect(c.desafios.length).toBe(r.desafios.length);
    expect(c.desafios.every(d => d.motivo && d.objetivos.length && d.objetivos.every(o => o.texto))).toBe(true);
    expect(c.nObjetivos).toBe(r.categorias.length);
    expect(c.lotes.length).toBe(r.categorias.length);
    expect(c.marcos.every(m => m.inicio >= 1 && m.fim <= r.meses && m.fim >= m.inicio)).toBe(true);
    expect(c.depois.k).toBe(0);
  });
});
describe('Caso de negócio: opções e metas', () => {
  it('média por mês igual para todas as opções; objetivos sem "custos típicos"; letramento com fases', () => {
    for (const n of ['governanca', 'letramento']) {
      const s = caso(n), r = relatorioDe(s, 'Brasil', () => f), c = casoNegocioDe(s, r, f);
      const pref = c.opcoes.find(o => o.preferida)!;
      expect(Math.abs(pref.mensal - r.d.total / r.meses)).toBeLessThan(0.02);
      expect(c.desafios.flatMap(d => d.objetivos).every(o => !/custos típicos/.test(o.texto) && o.meta)).toBe(true);
      expect(c.opcoes.map(o => o.id)).toEqual(n === 'letramento' ? ['nada', 'fases', 'pref'] : ['nada', 'sem', 'pref']);
      expect(c.depois.total).toBeGreaterThan(0);
    }
  });
});
import { camadasDe } from '../../src/percurso/relatorioCamadas';
describe('Plano em camadas (Modelos 5 e 6)', () => {
  it('categorias e prioridades fecham com o plano', () => {
    for (const n of ['governanca', 'letramento']) {
      const s = caso(n), r = relatorioDe(s, 'Brasil', () => f), c = casoNegocioDe(s, r, f), cm = camadasDe(s, r, c);
      expect(cm.categorias.length).toBe(r.categorias.length);
      expect(Math.abs(cm.categorias.reduce((a, x) => a + x.tot.total, 0) + c.adicionais - r.d.total)).toBeLessThan(1);
      expect(Math.abs(cm.prioridades.reduce((a, p) => a + p.valor, 0) + c.adicionais - r.d.total)).toBeLessThan(1);
      expect(cm.categorias.every(x => x.objetivo && x.linhas.length)).toBe(true);
    }
  });
});
