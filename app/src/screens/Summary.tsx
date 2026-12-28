// v022.1: página "Summary" do Figma (nó 186-369), o resumo executivo de cada plano. A página do plano (#/plano) abre
// aqui; o conteúdo de antes (quadro do investimento, tabelas por fase, memória, respostas que faltam e os três PDFs)
// fica em "Detalhamento completo" (#/plano/detalhe). Quatro percursos: governança e Educando sobre a IA (mesmo motor),
// Educando com e sem IA (as duas alternativas lado a lado) e o plano combinado (total do programa e uma seção por
// prioridade). Os números vêm de percurso/summary.ts, que só reorganiza o que os motores calculam.
import { useState, createContext, useContext, type ReactNode } from 'react';
import { useCaso, telasAtivas, telaRespondida, type CasoStore } from '../store';
import { t } from '../percurso/textos';
import { href } from '../percurso/rota';
import { temDecisao } from '../percurso/decisao';
import { formatarMoedaEst } from '../percurso/estimativasOrcamento';
import { summaryFrente, summaryEducacao, somaValores, maioresDe, type Destaque, type Summary, type TabelaSum, type BlocoSum, type LinhaSum, type Valores, type AltSum } from '../percurso/summary';
import { proximoV16, orcamentoV16 } from '../percurso/orcamentoV016';
import { prioridadesNoCombinado, percursoCombinado, nomePais, paisDoCaso } from '../domain';
import { moedaCurta } from './CartaoCusto';
import { EquivalenteUSD } from './EquivalenteUSD';
import './summary.css';

const pctDe = (v: number, total: number) => total > 0 ? Math.round(v / total * 100) + '%' : '—';
const subir = (e: React.MouseEvent) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); };

/** Título, sobretítulo, link para o detalhamento e o PDF do resumo (só onde ele existe). */
/** v022.1: dentro do detalhamento, o resumo técnico aparece sem o topo (título, PDF e link para o próprio detalhamento). */
const EmDetalhe = createContext(false);
export function Topo({ titulo, lead, s, pdf }: { titulo: string; lead: string; s: CasoStore; pdf: boolean }) {
  const emDetalhe = useContext(EmDetalhe);
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  const baixar = async () => {
    setOcupado(true); setErro('');
    try { const m = await import('../plano/pdf_v016'); const doc: any = await m.gerarPDFFrenteV16(s.estado(), { frente: 'governanca', tipo: 'brief' }); doc.save(m.nomeArquivoV16('brief', 'Governança')); }
    catch (e) { console.error(e); setErro(t('Não foi possível gerar o PDF.')); }
    finally { setOcupado(false); }
  };
  if (emDetalhe) return null;
  return <header className="sm-topo">
    <div className="sm-topo-titulo">
      <h1 id="sm-topo">{titulo}</h1>
      <p className="sm-sobre">{t('Resumo executivo')}{lead ? <span className="sm-lead"> · {lead}</span> : null}</p>
    </div>
    <div className="sm-topo-acoes">
      {pdf ? <button type="button" className="sm-botao" disabled={ocupado} onClick={() => void baixar()}>{ocupado ? t('Gerando o PDF…') : t('Baixar o resumo (PDF)')}</button> : null}
      <a className="sm-link" href={href.plano('detalhe')}>{t('Detalhamento completo')} <span aria-hidden="true">→</span></a>
      {temDecisao(s.ctx) ? <p className="sm-relatorios">{t('Relatório em páginas')}: {(['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7'] as const).map((v, i) => <span key={v}>{i ? ' · ' : ''}<a href={href.plano(('relatorio-' + v) as any)}>{t('Modelo {n}', { n: v.slice(1) })}</a></span>)}</p> : null}
      {temDecisao(s.ctx) && (s.ctx.prioridades || []).includes('governar') ? <p className="sm-relatorios">{t('Relatório de governança (Modelo 7)')}: <a href="#/m7/contexto">{t('completar as etapas 4 a 7 (entregas, execução, recursos e revisão)')}</a></p> : null}
      {erro ? <p role="alert" className="sm-erro">{erro}</p> : null}
    </div>
  </header>;
}

