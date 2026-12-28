// v022.1: relatório do plano em páginas A4 (três modelos do Figma, página "Summary - PDF": v1, v2 e v3), para a
// governança, Educando sobre a IA e as duas juntas. Este arquivo só reúne o que os motores já calculam
// (orcamentoV16, summaryFrente e decisaoDe); nenhum número é recalculado aqui.
import { t } from './textos';
import { orcamentoV16 } from './orcamentoV016';
import { summaryFrente, type Summary, type TabelaSum, type BaseSum } from './summary';
import { decisaoDe, frentesDecisao, noMeio, efeitoDaAcao, type Decisao, type Acao, type FrenteDecisao } from './decisao';
import type { Estado14 } from '../store/tipos';

type Estado = Estado14 & { moeda?: { cod: string } };
const c2 = (v: number) => Math.round(v * 100) / 100;
const pct = (x: number) => Math.round(x * 100) + '%';

export interface RelCategoria { frente: FrenteDecisao; desafio: string; n: string; nome: string; total: number; k: number; x: number; u: number; pct: number; opcoes: { nome: string; total: number | null }[] }
export interface RelDesafio { frente: FrenteDecisao; nomeFrente: string; nome: string; total: number; pct: number; categorias: RelCategoria[] }
export interface RelPeriodo { rotulo: string; sub: string; valor: number; meses?: number }
export interface RelItem { rotulo: string; onde: string; valor: number }
export interface RelAdicional { rotulo: string; base: string[]; valor: number | null }
export interface RelGrupoAcoes { quando: string; acoes: (Acao & { porque: string })[]; altas: number }
export interface Relatorio {
  frentes: FrenteDecisao[]; titulo: string; local: string; moeda: string; meses: number; d: Decisao;
  manchete: string; recomendacao: string;
  achados: { forte: string; texto: string }[];
  decisoes: { texto: string; efeito: string }[];
  desafios: RelDesafio[]; categorias: RelCategoria[]; adicionais: RelAdicional[];
  /** custo por fase (Educando sobre a IA) ou, quando o plano não tem fases, por tipo de custo */
  periodos: RelPeriodo[]; porTipo: boolean;
  /** as opções mais caras do plano, com o resto somado na última linha */
  itens: RelItem[];
  escala: BaseSum | null;
  riscos: { titulo: string; itens: string[] }[];
  gruposAcoes: RelGrupoAcoes[];
}

/** O título da decisão, o mesmo da página do plano. */
export function mancheteDecisao(d: Decisao, f: (v: number) => string): string {
  const m = d.maior;
  return !m ? t('O plano custa {v} em {n} meses.', { v: f(d.total), n: d.meses })
    : m.estimado && m.pct >= 0.5 ? (m.salarios ? t('O plano custa {v} em {n} meses; {x} é {p} do custo e depende da equipe, dos prazos e dos salários usados: valide-os antes de decidir.', { v: f(d.total), n: d.meses, x: noMeio(m.nome), p: pct(m.pct) }) : t('O plano custa {v} em {n} meses; {x} é {p} do custo e usa preço de referência: peça uma cotação real antes de decidir.', { v: f(d.total), n: d.meses, x: noMeio(m.nome), p: pct(m.pct) }))
      : m.estimado ? t('O plano custa {v} em {n} meses. Antes de aprovar, confirme os preços de referência, a começar por {x} ({p} do custo).', { v: f(d.total), n: d.meses, x: noMeio(m.nome), p: pct(m.pct) })
        : t('O plano custa {v} em {n} meses; {x} é {p} do custo.', { v: f(d.total), n: d.meses, x: m.nome, p: pct(m.pct) });
}

export function tituloPlano(fs: FrenteDecisao[]): string {
  return fs.length > 1 ? t('Plano do programa: {p}', { p: [t('Governança'), t('Educando sobre a IA')].join(' · ') })
    : fs[0] === 'letramento' ? t('Plano de Educando sobre a IA') : t('Plano de governança da IA na educação');
}

