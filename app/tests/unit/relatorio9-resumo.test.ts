// Relatório dinâmico, etapa 5: sumário executivo (5W2H) e finanças, com as frases F1 a F8 e as opções de decisão.
import { describe, it, expect, beforeEach } from 'vitest';
import caso from '../fixtures/relatorio9/caso-demo.json';
import cotacoes from '../fixtures/relatorio9/cotacoes-2026-12-28.json';
import { useCaso } from '../../src/store/caso';
import { setTabelaMoedas } from '../../src/domain';
import { fatos } from '../../src/percurso/relatorio9/fatos';
import { regras } from '../../src/percurso/relatorio9/regras';
import { montar } from '../../src/percurso/relatorio9/montar';
import type { CapituloModelo } from '../../src/percurso/relatorio9/tipos';

const L = 'pt-BR';
const nf = (o: Intl.NumberFormatOptions) => new Intl.NumberFormat(L, o);
const fmt = (moeda: string) => ({ m: (v: number) => nf({ style: 'currency', currency: moeda }).format(v), m0: (v: number) => nf({ style: 'currency', currency: moeda, maximumFractionDigits: 0 }).format(v),
  ml: (v: number) => nf({ style: 'currency', currency: moeda, notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 }).format(v), mc: (v: number) => nf({ style: 'currency', currency: moeda, notation: 'compact', maximumFractionDigits: 1 }).format(v),
  n: (v: number) => nf({ maximumFractionDigits: 2 }).format(v), nc: (v: number) => nf({ notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 }).format(v), pct: (v: number) => nf({ style: 'percent' }).format(v / 100) });
function caps(ajuste?: (c: any) => void) {
  const c = JSON.parse(JSON.stringify(caso)); if (ajuste) ajuste(c);
  useCaso.getState().importar(c);
  const f = fatos(useCaso.getState().estado() as any);
  const r = regras({ desafios: f.desafios, opcoes: f.opcoes.map(o => o.id), jaExiste: f.respostas.jaExiste || [], fases: f.fases.map(x => ({ id: x.id, meses: x.meses })) });
  const m = montar(f, r, { F: fmt(f.moeda), so: ['resumo', 'financas'] });
  return { f, r, res: m.capitulos[0], fin: m.capitulos[1] };
}
const tx = (x: unknown) => JSON.stringify(x);
const sec = (c: CapituloModelo, id: string) => c.secoes.find(s => s.id === id)!;
const soCurso = (c: any) => { c.ctx.prioridades = ['sobre']; c.ctx.problemas = ['A11']; c.ctx.letramento.orcamento.categorias = ['l12']; c.ctx.letramento.orcamento.itens = { l12: { opcoes: ['Formação presencial, online ou híbrida'] } }; };
beforeEach(() => { setTabelaMoedas(cotacoes as any); });