/** O custo conhecido em número grande, o período e a barra informado × estimado. */
function Conhecido({ a, moeda, rotulo, selo }: { a: AltSum; moeda: string; rotulo: string; selo?: string }) {
  const tot = a.informado + a.estimado, pInf = tot > 0 ? a.informado / tot * 100 : 0;
  return <div className="sm-conhecido">
    <div className="sm-conhecido-cab"><span className="sm-rotulo">{rotulo}</span>{selo ? <span className="sm-selo">{selo}</span> : null}</div>
    <p className="sm-numero">{formatarMoedaEst(a.total, moeda)}</p>
    <div className="sm-barra" role="img" aria-label={t('Informado {a} · estimado {b}', { a: formatarMoedaEst(a.informado, moeda), b: formatarMoedaEst(a.estimado, moeda) })}>
      <span className="sm-barra-inf" style={{ inlineSize: pInf + '%' }} /><span className="sm-barra-est" style={{ inlineSize: (100 - pInf) + '%' }} />
    </div>
    <div className="sm-barra-leg"><span><i className="sm-ponto sm-ponto--inf" />{t('Informado')} <b>{formatarMoedaEst(a.informado, moeda)}</b></span>
      <span><i className="sm-ponto sm-ponto--est" />{t('Estimado')} <b>{formatarMoedaEst(a.estimado, moeda)}</b></span></div>
  </div>;
}
/** Teste com leigos: o que "informado" e "estimado" querem dizer. */
const LegendaEstimado = ({ a }: { a: AltSum }) => a.estimado > 0
  ? <p className="sm-nota">{a.informado > 0 ? t('Informado: valores que a equipe digitou no caso. Estimado: valores de referência da ferramenta, a confirmar com orçamentos reais.') : t('Todos os valores são estimativas de referência da ferramenta, a confirmar com orçamentos reais.')}</p> : null;
/** Teste com leigos: a parte do total que se repete todo ano. */
function Recorrente({ v }: { v: Valores }) {
  const p = v.total > 0 ? Math.round((v.x + v.u) / v.total * 100) : 0;
  return v.total > 0 ? <p className="sm-recorrente">{t('{p}% do total é operação e custo de utilidades: despesas que se repetem e precisam estar no orçamento corrente, não só no investimento inicial.', { p })}</p> : null;
}
/** Teste com leigos: onde está a maior parte do custo (ou da diferença entre com IA e sem IA). */
function Destaques({ titulo, itens, moeda, rotuloPct }: { titulo: string; itens: Destaque[]; moeda: string; rotuloPct: string }) {
  if (!itens.length) return null;
  return <section className="sm-destaques" aria-labelledby={'sm-d-' + titulo.length}><h2 className="sm-destaques-titulo" id={'sm-d-' + titulo.length}>{titulo}</h2>
    <ol>{itens.map(d => <li key={d.nome + d.onde}><span className="sm-destaque-nome">{d.nome}<span className="sm-destaque-onde">{d.onde}</span></span>
      <span className="sm-destaque-val">{formatarMoedaEst(d.valor, moeda)}<span className="sm-destaque-pct">{Math.round(d.pct * 100)}% {rotuloPct}</span></span></li>)}</ol></section>;
}
function PorDesafio({ sum }: { sum: Summary }) {
  if (!sum.porDesafio?.length) return null;
  const f = (v: number) => formatarMoedaEst(v, sum.moeda);
  return <section className="sm-bloco" aria-labelledby="sm-por-desafio"><h2 className="sm-cat-titulo" id="sm-por-desafio">{t('Custo por desafio')}</h2>
    <div className="sm-tabela-caixa"><table className="sm-tabela sm-tabela--prio"><thead><tr><th scope="col">{t('Desafio')}</th><th scope="col" className="sm-num">{t('Com IA')}</th><th scope="col" className="sm-num">{t('Sem IA')}</th><th scope="col" className="sm-num">{t('Diferença')}</th></tr></thead>
      <tbody>{sum.porDesafio.map(d => <tr key={d.id}><th scope="row"><a href={'#sm-b-educacao' + d.id}>{d.nome}</a></th><td className="sm-num" data-l={t('Com IA')}>{f(d.com)}</td><td className="sm-num" data-l={t('Sem IA')}>{f(d.sem)}</td><td className="sm-num" data-l={t('Diferença')}>{(d.com - d.sem >= 0 ? '+' : '−') + f(Math.abs(d.com - d.sem))}</td></tr>)}</tbody></table></div>
  </section>;
}