export function relatorioDe(s: Estado, local: string, fmt: (moeda: string) => (v: number) => string): Relatorio {
  const fs = frentesDecisao(s.ctx);
  const d = decisaoDe(s, fs);
  const f = fmt(d.moeda);
  const efeito = (dd: Decisao, a: Acao) => efeitoDaAcao(dd, a, f);
  const total = d.total || 1;
  const nomeFrente = (x: FrenteDecisao) => t(x === 'governanca' ? 'Governança' : 'Educando sobre a IA');
  const sums: { f: FrenteDecisao; s: Summary; o: ReturnType<typeof orcamentoV16> }[] = fs.map(x => ({ f: x, s: summaryFrente(s, x), o: orcamentoV16(s, x) }));

  // desafios e categorias, na ordem do catálogo
  const desafios: RelDesafio[] = [];
  const categorias: RelCategoria[] = [];
  for (const { f: fr, s: sm, o } of sums) {
    const grupoDe = (n: string) => o.itens.find(i => i.n === n)?.grupo || '';
    for (const b of sm.blocos) {
      const cats = b.tabelas.map((tb: TabelaSum) => ({ frente: fr, desafio: grupoDe(tb.n), n: tb.n, nome: tb.nome, total: tb.tot.total, k: tb.tot.k, x: tb.tot.x, u: tb.tot.u, pct: tb.tot.total / total,
        opcoes: tb.linhas.map(l => ({ nome: l.nome, total: l.v ? l.v.total : null })) }));
      if (!cats.length) continue;
      categorias.push(...cats);
      const v = c2(cats.reduce((n, c) => n + c.total, 0));
      desafios.push({ frente: fr, nomeFrente: nomeFrente(fr), nome: cats[0].desafio, total: v, pct: v / total, categorias: cats });
    }
  }

  // custos adicionais (viagens, overhead, taxa e formação), com a base de cálculo que a página do plano mostra
  const adicionais: RelAdicional[] = sums.flatMap(({ f: fr, s: sm }) => (sm.adicionais?.linhas || []).filter(l => !l.naoAplica && l.v && l.v.total > 0)
    .map(l => ({ rotulo: (fs.length > 1 ? nomeFrente(fr) + ' · ' : '') + l.nome, base: l.comps.map(c => c.valor ? c.rotulo + ' · ' + c.valor : c.rotulo), valor: l.v ? l.v.total : null })));

  // custo por fase; sem fases, por tipo de custo
  const periodos: RelPeriodo[] = sums.flatMap(({ f: fr, o }) => o.fases.filter(x => x.id !== 'total').map(x => ({
    rotulo: (fs.length > 1 ? nomeFrente(fr) + ' · ' : '') + x.nome, sub: t('{n} meses', { n: x.meses }), valor: c2(x.informado + x.estimado), meses: x.meses })));
  for (const { f: fr, o } of sums) if (o.fases.length === 1 && o.fases[0].id === 'total' && fs.length > 1)
    periodos.unshift({ rotulo: nomeFrente(fr), sub: t('{n} meses', { n: o.fases[0].meses }), valor: c2(o.fases[0].informado + o.fases[0].estimado), meses: o.fases[0].meses });
  const porTipo = periodos.length < 2;
  const periodosFinal = porTipo ? [
    { rotulo: t('Investimento (CapEx)'), sub: t('compra e implantação'), valor: d.capex },
    { rotulo: t('Operação (OpEx)'), sub: t('equipes, serviços e licenças'), valor: d.opex },
    { rotulo: t('Custo de utilidades'), sub: t('consumo medido'), valor: d.uso },
  ] : periodos;

  // as opções mais caras
  const linhas = sums.flatMap(({ f: fr, o }) => o.itens.filter(i => i.n).flatMap(i => i.linhas.filter(l => l.status !== 'falta' && l.total !== null)
    .map(l => ({ rotulo: t(l.rotulo), onde: (fs.length > 1 ? nomeFrente(fr) + ' · ' : '') + i.n + ' ' + i.nome, valor: l.total as number }))));
  linhas.sort((a, b) => b.valor - a.valor);
  const itens: RelItem[] = linhas.slice(0, 9);
  const restoOpcoes = c2(linhas.slice(9).reduce((n, l) => n + l.valor, 0));
  if (linhas.length > 9) itens.push({ rotulo: t('Demais {n} opções', { n: linhas.length - 9 }), onde: '', valor: restoOpcoes });
  const adic = c2(adicionais.reduce((n, a) => n + (a.valor || 0), 0));
  if (adic > 0) itens.push({ rotulo: t('Viagens, overhead e taxa administrativa'), onde: '', valor: adic });

  // o que o plano diz, em três frases
  const achados: { forte: string; texto: string }[] = [];
  const m = d.maior;
  if (m) achados.push({ forte: t('{x} é {p} do custo.', { x: m.nome, p: pct(m.pct) }), texto: m.estimado ? (m.salarios ? t('O custo depende da equipe, dos prazos e dos salários usados; não é um preço igual para todos os países.') : t('O valor é um preço de referência: peça uma cotação real antes de aprovar.')) : t('O valor foi informado no caso.') });
  achados.push({ forte: t('{p} do custo é operação e custo de utilidades.', { p: pct(d.recorrentePct) }), texto: t('Média de {v} por mês no período; operação com prazo determinado não se repete depois do plano.', { v: f(d.mensal) }) });
  const sal = d.tornado.find(r => r.id === 'salarios');
  if (sal) achados.push({ forte: t('Os salários mexem no total.'), texto: t('Uma alta de 10% nos salários soma {v} ao total.', { v: f(sal.alto) }) });

  const decisoes = d.acoes.filter(a => a.alta).slice(0, 3).map(a => ({ texto: a.texto, efeito: efeito(d, a) }));
  const recomendacao = decisoes.length ? decisoes.map(x => x.texto).join('. ') + '.' : mancheteDecisao(d, f);

  // ações agrupadas por quando precisam acontecer, na ordem em que aparecem
  const gruposAcoes: RelGrupoAcoes[] = [];
  for (const a of d.acoes) {
    let g = gruposAcoes.find(x => x.quando === a.quando);
    if (!g) { g = { quando: a.quando, acoes: [], altas: 0 }; gruposAcoes.push(g); }
    g.acoes.push({ ...a, porque: efeito(d, a) }); if (a.alta) g.altas++;
  }

  const escala = sums.find(x => x.f === 'letramento')?.s.blocos.find(b => b.base)?.base || null;
  const riscos = sums.map(({ f: fr, s: sm }) => ({ titulo: fs.length > 1 ? nomeFrente(fr) : '', itens: sm.riscos }));

  return { frentes: fs, titulo: tituloPlano(fs), local, moeda: d.moeda, meses: d.meses, d, manchete: mancheteDecisao(d, f), recomendacao, achados, decisoes,
    desafios, categorias, adicionais, periodos: periodosFinal, porTipo, itens, escala, riscos, gruposAcoes };
}
