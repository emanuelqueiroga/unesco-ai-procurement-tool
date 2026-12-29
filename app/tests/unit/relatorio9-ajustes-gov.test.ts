// Relatório dinâmico: ajustes pedidos depois do teste só com governança (lista "Ajustes do relatório dinâmico:
// governança"). Caso de referência: Brasil, só governança, as 9 opções, R$ 4.624.136,44 em 24 meses.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import caso from '../fixtures/relatorio9/caso-demo.json';
import cotacoes from '../fixtures/relatorio9/cotacoes-2026-12-28.json';
import { useCaso } from '../../src/store/caso';
import { setTabelaMoedas } from '../../src/domain';
import { fatos } from '../../src/percurso/relatorio9/fatos';
import { regras, ID } from '../../src/percurso/relatorio9/regras';
import { montar, lerMoeda } from '../../src/percurso/relatorio9/montar';
import { fmtRelatorio9 } from '../../src/screens/Relatorio9';
import type { ModeloRelatorio, Fatos, Regras } from '../../src/percurso/relatorio9/tipos';

const gov = (c: any) => { c.ctx.prioridades = ['governar']; c.ctx.problemas = ['G21', 'G22', 'G23']; };
export function rel(ajuste?: (c: any) => void, base = gov): { m: ModeloRelatorio; f: Fatos; r: Regras } {
  const c = JSON.parse(JSON.stringify(caso)); base(c); if (ajuste) ajuste(c);
  useCaso.getState().importar(c);
  const f = fatos(useCaso.getState().estado() as any);
  const r = regras({ desafios: f.desafios, opcoes: f.opcoes.map(o => o.id), jaExiste: f.respostas.jaExiste || [], fases: f.fases.map(x => ({ id: x.id, meses: x.meses })) });
  return { m: montar(f, r, { F: fmtRelatorio9(f.moeda) }), f, r };
}
const nada = () => undefined;
const sec = (m: ModeloRelatorio, c: string, s: string) => m.capitulos.find(x => x.id === c)?.secoes.find(x => x.id === s);
const texto = (x: unknown) => JSON.stringify(x);
const soNuvem = (c: any) => { c.ctx.problemas = ['G22']; c.ctx.govOrcamento.categorias = ['g22']; c.ctx.govOrcamento.itens = { g22: { opcoes: ['Hospedagem segura e armazenamento de dados'] } }; };
const soPolitica = (c: any) => { c.ctx.problemas = ['G21']; c.ctx.govOrcamento.categorias = ['g13']; c.ctx.govOrcamento.itens = { g13: { opcoes: ['Políticas de uso de IA por professores e estudantes'] } }; };

beforeAll(() => { setTabelaMoedas(cotacoes as any); });
afterEach(() => { setTabelaMoedas(cotacoes as any); });

