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
    const pref = c.opcoes.find(o => o.preferida)!, sem = c.opcoes.find(o => o.id === 'sem')!;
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