/** Os quatro cartões: investimento, operação, custo de utilidades e total (na educação, com IA em destaque e sem IA embaixo). */
function Cartoes({ com, sem, moeda, meses }: { com: Valores; sem?: Valores; moeda: string; meses: number }) {
  const itens: [string, keyof Valores][] = [[t('Investimento (CapEx)'), 'k'], [t('Operação (OpEx)'), 'x'], [t('Custo de utilidades'), 'u'], [t('Total'), 'total']];
  return <ul className="sm-cartoes">{itens.map(([r, k]) => <li key={k} className={k === 'total' ? 'sm-cartao sm-cartao--total' : 'sm-cartao'}>
    <span className="sm-cartao-rot">{r}</span>
    <span className="sm-cartao-val">{moedaCurta(com[k], moeda)}</span>
    <span className="sm-cartao-pct">{k === 'total' ? t('{n} meses', { n: meses }) : pctDe(com[k], com.total)}</span>
    {sem ? <span className="sm-cartao-sem">{t('Sem IA')}: {moedaCurta(sem[k], moeda)}{k === 'total' ? '' : ' · ' + pctDe(sem[k], sem.total)}</span> : null}
  </li>)}</ul>;
}

const val = (v: number | null | undefined, moeda: string) => v === null || v === undefined ? '—' : formatarMoedaEst(v, moeda);
const Cab = ({ a, b }: { a: string; b?: string }) => <>{a}{b ? <span className="sm-th-sub">{b}</span> : null}</>;
function Comps({ l }: { l: LinhaSum }) {
  return <ul className="sm-comps">{l.comps.map((c, i) => <li key={i}>{c.rotulo}{c.valor ? <> · <span className="sm-num">{c.valor}</span></> : null}</li>)}</ul>;
}
/** Uma tabela de categoria: layout de equipe (pessoas, FTE, meses) ou de componentes; na educação, oito colunas. */
function Tabela({ tb, moeda, edu, rotuloTotal, notaTotal }: { tb: TabelaSum; moeda: string; edu: boolean; rotuloTotal?: string; notaTotal?: string }) {
  const eq = tb.layout === 'equipe';
  const cols = (v: Valores | null | undefined, est: boolean, falta: boolean, pre = '') => falta
    ? [0, 1, 2, 3].map(i => <td key={pre + i} data-l={pre + [t('CapEx'), t('OpEx'), t('Utilidades'), t('Total')][i]} className={'sm-num sm-falta' + (i === 3 ? ' sm-col-total' : '')}>{t('Falta valor')}</td>)
    : (['k', 'x', 'u', 'total'] as const).map((k, i) => <td key={pre + k} data-l={pre + [t('CapEx'), t('OpEx'), t('Utilidades'), t('Total')][i]} className={'sm-num' + (k === 'total' ? ' sm-col-total' : '') + (est ? ' sm-est' : '')}>{val(v ? v[k] : null, moeda)}</td>);
  const cabVal = (pre = '') => <><th scope="col" className="sm-num" data-g={pre}><Cab a="CapEx" b={t('investimento')} /></th><th scope="col" className="sm-num"><Cab a="OpEx" b={t('operação')} /></th>
    <th scope="col" className="sm-num"><Cab a={t('Utilidades')} b={t('consumo medido')} /></th><th scope="col" className="sm-num"><Cab a={t('Total')} /></th></>;
  return <div className="sm-tabela-caixa">
    <table className={'sm-tabela' + (edu ? ' sm-tabela--edu' : '') + (eq ? ' sm-tabela--eq' : ' sm-tabela--comps')}>
      <colgroup>{(eq ? ['34%', '7%', '6%', '7%', '10%', '12%', '12%', '12%'] : edu ? ['24%', '9.5%', '9.5%', '9.5%', '9.5%', '9.5%', '9.5%', '9.5%', '9.5%'] : ['20%', '28%', '12%', '13%', '13%', '14%']).map((w, i) => <col key={i} style={{ inlineSize: w }} />)}</colgroup>
      <thead>
        {edu ? <tr className="sm-grupos"><th /><th colSpan={4} scope="colgroup">{t('Com IA')}</th><th colSpan={4} scope="colgroup">{t('Sem IA')}</th></tr> : null}
        <tr><th scope="col">{edu ? <Cab a={t('Opção')} b={t('e componentes do custo')} /> : t('Opção')}</th>
          {eq ? <><th scope="col" className="sm-num"><Cab a={t('Equipe')} b={t('pessoas')} /></th><th scope="col" className="sm-num">FTE</th><th scope="col" className="sm-num">{t('Meses')}</th></> : edu ? null : <th scope="col">{t('Componentes do custo')}</th>}
          {cabVal()}{edu ? cabVal('s') : null}
        </tr>
      </thead>
      <tbody>{tb.linhas.map(l => <tr key={l.id} className={l.status === 'falta' ? 'sm-linha--falta' : undefined}>
        <th scope="row">{l.nome}{edu && l.comps.length ? <Comps l={l} /> : null}</th>
        {eq ? <><td className="sm-num" data-l={t('Equipe')}>{l.equipe?.pessoas ?? '—'}</td><td className="sm-num" data-l="FTE">{l.equipe ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(l.equipe.fte) : '—'}</td><td className="sm-num" data-l={t('Meses')}>{l.equipe?.meses ?? '—'}</td></>
          : edu ? null : <td data-l={t('Componentes do custo')}>{l.comps.length ? <Comps l={l} /> : '—'}</td>}
        {cols(l.v, l.status === 'referencia', l.status === 'falta', edu ? t('Com IA') + ' · ' : '')}
        {edu ? (l.vSem === null ? [0, 1, 2, 3].map(i => <td key={'n' + i} className="sm-num sm-nao" data-l={t('Sem IA') + ' · ' + [t('CapEx'), t('OpEx'), t('Utilidades'), t('Total')][i]}>—</td>) : cols(l.vSem, true, false, t('Sem IA') + ' · ')) : null}
      </tr>)}</tbody>
      <tfoot><tr><th scope="row">{rotuloTotal || t('Total da categoria')}{edu && notaTotal ? <span className="sm-tot-sub">{notaTotal}</span> : null}</th>
        {eq ? <><td className="sm-num">—</td><td className="sm-num">—</td><td className="sm-num">—</td></> : edu ? null : <td className="sm-tot-nota">{notaTotal || '—'}</td>}
        {cols(tb.tot, false, false, edu ? t('Com IA') + ' · ' : '')}{edu && tb.totSem ? cols(tb.totSem, false, false, t('Sem IA') + ' · ') : null}
      </tr></tfoot>
    </table>
  </div>;
}
function Base({ b }: { b: NonNullable<BlocoSum['base']> }) {
  return <aside className="sm-base"><p className="sm-base-titulo">{b.titulo}</p>
    <dl>{b.itens.map(i => <div key={i.rotulo}><dt>{i.rotulo}</dt><dd>{i.valor}</dd></div>)}</dl>
    {b.nota ? <p className="sm-base-nota">{b.nota}</p> : null}</aside>;
}
/** As tabelas de um plano (uma por categoria), as bases e os custos adicionais. */
function Detalhes({ sum, nivel = 2 }: { sum: Summary; nivel?: 2 | 3 }) {
  const H = (nivel === 2 ? 'h2' : 'h3') as 'h2', Hb = (nivel === 2 ? 'h3' : 'h4') as 'h3';
  const ad = sum.adicionais;
  return <>
    {sum.blocos.map(b => <section key={b.id} className="sm-bloco" aria-labelledby={'sm-b-' + sum.frente + b.id}>
      {b.titulo ? <><H className="sm-bloco-titulo" id={'sm-b-' + sum.frente + b.id}>{b.titulo}</H>{b.subtitulo ? <p className="sm-bloco-sub">{b.subtitulo}</p> : null}</> : <span id={'sm-b-' + sum.frente + b.id} hidden />}
      {b.base && (b.baseAntes || sum.educacao) ? <Base b={b.base} /> : null}
      {b.tabelas.map(tb => <div key={tb.id} className="sm-cat"><Hb className="sm-cat-titulo">{tb.n ? tb.n + ' ' : ''}{tb.nome}</Hb>
        <Tabela tb={tb} moeda={sum.moeda} edu={sum.educacao} notaTotal={tb.faltam ? t('Sem os itens que ainda não têm valor') : undefined} /></div>)}
      {b.base && !b.baseAntes && !sum.educacao ? <Base b={b.base} /> : null}
    </section>)}
    {ad ? <section className="sm-bloco" aria-labelledby={'sm-ad-' + sum.frente}>
      <H className="sm-cat-titulo sm-cat-titulo--ad" id={'sm-ad-' + sum.frente}>{ad.nome}</H>
      <Tabela tb={ad} moeda={sum.moeda} edu={sum.educacao} rotuloTotal={t('Total conhecido da categoria')} notaTotal={ad.faltam ? t('Sem os itens que ainda não têm valor') : t('Todos os itens com valor')} />
    </section> : null}
  </>;
}
/** "Custo conhecido em todas as categorias": o total, o que ele deixa de fora e o desembolso novo. */
function Fecho({ linhas, moeda }: { linhas: { rotulo: string; nota: string; v: Valores; desembolso?: number }[]; moeda: string }) {
  return <section className="sm-bloco" aria-labelledby="sm-fecho"><h2 className="sm-cat-titulo" id="sm-fecho">{t('Custo conhecido em todas as categorias')}</h2>
    <div className="sm-tabela-caixa"><table className="sm-tabela sm-tabela--fecho"><thead><tr><th scope="col">{t('Escopo')}</th><th scope="col">{t('Completude')}</th>
      <th scope="col" className="sm-num"><Cab a="CapEx" b={t('investimento')} /></th><th scope="col" className="sm-num"><Cab a="OpEx" b={t('operação')} /></th><th scope="col" className="sm-num"><Cab a={t('Utilidades')} b={t('consumo medido')} /></th><th scope="col" className="sm-num"><Cab a={t('Total')} /></th></tr></thead>
      <tbody>{linhas.map(l => <tr key={l.rotulo} className="sm-fecho-linha"><th scope="row">{l.rotulo}</th><td data-l={t('Completude')}>{l.nota}{l.desembolso !== undefined && Math.abs(l.desembolso - l.v.total) > 0.5 ? <span className="sm-fecho-des">{t('Desembolso novo')}: {formatarMoedaEst(l.desembolso, moeda)}</span> : null}</td>
        {(['k', 'x', 'u', 'total'] as const).map((k, i) => <td key={k} className="sm-num" data-l={[t('CapEx'), t('OpEx'), t('Utilidades'), t('Total')][i]}>{formatarMoedaEst(l.v[k], moeda)}</td>)}</tr>)}</tbody></table></div>
  </section>;
}
function Riscos({ grupos }: { grupos: { titulo?: string; itens: string[] }[] }) {
  return <section className="sm-bloco" aria-labelledby="sm-riscos"><h2 className="sm-cat-titulo" id="sm-riscos">{t('Riscos e condições')}</h2>
    {grupos.map((g, i) => <div key={i}>{g.titulo ? <h3 className="sm-riscos-grupo">{g.titulo}</h3> : null}<ul className="sm-riscos">{g.itens.map(r => <li key={r}>{r}</li>)}</ul></div>)}</section>;
}
function Fontes({ sums }: { sums: Summary[] }) {
  const vistas = new Map<string, { titulo: string; url: string }>();
  for (const s of sums) for (const f of s.fontes) if (f.url && !vistas.has(f.url)) vistas.set(f.url, f as any);
  const notas = [...new Set(sums.flatMap(s => s.notaFontes))], edu = sums.some(s => s.educacao), outra = sums.some(s => !s.educacao);
  return <details className="sm-fontes"><summary>{t('Fontes dos valores')}</summary>
    <ul>{[...vistas.values()].map(f => <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer">{t(f.titulo)}</a></li>)}
      {notas.map(n => <li key={n}>{n}</li>)}
      {outra ? <li><a href={href.metodologia()}>{t('Como o custo é calculado')}</a></li> : null}
      {edu ? <li><a href={href.metodologiaEd()}>{t('Metodologia da educação')}</a></li> : null}</ul></details>;
}
export function Faltam({ s }: { s: CasoStore }) {
  const n = telasAtivas(s).filter(q => !telaRespondida(s, q)).length;
  return n ? <p className="sm-aviso" role="note">{n === 1 ? t('1 resposta ainda falta no caso.') : t('{n} respostas ainda faltam no caso.', { n })} <a href={href.plano('detalhe')}>{t('Ver quais')}</a></p> : null;
}
export const Voltar = () => <p className="sm-voltar"><a href="#sm-topo" onClick={subir}><span aria-hidden="true">↑</span> {t('Voltar ao topo')}</a></p>;

const notaCompleta = (faltam: number) => faltam ? (faltam === 1 ? t('Sem 1 item que ainda não tem valor') : t('Sem {n} itens que ainda não têm valor', { n: faltam })) : t('Completo: todas as opções escolhidas têm valor');
// a instituição (campo do lugar) e o país; o texto automático de "olhando" não é nome de instituição
export const leadDe = (s: CasoStore) => [String(s.ctx.local || '').trim(), s.caso?.pais ? nomePais(paisDoCaso(s.caso)) : ''].filter(Boolean).join(' · ');

/** Resumo de um plano só (governança, letramento ou educação). */
function SummaryUm({ s, sum }: { s: CasoStore; sum: Summary }) {
  const proximo = sum.educacao ? '' : proximoV16(orcamentoV16(s as any, sum.frente));
  // v022.1 (pedido do Emanuel): governança e letramento seguem o Summary v1 do Figma (nó 186:369), sem os acréscimos do teste com leigos
  const v1 = !sum.educacao;
  return <article className={'sm' + (sum.educacao ? ' sm--edu' : '')}>
    <Topo titulo={sum.titulo} lead={leadDe(s)} s={s} pdf={sum.pdf} />
    <Faltam s={s} />
    {sum.educacao && sum.sem ? <div className="sm-duas">
      <Conhecido a={sum.com} moeda={sum.moeda} rotulo={t('Com IA')} selo={t('Ao longo de {n} meses', { n: sum.meses })} />
      <Conhecido a={sum.sem} moeda={sum.moeda} rotulo={t('Sem IA')} />
    </div> : <Conhecido a={sum.com} moeda={sum.moeda} rotulo={t('Custo conhecido até agora')} selo={t('Ao longo de {n} meses', { n: sum.meses })} />}
    {v1 ? null : <LegendaEstimado a={sum.com} />}
    {sum.educacao && sum.sem ? <p className="sm-dif">{sum.com.total >= sum.sem.total ? t('A alternativa com IA custa {v} a mais em {m} meses.', { v: formatarMoedaEst(sum.com.total - sum.sem.total, sum.moeda), m: sum.meses }) : t('A alternativa com IA custa {v} a menos em {m} meses.', { v: formatarMoedaEst(sum.sem.total - sum.com.total, sum.moeda), m: sum.meses })}</p> : null}
    {proximo && !v1 ? <p className="sm-proximo">{proximo}</p> : null}
    {v1 ? null : <EquivalenteUSD total={sum.com.total} moeda={sum.moeda} rotulo={sum.educacao ? t('Com IA') : t('Total')} />}
    <p className="sm-frase">{t('O custo se divide em três tipos, que pedem decisões de orçamento diferentes:')}</p>
    <Cartoes com={sum.com.tipos} sem={sum.sem?.tipos} moeda={sum.moeda} meses={sum.meses} />
    {v1 ? null : <Recorrente v={sum.com.tipos} />}
    {sum.educacao ? <Destaques titulo={t('O que explica a diferença entre com IA e sem IA')} itens={sum.diferencas || []} moeda={sum.moeda} rotuloPct={t('da diferença')} />
      : v1 ? null : <Destaques titulo={t('Onde está a maior parte do custo')} itens={sum.maiores} moeda={sum.moeda} rotuloPct={t('do total')} />}
    <PorDesafio sum={sum} />
    <p className="sm-kicker">{t('Custo e entrega por categoria')}</p>
    <Detalhes sum={sum} />
    <Fecho moeda={sum.moeda} linhas={sum.educacao && sum.sem ? [
      { rotulo: t('Com IA'), nota: notaCompleta(0), v: sum.com.tipos, desembolso: sum.com.desembolso },
      { rotulo: t('Sem IA'), nota: notaCompleta(0), v: sum.sem.tipos, desembolso: sum.sem.desembolso }]
      : [{ rotulo: t('Custo conhecido'), nota: notaCompleta(sum.faltam), v: sum.com.tipos, desembolso: sum.com.desembolso }]} />
    <Riscos grupos={[{ itens: sum.riscos }]} />
    <Fontes sums={[sum]} />
    <Voltar />
  </article>;
}

/** Plano combinado: total do programa, custo por prioridade e uma seção por prioridade. */
function SummaryPrograma({ s }: { s: CasoStore }) {
  const pr = prioridadesNoCombinado(s.ctx);
  const partes: { id: string; nome: string; sum: Summary }[] = [];
  if (pr.includes('governar')) partes.push({ id: 'governanca', nome: t('Governança'), sum: summaryFrente(s, 'governanca') });
  if (pr.includes('sobre')) partes.push({ id: 'letramento', nome: t('Educando sobre a IA'), sum: summaryFrente(s, 'letramento') });
  if (pr.includes('com')) partes.push({ id: 'educacao', nome: t('Educação com e sem IA'), sum: summaryEducacao(s) });
  const moeda = partes[0]?.sum.moeda || 'USD', meses = Math.max(0, ...partes.map(p => p.sum.meses));
  const temEd = partes.some(p => p.sum.educacao);
  const soma = (a: 'com' | 'sem'): AltSum => {
    const xs = partes.map(p => a === 'sem' && p.sum.sem ? p.sum.sem : p.sum.com);
    return { informado: xs.reduce((n, x) => n + x.informado, 0), estimado: xs.reduce((n, x) => n + x.estimado, 0), total: xs.reduce((n, x) => n + x.total, 0), tipos: somaValores(xs.map(x => x.tipos)), desembolso: xs.reduce((n, x) => n + x.desembolso, 0) };
  };
  const com = soma('com'), sem = temEd ? soma('sem') : undefined, faltam = partes.reduce((n, p) => n + p.sum.faltam, 0);
  const titulo = t('Plano do programa: {p}', { p: partes.map(p => p.nome).join(' · ') });
  const temGov = partes.some(p => p.id === 'governanca');
  return <article className={'sm' + (temEd ? ' sm--edu' : '')}>
    <Topo titulo={titulo} lead={leadDe(s)} s={s} pdf={temGov} />
    <Faltam s={s} />
    {sem ? <div className="sm-duas">
      <Conhecido a={com} moeda={moeda} rotulo={t('Programa com IA na educação')} selo={t('Até {n} meses', { n: meses })} />
      <Conhecido a={sem} moeda={moeda} rotulo={t('Programa sem IA na educação')} />
    </div> : <Conhecido a={com} moeda={moeda} rotulo={t('Custo conhecido do programa')} selo={t('Até {n} meses', { n: meses })} />}
    {temEd ? <EquivalenteUSD total={com.total} moeda={moeda} rotulo={t('Total')} /> : null}
    <p className="sm-frase">{t('O custo se divide em três tipos, que pedem decisões de orçamento diferentes:')}</p>
    {temEd ? <LegendaEstimado a={com} /> : null}
    <Cartoes com={com.tipos} sem={sem?.tipos} moeda={moeda} meses={meses} />
    {temEd ? <><Recorrente v={com.tipos} />
    <Destaques titulo={t('Onde está a maior parte do custo')} itens={maioresDe(partes.flatMap(p => p.sum.blocos.map(b => ({ ...b, titulo: [p.nome, b.titulo].filter(Boolean).join(' · ') }))), com.total)} moeda={moeda} rotuloPct={t('do total')} /></> : null}
    {temEd ? <section className="sm-bloco" aria-labelledby="sm-prio"><h2 className="sm-cat-titulo" id="sm-prio">{t('Custo por prioridade')}</h2>
      <div className="sm-tabela-caixa"><table className="sm-tabela sm-tabela--prio"><thead><tr><th scope="col">{t('Prioridade')}</th><th scope="col" className="sm-num">{t('Meses')}</th>
        <th scope="col" className="sm-num"><Cab a="CapEx" b={t('investimento')} /></th><th scope="col" className="sm-num"><Cab a="OpEx" b={t('operação')} /></th><th scope="col" className="sm-num"><Cab a={t('Utilidades')} b={t('consumo medido')} /></th><th scope="col" className="sm-num"><Cab a={t('Total')} /></th></tr></thead>
        <tbody>{partes.flatMap(p => (p.sum.educacao && p.sum.sem ? [[p.nome + ' · ' + t('com IA'), p.sum.com], [p.nome + ' · ' + t('sem IA'), p.sum.sem]] as [string, AltSum][] : [[p.nome, p.sum.com]] as [string, AltSum][]).map(([n, a]) =>
          <tr key={n}><th scope="row"><a href={'#sm-p-' + p.id}>{n}</a></th><td className="sm-num" data-l={t('Meses')}>{p.sum.meses}</td>{(['k', 'x', 'u', 'total'] as const).map((k, i) => <td key={k} className="sm-num" data-l={[t('CapEx'), t('OpEx'), t('Utilidades'), t('Total')][i]}>{formatarMoedaEst(a.tipos[k], moeda)}</td>)}</tr>))}</tbody></table></div>
      {temEd ? <p className="sm-nota">{t('A governança e o letramento entram iguais nas duas alternativas; a diferença entre elas é a da educação com IA e sem IA.')}</p> : null}
    </section> : null}
    {partes.map(p => <section key={p.id} className="sm-parte" id={'sm-p-' + p.id} aria-labelledby={'sm-pt-' + p.id}>
      <h2 className="sm-parte-titulo" id={'sm-pt-' + p.id}>{p.nome}</h2>
      <p className="sm-bloco-sub">{p.sum.educacao && p.sum.sem ? t('Com IA {a} · sem IA {b}', { a: formatarMoedaEst(p.sum.com.total, moeda), b: formatarMoedaEst(p.sum.sem.total, moeda) }) + ' · ' + t('{n} meses', { n: p.sum.meses }) : formatarMoedaEst(p.sum.com.total, moeda) + ' · ' + t('{n} meses', { n: p.sum.meses })}</p>
      <Detalhes sum={p.sum} nivel={3} />
    </section>)}
    <Fecho moeda={moeda} linhas={sem ? [
      { rotulo: t('Programa com IA na educação'), nota: notaCompleta(faltam), v: com.tipos, desembolso: com.desembolso },
      { rotulo: t('Programa sem IA na educação'), nota: notaCompleta(faltam), v: sem.tipos, desembolso: sem.desembolso }]
      : [{ rotulo: t('Custo conhecido do programa'), nota: notaCompleta(faltam), v: com.tipos, desembolso: com.desembolso }]} />
    <Riscos grupos={partes.map(p => ({ titulo: p.nome, itens: p.sum.riscos }))} />
    <Fontes sums={partes.map(p => p.sum)} />
    <Voltar />
  </article>;
}

/** A página do plano: o resumo do percurso do caso. */
export function SummaryPlano() {
  const s = useCaso();
  if (percursoCombinado(s.ctx)) return <SummaryPrograma s={s} />;
  const pr = s.ctx.prioridades || [];
  if (pr.includes('com')) return <SummaryUm s={s} sum={summaryEducacao(s)} />;
  return <SummaryUm s={s} sum={summaryFrente(s, pr.includes('sobre') && !pr.includes('governar') ? 'letramento' : 'governanca')} />;
}

/** Cabeçalho da página "Detalhamento completo", com o caminho de volta ao resumo. */
export function DetalheTopo({ children, tecnico }: { children: ReactNode; tecnico?: boolean }) {
  return <div className="sm-detalhe">
    <p className="sm-detalhe-volta"><a href={href.plano()}><span aria-hidden="true">←</span> {t('Voltar ao resumo executivo')}</a></p>
    <p className="sm-sobre">{t('Detalhamento completo')}</p>
    {/* v022.1: o resumo técnico (tabelas por categoria) vem antes do detalhamento de antes */}
    {tecnico ? <EmDetalhe.Provider value><section className="sm-tecnico" aria-labelledby="sm-tecnico"><h2 id="sm-tecnico" className="sm-parte-titulo">{t('Resumo técnico')}</h2><SummaryPlano /></section></EmDetalhe.Provider> : null}
    {children}
  </div>;
}
