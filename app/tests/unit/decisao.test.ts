// v022.1: resumo para quem decide. As partes somam o total do motor; a sensibilidade recalcula o plano de verdade
// (sem taxa = o próprio órgão executa; ±20% no maior item; ±10% nos salários) e os ajustes não vazam para fora.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTabelaMoedas, setLang } from '../../src/domain';
import { decisaoDe, frentesDecisao, temDecisao, noMeio } from '../../src/percurso/decisao';
import { orcamentoV16, totalConhecido } from '../../src/percurso/orcamentoV016';
import { AJUSTES } from '../../src/percurso/ajustes';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const caso = (n: string) => JSON.parse(fs.readFileSync(path.join(AQUI, '..', 'fixtures', 'summary', n + '.json'), 'utf8'));
beforeAll(() => { setTabelaMoedas(JSON.parse(fs.readFileSync(path.join(AQUI, '..', '..', '..', 'data', 'moedas.json'), 'utf8'))); setLang('pt'); });
const perto = (a: number, b: number, tol = 1) => expect(Math.abs(a - b)).toBeLessThan(tol);

describe('Resumo para quem decide', () => {
  for (const n of ['governanca', 'letramento']) it(n + ': partes somam o total do motor e o maior item é destacado', () => {
    const st = caso(n), fs_ = frentesDecisao(st.ctx), d = decisaoDe(st, fs_);
    expect(temDecisao(st.ctx)).toBe(true);
    perto(d.total, fs_.reduce((x, f) => x + totalConhecido(orcamentoV16(st, f)), 0), 0.05);
    perto(d.partes.reduce((x, p) => x + p.valor, 0), d.total);
    expect(d.partes[0].destaque).toBe(true);
    expect(d.maior!.valor).toBe(d.partes[0].valor);
  });
  it('governança: sem taxa = −taxa administrativa; maior item ±20% simétrico; salários mexem também na nuvem', () => {
    const st = caso('governanca'), d = decisaoDe(st, ['governanca']);
    const tx = d.tornado.find(r => r.id === 'taxa')!; perto(tx.baixo, -d.taxa.valor); expect(tx.alto).toBe(0);
    const m = d.tornado.find(r => r.id === 'maior')!; perto(m.alto, -m.baixo);
    // o maior item muda o total em 20% dele mais a taxa que incide sobre ele
    perto(m.alto, d.maior!.valor * 0.2 * (1 + d.taxa.pct / 100), d.maior!.valor * 0.002);
    const sal = d.tornado.find(r => r.id === 'salarios')!; expect(sal.alto).toBeGreaterThan(0);
    expect(d.tornado[0].destaque).toBe(true);
  });
  it('os ajustes voltam ao neutro depois do cálculo', () => {
    decisaoDe(caso('governanca'), ['governanca']);
    expect(AJUSTES).toEqual({ salario: 1, linha: null, linhas: [], semTaxa: false });
  });
  it('ações: as de alta prioridade vêm marcadas e há uma revisão a cada 6 meses', () => {
    const d = decisaoDe(caso('governanca'), ['governanca']);
    expect(d.acoes.some(a => a.alta)).toBe(true);
    expect(d.acoes[d.acoes.length - 1].efeito).toBe('revisoes');
  });
  it('nome no meio da frase: minúscula só em palavras comuns', () => {
    expect(noMeio('Nuvem soberana')).toBe('nuvem soberana'); expect(noMeio('IA generativa')).toBe('IA generativa');
  });
});
