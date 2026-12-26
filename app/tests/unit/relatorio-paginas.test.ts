// v022.1: relatório em páginas A4 (três modelos). Só reorganiza o motor: os desafios mais os custos adicionais somam
// o total do plano, as fases somam o total e todas as ações aparecem no checklist.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTabelaMoedas, setLang } from '../../src/domain';
import { relatorioDe } from '../../src/percurso/relatorio';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const caso = (n: string) => JSON.parse(fs.readFileSync(path.join(AQUI, '..', 'fixtures', 'summary', n + '.json'), 'utf8'));
beforeAll(() => { setTabelaMoedas(JSON.parse(fs.readFileSync(path.join(AQUI, '..', '..', '..', 'data', 'moedas.json'), 'utf8'))); setLang('pt'); });
const f = () => (v: number) => String(Math.round(v));

describe('Relatório em páginas', () => {
  for (const n of ['governanca', 'letramento']) it(n + ': desafios + adicionais = total; períodos = total; checklist completo', () => {
    const r = relatorioDe(caso(n), 'Brasil', f);
    const soma = r.desafios.reduce((x, d) => x + d.total, 0) + r.adicionais.reduce((x, a) => x + (a.valor || 0), 0);
    expect(Math.abs(soma - r.d.total)).toBeLessThan(1);
    expect(Math.abs(r.periodos.reduce((x, p) => x + p.valor, 0) - r.d.total)).toBeLessThan(1);
    expect(r.gruposAcoes.reduce((x, g) => x + g.acoes.length, 0)).toBe(r.d.acoes.length);
    expect(r.porTipo).toBe(n === 'governanca');
  });
  it('as duas prioridades juntas: fases das duas e título do programa', () => {
    const st = caso('programa'); st.ctx.prioridades = ['governar', 'sobre'];
    const r = relatorioDe(st, '', f);
    expect(r.frentes).toEqual(['governanca', 'letramento']);
    expect(r.porTipo).toBe(false);
    expect(Math.abs(r.periodos.reduce((x, p) => x + p.valor, 0) - r.d.total)).toBeLessThan(1);
    expect(r.titulo).toMatch(/programa/i);
  });
});
