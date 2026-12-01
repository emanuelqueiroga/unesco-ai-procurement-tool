// v022.1: página Summary (Figma, nó 186-369). O resumo só reorganiza os números dos motores: os totais de cada bloco,
// somados, têm de dar o total do plano, que tem de ser o mesmo do motor (governança, letramento, educação e programa).
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTabelaMoedas, setLang, setDicionarios } from '../../src/domain';
import { summaryFrente, summaryEducacao, somaValores, type Summary } from '../../src/percurso/summary';
import { orcamentoV16, totalConhecido } from '../../src/percurso/orcamentoV016';
import { orcamentoEducacao } from '../../src/percurso/educacaoV20';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const caso = (n: string) => JSON.parse(fs.readFileSync(path.join(AQUI, '..', 'fixtures', 'summary', n + '.json'), 'utf8'));
beforeAll(() => {
  setTabelaMoedas(JSON.parse(fs.readFileSync(path.join(AQUI, '..', '..', '..', 'data', 'moedas.json'), 'utf8')));
  const dic: Record<string, any> = {};
  for (const l of ['en', 'es', 'fr', 'ar', 'zh', 'sw', 'bm', 'zu']) { const f = path.join(AQUI, '..', '..', 'src', 'i18n', l + '.json'); dic[l] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; }
  setDicionarios(dic); setLang('pt');
});
const perto = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.06);
/** soma das tabelas e dos custos adicionais = total do plano (CapEx, OpEx, utilidades e total) */
function fecha(s: Summary, alt: 'v' | 'vSem' = 'v') {
  const tabs = [...s.blocos.flatMap(b => b.tabelas), ...(s.adicionais ? [s.adicionais] : [])];
  const soma = somaValores(tabs.flatMap(tb => tb.linhas.map(l => alt === 'v' ? l.v : l.vSem)));
  const alvo = alt === 'v' ? s.com.tipos : s.sem!.tipos;
  for (const k of ['k', 'x', 'u', 'total'] as const) perto(soma[k], alvo[k]);
}

describe('Summary da governança', () => {
  it('total, CapEx, OpEx e utilidades iguais aos do motor; blocos somam o total', () => {
    const st = caso('governanca'), s = summaryFrente(st, 'governanca'), o = orcamentoV16(st, 'governanca');
    perto(s.com.total, totalConhecido(o)); perto(s.com.tipos.k, o.capex); perto(s.com.tipos.u, o.uso);
    perto(s.com.informado + s.com.estimado, s.com.total);
    expect(s.meses).toBe(24); fecha(s);
  });
  it('categorias de equipe com pessoas, FTE e meses (como no desenho: 7 pessoas, 5,5 FTE, 8 meses)', () => {
    const s = summaryFrente(caso('governanca'), 'governanca');
    const t11 = s.blocos[0].tabelas.find(t => t.n === '1.1')!;
    expect(t11.layout).toBe('equipe');
    expect(t11.linhas[0].equipe).toEqual({ pessoas: 7, fte: 5.5, meses: 8 });
    expect(s.blocos[0].base?.itens.length).toBe(4);
    const t21 = s.blocos.find(b => b.id === '2')!.tabelas.find(t => t.n === '2.1')!;
    expect(t21.layout).toBe('comps');
    expect(t21.linhas[0].comps[0].rotulo).toBe('Equipe');
  });
  it('os componentes não repetem salários, papéis, encargos nem prêmio, em qualquer idioma', () => {
    for (const l of ['pt', 'en', 'fr', 'zh']) {
      setLang(l);
      const s = summaryFrente(caso('governanca'), 'governanca');
      const comps = s.blocos.flatMap(b => b.tabelas).flatMap(t => t.linhas).flatMap(x => x.comps.map(c => c.rotulo));
      const ruins = comps.filter(c => /ISCO|salário|salary|Encargos|charges|Prêmio|premium|^Coordenação$|^Coordination$/i.test(c)); expect(ruins, l + ': ' + ruins.join(' | ')).toEqual([]);
      expect(summaryFrente(caso('governanca'), 'governanca').blocos[0].tabelas[0].layout, l).toBe('equipe');
    }
    setLang('pt');
  });
  it('custos adicionais: viagens, overhead, taxa e formação, com a base de cada um', () => {
    const s = summaryFrente(caso('governanca'), 'governanca');
    expect(s.adicionais!.linhas.map(l => l.id)).toEqual(['viagens', 'overhead', 'taxa', 'formacao']);
    expect(s.adicionais!.linhas[0].comps.map(c => c.rotulo)).toContain('Base de custo');
  });
});

describe('Summary de Educando sobre a IA', () => {
  it('totais iguais aos do motor, blocos somam o total e a escala aparece antes das tabelas', () => {
    const st = caso('letramento'), s = summaryFrente(st, 'letramento'), o = orcamentoV16(st, 'letramento');
    perto(s.com.total, totalConhecido(o)); fecha(s);
    expect(s.blocos[0].baseAntes).toBe(true);
    expect(s.blocos[0].base?.itens.map(i => i.rotulo)).toContain('Professores a formar');
    expect(s.blocos.flatMap(b => b.tabelas).every(t => t.layout === 'comps')).toBe(true);
    expect(s.pdf).toBe(false);
  });
});

describe('Summary de Educando com e sem IA', () => {
  it('com IA e sem IA iguais aos do motor e cada alternativa fecha nos blocos', () => {
    const st = caso('educacao'), s = summaryEducacao(st), r = orcamentoEducacao(st);
    perto(s.com.total, r.com.total); perto(s.sem!.total, r.sem.total);
    perto(s.com.tipos.k, r.com.k); perto(s.sem!.tipos.u, r.sem.u);
    fecha(s, 'v'); fecha(s, 'vSem');
    expect(s.blocos.length).toBe(r.desafios.length);
  });
  it('opção só com IA fica sem valor na coluna sem IA', () => {
    const s = summaryEducacao(caso('educacao'));
    const ferr = s.blocos[0].tabelas.flatMap(t => t.linhas).find(l => l.id === 'e43');
    if (ferr) expect(ferr.vSem).toBeNull();
  });
});

describe('Summary do programa (três prioridades)', () => {
  it('as partes somam o total do programa', () => {
    const st = caso('programa');
    const g = summaryFrente(st, 'governanca'), l = summaryFrente(st, 'letramento'), e = summaryEducacao(st);
    const og = orcamentoV16(st, 'governanca'), ol = orcamentoV16(st, 'letramento'), oe = orcamentoEducacao(st);
    perto(g.com.total + l.com.total + e.com.total, totalConhecido(og) + totalConhecido(ol) + oe.com.total);
    perto(g.com.total + l.com.total + e.sem!.total, totalConhecido(og) + totalConhecido(ol) + oe.sem.total);
  });
});