describe('relatório dinâmico · sumário executivo', () => {
  it('demonstração: título F1 com o total, 5W2H completo, quatro números e decisão pedida', () => {
    const { res } = caps();
    expect(res.titulo).toMatch(/^Preparar regras, dados, equipes, professores, estudantes e currículo para a IA custa .+ em 28 meses$/);
    const q5 = sec(res, 'abertura').blocos.find(b => b.k === 'q5') as any; expect(q5.itens).toHaveLength(7);
    expect(q5.itens.every((x: any) => x.txt && x.txt.split(/\s+/).length <= 40)).toBe(true);
    expect(sec(res, 'abertura').blocos.some(b => b.k === 'k4')).toBe(true);
    expect(res.secoes.map(s => s.id)).toEqual(['abertura', 'porQue', 'oQueFaz', 'onde', 'quem', 'quando', 'como', 'quanto', 'riscosOpcoes']);
    expect(tx(res)).not.toMatch(/NaN|undefined|\{[\w.]+\}/);
  });
  it('opções de decisão: autorizar tudo, governança e piloto, rever o formato (no máximo três)', () => {
    const { res } = caps(); const op = sec(res, 'riscosOpcoes').blocos.find(b => b.k === 'opcoes') as any;
    expect(op.itens.map((x: any) => x.titulo)).toEqual(['Autorizar tudo', 'Governança e piloto', 'Rever o formato']);
  });
  it('só o curso (uma opção): sem "Autorizar tudo" (rodada 2, R15), depois "Só o piloto"; F2 não aparece com um desafio', () => {
    const { res } = caps(soCurso); const op = sec(res, 'riscosOpcoes').blocos.find(b => b.k === 'opcoes') as any;
    expect(op.itens.map((x: any) => x.titulo)).toEqual(['Rever o formato', 'Só o piloto']);
    expect(tx(res)).not.toMatch(/concentra|é o maior custo/);
  });
  it('F3: o segundo ano exige mais de 1,5 vez o primeiro', () => { const { res } = caps(); expect(tx(sec(res, 'quanto'))).toContain('O segundo ano exige'); });
  it('F4: sem o que já é pago, dinheiro novo "não apurado"; com jaPago informado, mostra o valor', () => {
    expect(tx(caps().res)).toContain('O dinheiro novo ainda não foi apurado.');
    const { res, f } = caps(c => { c.caso.rel9 = { versao: 1, jaPago: { 'l12.formacao-presencial-online-ou-hibrida': 10 } }; });
    expect(f.novo).not.toBeNull(); expect(tx(res)).toContain('precisam entrar no orçamento');
  });
  it('F5: recurso que cobre governança e piloto, mas não o restante', () => {
    const { res, f } = caps(c => { c.caso.rel9 = { versao: 1, disponivel: 200000000 }; });
    expect(f.disponivel).toBe(200000000); expect(tx(res)).toContain('O recurso cobre governança e piloto');
  });
  it('F7: escolas estimadas, apoio às escolas escolhido e dado oficial do país mais de 20% diferente', () => { expect(tx(sec(caps().res, 'onde'))).toContain('O número de escolas é uma estimativa'); });
  it('F1 com valores faltando: "pelo menos" e o número de valores que faltam', () => {
    const { res, f } = caps(); void f;
    setTabelaMoedas({ fonte: '', data: '', taxas: { USD: 1, BRL: 5.6486 } } as any);
    const x = caps(); expect(x.f.faltam).toBeGreaterThan(0); expect(x.res.titulo).toContain('custa pelo menos'); expect(x.res.titulo).toContain('faltam ' + x.f.faltam + ' valores');
    void res;
  });
  it('outro país, em outra moeda: nada do Brasil no sumário nem nas finanças', () => {
    const { res, fin } = caps(c => { c.caso.pais = 'KEN'; c.moeda = { cod: 'KES', taxa: '', taxaDe: '', doPais: 'KEN' }; c.ctx.letramento.orcamento.moeda = 'KES'; c.ctx.govOrcamento.moeda = 'KES'; });
    expect(tx([res, fin])).not.toMatch(/Brasil|brasileir|R\$|OCDE|Talis|Censo/);
  });
});

describe('relatório dinâmico · finanças', () => {
  it('custo por período fecha com o total e a sensibilidade tem até sete barras acima de 0,05%', () => {
    const { fin, f } = caps();
    const torn = sec(fin, 'muda').blocos.find(b => b.k === 'tornado') as any;
    expect(torn.itens.length).toBeLessThanOrEqual(7); expect(torn.itens.length).toBeGreaterThan(3);
    const per = sec(fin, 'resumoFin').blocos.find(b => b.k === 'tabela') as any;
    expect(per.total[3]).toBe(fmt('BRL').m(f.total as number));
    expect(tx(fin)).not.toMatch(/NaN|undefined|\{[\w.]+\}/);
  });
  it('a conta explicada mostra uma opção de formação e uma da governança', () => {
    const { fin } = caps(); const r = sec(fin, 'conta').blocos.filter(b => b.k === 'rotulo').map((b: any) => b.txt);
    expect(r).toEqual(['Exemplo: Formação presencial, online ou híbrida', 'Exemplo: Proteção de dados pessoais e privacidade']);
  });
  it('plano de até 12 meses: a pergunta do segundo ano some', () => {
    const { fin } = caps(c => { c.ctx.prioridades = ['governar']; c.ctx.problemas = ['G21']; c.ctx.govOrcamento.duracao = 12; });
    const p = sec(fin, 'perguntas').blocos[0] as any; expect(p.itens).toHaveLength(4);
  });
});