describe('ajustes do relatório dinâmico · prioridade 1', () => {
  it('caso de referência: R$ 4.624.136,44 em 24 meses', () => { const { f } = rel(); expect(f.total).toBe(4624136.44); expect(f.mesesGov).toBe(24); });
  it('P1.1: em todo exemplo de "como o custo é calculado", as linhas somam o total', () => {
    for (const [base, aj] of [[gov, undefined], [gov, soNuvem], [gov, soPolitica], [nada, undefined]] as const) {
      const { m } = rel(aj as any, base as any);
      const tabs = sec(m, 'financas', 'conta')!.blocos.filter(b => b.k === 'tabela') as any[];
      expect(tabs.length).toBeGreaterThan(0);
      for (const tb of tabs) {
        const soma = tb.linhas.reduce((n: number, l: string[]) => n + (lerMoeda(l[l.length - 1]) || 0), 0);
        expect(Math.round(soma * 100)).toBe(Math.round((lerMoeda(tb.total[tb.total.length - 1]) || 0) * 100));
      }
    }
    // inventário: equipe, curadoria contínua e catálogo
    const inv = texto(sec(rel().m, 'financas', 'conta'));
    expect(inv).toContain('Curadoria contínua'); expect(inv).toContain('Catálogo de dados');
  });
  it('P1.6: custo por estudante nunca aparece como zero e é igual no sumário e nas finanças', () => {
    for (const aj of [undefined, soNuvem, soPolitica]) {
      const { m } = rel(aj as any);
      const t = texto([sec(m, 'resumo', 'quanto'), sec(m, 'financas', 'medida')]);
      expect(t).not.toMatch(/R\$\s?0(,00)?["\s]/);
      const res = /equivale a (R\$\s?[\d.,]+) por (estudante|escola)/.exec(texto(sec(m, 'resumo', 'quanto')))!;
      expect(res).not.toBeNull();
      expect(texto(sec(m, 'financas', 'medida'))).toContain(res[1]);
    }
  });
});

describe('ajustes do relatório dinâmico · prioridade 1, lote 2', () => {
  const comRecursoCurto = (c: any) => { c.caso.rel9 = { versao: 1, disponivel: 1000000 }; };
  it('P1.3: com recurso insuficiente, nenhuma recomendação cita salário; as reduções são escolhas do gestor', () => {
    for (const base of [gov, nada]) {
      const { m } = rel(comRecursoCurto, base as any);
      const recs = texto(m.capitulos).match(/As maiores reduções possíveis[^"]*/g) || [];
      expect(recs.length).toBeGreaterThan(0);
      for (const r of recs) expect(r).not.toMatch(/[Ss]alário/);
    }
  });
  it('P1.3: o gráfico continua com salários, marcados como incerteza e com o aviso', () => {
    const muda = sec(rel().m, 'financas', 'muda')!;
    const tor = muda.blocos.find(b => b.k === 'tornado') as any;
    expect(tor.itens.filter((x: any) => x.incerteza).map((x: any) => x.rotulo)).toEqual(['Se os salários de referência estiverem 20% abaixo', 'Se os salários de referência estiverem 20% acima']);
    expect(texto(muda)).toContain('incertezas do cálculo');
  });
  it('P1.4: começar pelo que destrava o resto, nunca pelo mais caro; valor com custos adicionais, recalculado pelo motor', () => {
    const { m, f, r } = rel();
    const opc = (sec(m, 'resumo', 'riscosOpcoes')!.blocos.find(b => b.k === 'opcoes') as any).itens;
    expect(opc.map((o: any) => o.titulo)).toEqual(['Autorizar tudo', 'Começar pelo que destrava o resto']);
    expect(f.primeiroPasso!.opcoes.sort()).toEqual([ID.equipe, ID.guia, ID.dadosPessoais, ID.inventario].sort());
    // nenhuma opção do primeiro passo depende de outra que ficou de fora dele
    for (const d of r.deps) if (d.depois.some(x => f.primeiroPasso!.opcoes.includes(x))) expect(f.primeiroPasso!.opcoes).toContain(d.antes);
    // custo direto dos pré-requisitos < valor (que inclui custos adicionais) < total
    const direto = f.opcoes.filter(o => f.primeiroPasso!.opcoes.includes(o.id)).reduce((n, o) => n + (o.total || 0), 0);
    expect(f.primeiroPasso!.total).toBeGreaterThan(direto); expect(f.primeiroPasso!.total).toBeLessThan(f.total!);
  });
  it('P1.4: plano só de nuvem não sugere começar pela nuvem; plano de uma opção pede a aprovação dela com a condição', () => {
    const nuvem = rel(soNuvem);
    expect(texto(sec(nuvem.m, 'resumo', 'riscosOpcoes'))).not.toContain('destrava');
    const um = rel(soPolitica);
    const dec = texto(sec(um.m, 'resumo', 'abertura'));
    expect(dec).toContain('Aprovar políticas de uso de IA por professores e estudantes por R$');
    expect(dec).toContain('nomear a coordenação');
  });
});

describe('ajustes do relatório dinâmico · lote 3 (P1.5, P1.7 e textos)', () => {
  const preenchido = (c: any) => { c.caso.rel9 = { versao: 1, problema: 'Professores e redes usam IA sem regra comum.', coordenacao: 'Secretaria de Educação Básica', inicio: '2027-03' }; };
  it('P1.5: a resposta abre "Por que agir" e os dados do país continuam; a frase aparece uma vez', () => {
    const { m } = rel(preenchido);
    const pq = texto(sec(m, 'resumo', 'porQue'));
    expect(pq).toContain('Professores e redes usam IA sem regra comum.'); expect(pq).toContain('56%');
    expect(texto(m).split('Professores e redes usam IA sem regra comum.').length - 1).toBe(1);
  });
  it('P1.7: plano só de nuvem avisa no sumário o que falta, com destino no capítulo de implementação', () => {
    const al = sec(rel(soNuvem).m, 'resumo', 'abertura')!.blocos.find(b => b.k === 'alertas') as any;
    expect(al.itens).toHaveLength(2); expect(al.itens.every((x: any) => x.cap === 'implementacao' && x.secao === 'antes')).toBe(true);
    expect(sec(rel().m, 'resumo', 'abertura')!.blocos.some(b => b.k === 'alertas')).toBe(false);
  });
  it('P3.1: plano só de governança não fala de piloto, fase nem expansão', () => {
    for (const aj of [undefined, preenchido, soNuvem]) {
      const achados = texto(rel(aj as any).m.capitulos).match(/[^"]{0,40}(piloto|[^a-z]fases?[^a-z]|expans)[^"]{0,30}/gi);
      expect(achados).toBeNull();
    }
  });
  it('P3.2 e P3.3: sem coluna da educação sobre IA; título conforme os desafios', () => {
    const { m } = rel(soNuvem);
    const per = sec(m, 'financas', 'resumoFin')!.blocos.find(b => b.k === 'tabela') as any;
    expect(per.cab).not.toContain('Educação sobre IA');
    expect(m.capitulos[0].titulo).toMatch(/^Preparar dados para a IA/);
  });
  it('P3.4 a P3.7: singular, dois-pontos, executores sem repetição e maiúscula nas células', () => {
    expect(texto(sec(rel(soPolitica).m, 'resumo', 'oQueFaz'))).toContain('O plano trata de um desafio.');
    const q5 = texto(sec(rel(preenchido).m, 'resumo', 'abertura'));
    expect(q5).toContain('Coordenação: Secretaria de Educação Básica.'); expect(q5).toContain('Início: março de 2027.');
    const quem = (sec(rel().m, 'resumo', 'abertura')!.blocos.find(b => b.k === 'q5') as any).itens[3].txt;
    expect(quem.split('redes de ensino').length - 1).toBeLessThanOrEqual(1); expect(quem).toContain(';');
    const antes = sec(rel().m, 'implementacao', 'antes')!.blocos[0] as any;
    for (const l of antes.linhas) expect(l[1].charAt(0)).toBe(l[1].charAt(0).toLocaleUpperCase());
  });
  it('P3.8 e P3.9: um aviso de fonte por seção; o que ficou de fora em lista por categoria', () => {
    const { m } = rel();
    for (const c of m.capitulos) for (const s of c.secoes) expect(s.blocos.filter(b => b.k === 'nota' && b.txt.startsWith('Fonte a conferir')).length).toBeLessThanOrEqual(1);
    const fora = sec(m, 'G21', 'deFora')!.blocos;
    expect(fora[1].k).toBe('lista'); expect(texto(fora[1])).toContain('Regulação e salvaguardas de direitos humanos: ');
  });
});

describe('ajustes do relatório dinâmico · lote 4 (P2.2 e P2.4)', () => {
  it('P2.2: prazo em meses de elaboração e acompanhamento, vindo da conta', () => {
    const tx = texto(rel().m);
    expect(tx).toContain('6 meses de elaboração; acompanhamento até o mês 12');
    expect(tx).toContain('Durante todo o plano (24 meses)');
    expect(tx).not.toContain('Ao longo de 24 meses');
    const q = (sec(rel().m, 'G21', 'abertura') || rel().m.capitulos.find(c => c.id === 'G21')!.secoes[0]).blocos.find(b => b.k === 'q5') as any;
    expect(q.itens[4].txt).toBe('Elaboração em até 8 meses de trabalho, a partir do início; acompanhamento até o mês 24.');
    const r = sec(rel().m, 'resumo', 'abertura')!.blocos.find(b => b.k === 'q5') as any;
    expect(r.itens[4].txt).toMatch(/^Elaboração em até 8 meses de trabalho.*Início: a definir\.$/);
  });
  it('P2.2: com fases da educação, os desafios de governança não falam de piloto', () => {
    const { m } = rel(undefined, nada);
    for (const d of ['G21', 'G22', 'G23']) { const c = m.capitulos.find(x => x.id === d); if (c) expect(texto(c.secoes[0])).not.toMatch(/Piloto nos meses/); }
  });
  it('P2.4: alcance e coluna da nuvem, com linhas que somam o total do desafio', () => {
    const { m } = rel();
    const tx = texto(m).replace(/\u00a0/g, ' '); expect(tx).toContain('2 pessoas em tempo integral'); expect(tx).toContain('349,1 TB de dados guardados'); expect(tx).toContain('34 pessoas em 2 turmas');
    const tb = sec(m, 'G22', 'quantoCusta')!.blocos.find(b => b.k === 'tabela') as any;
    expect(tb.cab).toContain('Uso de nuvem');
    const soma = tb.linhas.reduce((n: number, l: string[]) => n + (lerMoeda(l[l.length - 1]) || 0), 0);
    expect(Math.round(soma * 100)).toBe(Math.round((lerMoeda(tb.total[tb.total.length - 1]) || 0) * 100));
    for (const l of tb.linhas) expect(Math.round(((lerMoeda(l[1]) || 0) + (lerMoeda(l[2]) || 0) + (lerMoeda(l[3]) || 0)) * 100)).toBe(Math.round((lerMoeda(l[4]) || 0) * 100));
    expect(texto(sec(rel(soPolitica).m, 'G21', 'quantoCusta'))).not.toContain('Uso de nuvem');
  });
  it('P2.4: premissas com salários, encargos, prêmio, equipes, nuvem e câmbio', () => {
    const pr = texto(sec(rel().m, 'anexos', 'premissas')).replace(/\u00a0/g, ' ');
    for (const x of ['Salário mensal: diretores e gerentes', 'R$ 8.352,62', 'Encargos do empregador', '× 1,21', 'Prêmio de especialista', '+28%', 'Tamanho e meses das equipes de referência', '349,1 TB', 'US$ 0,0208 por GB por mês', 'Câmbio']) expect(pr).toContain(x);
    expect(texto(sec(rel(soPolitica).m, 'anexos', 'premissas'))).not.toContain('Câmbio');
  });
});

describe('ajustes do relatório dinâmico · lote 5 (P2.1, cronograma)', () => {
  const crono = (m: ModeloRelatorio) => sec(m, 'implementacao', 'cronograma')!.blocos;
  it('uma linha por opção, na ordem do que vem antes, sem mudar o custo', () => {
    const { m, f } = rel();
    const g = crono(m).find(b => b.k === 'gantt') as any;
    expect(g.linhas).toHaveLength(f.opcoes.filter(o => o.frente === 'governanca').length);
    const linha = (r: string) => g.linhas.find((x: any) => x.rotulo === r);
    const inv = linha('Inventário e curadoria de dados'), dp = linha('Proteção de dados pessoais e privacidade'), hosp = linha('Hospedagem segura e armazenamento de dados'), guia = linha('Diretrizes de contratação de IA e avaliação de fornecedores');
    expect(inv.de).toBe(dp.ate + 1);                       // D4: dados pessoais antes do inventário
    expect(hosp.de).toBeGreaterThan(Math.max(inv.ate, guia.ate)); // D2 e D3
    expect(dp.depois).toEqual({ de: 9, ate: 24 });          // elaboração 1 a 8, acompanhamento até 24
    expect(texto(crono(m))).toContain('O custo foi calculado com todas as opções começando no mês 1');
    expect(f.total).toBe(4624136.44);
  });
  it('mês e ano quando há data de início; sumário com uma linha por desafio', () => {
    const { m } = rel(c => { c.caso.rel9 = { versao: 1, inicio: '2027-03' }; });
    const tb = crono(m).find(b => b.k === 'tabela') as any;
    expect(tb.linhas[0][1]).toMatch(/^meses 1 a \d+ \(.*2027.*\)$/);
    const g = sec(m, 'contexto', 'quando') || m.capitulos.flatMap(c => c.secoes).find(s => s.id === 'quando');
    const gg = g!.blocos.find(b => b.k === 'gantt') as any;
    expect(gg.linhas).toHaveLength(3); expect(gg.linhas[0].depois).toBeTruthy();
  });
});

describe('ajustes do relatório dinâmico · lote 6 (P1.2 e P2.3)', () => {
  const marca = (dec?: string) => (c: any) => { c.caso.rel9 = { versao: 1, jaExiste: [ID.guia], ...(dec ? { jaExisteDecisao: { [ID.guia]: dec } } : {}) }; };
  const linhaGuia = (m: ModeloRelatorio) => (sec(m, 'contexto', 'existe')!.blocos.find(b => b.k === 'tabela') as any).linhas.find((l: string[]) => l[0].startsWith('Diretrizes de contratação'));
  it('P1.2: item já existente e no plano: manter como está é o padrão; atualizar e retirar mudam o texto; o total não muda', () => {
    expect(linhaGuia(rel(marca()).m)[2]).toBe('Tratado como já existente: não precisa entrar no plano');
    expect(linhaGuia(rel(marca('atualizar')).m)[2]).toBe('Já existe; o plano prevê atualizá-lo');
    const { m, f } = rel(marca('retirar'));
    expect(linhaGuia(m)[2]).toMatch(/marcado para sair do plano/);
    expect(texto(sec(m, 'anexos', 'pendencias'))).toContain('Retirar do plano o que já existe: diretrizes de contratação');
    expect(f.total).toBe(4624136.44);
    expect(texto(sec(rel(marca('atualizar')).m, 'anexos', 'pendencias'))).not.toContain('Retirar do plano');
  });
  it('P2.3: % já pago numa opção de governança sem equipe entra no dinheiro novo', () => {
    const hosp = 'g22.' + 'hospedagem-segura-e-armazenamento-de-dados';
    const { f } = rel(c => { c.caso.rel9 = { versao: 1, jaPago: { [hosp]: 50 } }; });
    expect(f.coberto).toBe(504005.42); expect(f.novo).toBe(4120131.02);
  });
  it('P2.3: com equipe já existente e % informado, conta o maior, nunca a soma', () => {
    const pol = 'g13.politicas-de-uso-de-ia-por-professores-e-estudantes';
    const coord = (pct?: number) => (c: any) => { c.ctx.govOrcamento.itens.g13.custos = { 'politicas-de-uso-de-ia-por-professores-e-estudantes': { papeis: { 'Coordenação': { existente: true } } } };
      if (pct !== undefined) c.caso.rel9 = { versao: 1, jaPago: { [pol]: pct } }; };
    const so = rel(coord()).f; expect(so.opcoes.find(o => o.id === pol)!.existente).toBe(10106.67); expect(so.coberto).toBe(10106.67);
    expect(rel(coord(5)).f.coberto).toBe(10106.67);           // 5% = 4.123,85 < equipe: fica a equipe
    expect(rel(coord(50)).f.coberto).toBe(41238.5);           // 50% = 41.238,50 > equipe: fica o %, sem somar
    expect(rel(coord(50)).f.total).toBe(4624136.44);
  });
});

describe('ajustes do relatório dinâmico · lote 7 (P4.5 e P4.6, um idioma só)', () => {
  it('português e inglês têm o relatório completo; os demais idiomas recebem o relatório em inglês', async () => {
    const { idiomaRelatorio9 } = await import('../../src/screens/Relatorio9');
    expect(idiomaRelatorio9('pt')).toBe('pt'); expect(idiomaRelatorio9('en')).toBe('en');
    for (const l of ['es', 'fr', 'ar', 'zh', 'sw', 'bm', 'zu']) expect(idiomaRelatorio9(l)).toBe('en');
  });
});
