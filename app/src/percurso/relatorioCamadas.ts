// v022.1 (relatórios Modelos 5 e 6): o plano em camadas, na ordem das telas da ferramenta (contexto, prioridades,
// desafios, categorias e opções, fases, custos adicionais e o plano). Só reorganiza o que os motores já calculam
// (summaryFrente, relatorioDe e casoNegocioDe); nenhum número é recalculado aqui.
import { t } from './textos';
import { summaryFrente, type LinhaSum, type BaseSum } from './summary';
import { taxaV16, orcamentoV16 } from './orcamentoV016';
import { valorParametroLit, PARAM_LIT, estudantesLit, escolasLit, professoresPais } from './letramentoV23';
import { PRIORIDADES, nomePais, paisDoCaso } from '../domain';
import type { FonteConta } from './custosV017';
import type { Relatorio } from './relatorio';
import type { CasoNegocio, CnLote, CnMarco } from './casoNegocio';
import type { FrenteDecisao } from './decisao';
import type { Estado14 } from '../store/tipos';

type Estado = Estado14 & { moeda?: { cod: string } };
export interface CmEscala { rotulo: string; valor: number; origem: string }
export interface CmCategoria {
  frente: FrenteDecisao; desafio: string; n: string; nome: string; equipe: boolean;
  linhas: LinhaSum[]; tot: { k: number; x: number; u: number; total: number }; pct: number;
  objetivo: string; meta: string; lote?: CnLote; marco?: CnMarco; referencias: number; refValor: number;
}
export interface CmPrioridade { frente: FrenteDecisao; nome: string; desc: string; valor: number; pct: number }
export interface Camadas {
  rede: string; pais: string; moeda: string; cambio: number | null; meses: number;
  escala: CmEscala[]; prioridades: CmPrioridade[]; categorias: CmCategoria[];
  bases: { frente: FrenteDecisao; desafio: string; base: BaseSum }[];
  fontes: FonteConta[]; notas: string[];
  fases: { frente: FrenteDecisao; nome: string; meses: number; alcance: number; valor: number }[];
}

export function camadasDe(s: Estado, r: Relatorio, c: CasoNegocio): Camadas {
  const tot = r.d.total || 1;
  const pais = (s as any).caso?.pais ? nomePais(paisDoCaso((s as any).caso)) : '';
  const escala: CmEscala[] = [];
  if (r.frentes.includes('letramento')) {
    const p = valorParametroLit(s as any, PARAM_LIT.professores), e = estudantesLit(s as any), sc = escolasLit(s as any);
    if (p.v) escala.push({ rotulo: t('Professores'), valor: p.v, origem: p.informado ? t('informado no caso') : t(professoresPais(s as any).origem) });
    escala.push({ rotulo: t('Estudantes'), valor: e.v, origem: t(e.origem) });
    escala.push({ rotulo: t('Escolas'), valor: sc.v, origem: t(sc.origem) });
  }
  const prioridades: CmPrioridade[] = r.frentes.map(fr => {
    const p = (PRIORIDADES as any[]).find(x => x.id === (fr === 'governanca' ? 'governar' : 'sobre'));
    const v = r.desafios.filter(d => d.frente === fr).reduce((n, d) => n + d.total, 0);
    return { frente: fr, nome: t(p?.nome || ''), desc: t(p?.desc || ''), valor: v, pct: v / tot };
  });
  const categorias: CmCategoria[] = [], bases: Camadas['bases'] = [], fontes: FonteConta[] = [], notas: string[] = [];
  for (const fr of r.frentes) {
    const sm = summaryFrente(s as any, fr);
    for (const f of sm.fontes) if (!fontes.some(x => x.titulo === f.titulo)) fontes.push(f);
    for (const n of sm.notaFontes) if (!notas.includes(n)) notas.push(n);
    for (const b of sm.blocos) {
      for (const tb of b.tabelas) {
        const rc = r.categorias.find(x => x.frente === fr && x.n === tb.n);
        const ob = c.desafios.find(d => d.frente === fr && d.objetivos.some(o => o.n === tb.n))?.objetivos.find(o => o.n === tb.n);
        const linhas = tb.linhas.filter(l => !l.naoAplica);
        const refs = linhas.filter(l => l.status === 'referencia');
        categorias.push({ frente: fr, desafio: rc?.desafio || b.titulo || '', n: tb.n, nome: tb.nome, equipe: tb.layout === 'equipe', linhas, tot: tb.tot, pct: tb.tot.total / tot,
          objetivo: ob?.texto || '', meta: ob?.meta || '', lote: c.lotes.find(l => l.frente === fr && l.n === tb.n), marco: c.marcos.find(m => m.frente === fr && m.n === tb.n),
          referencias: refs.length, refValor: refs.reduce((a, l) => a + (l.v?.total || 0), 0) });
      }
      if (b.base) bases.push({ frente: fr, desafio: b.titulo || '', base: b.base });
    }
  }
  const fases = r.frentes.flatMap(fr => orcamentoV16(s, fr).fases.filter(x => x.id !== 'total' && x.meses > 0)
    .map(x => ({ frente: fr, nome: x.nome, meses: x.meses, alcance: x.alcance, valor: (x.informado || 0) + (x.estimado || 0) })));
  return { rede: String((s as any).ctx?.local || '').trim(), pais, moeda: r.moeda, cambio: taxaV16(r.moeda, s as any), meses: r.meses,
    escala, prioridades, categorias, bases, fontes, notas, fases };
}
