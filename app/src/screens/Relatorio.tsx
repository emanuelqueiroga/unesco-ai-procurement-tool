// v022.1: relatório do plano em páginas A4, nos três modelos da página "Summary - PDF" do Figma, para o Emanuel
// escolher um: v1 (caso de negócio, capa azul e faixas), v2 (resumo para decisão, com índice lateral) e v3 (caso de
// negócio no formato do Tesouro, parágrafos numerados). "Baixar PDF" grava o arquivo PDF direto (relatorioPdf.ts).
// Os dados vêm de percurso/relatorio.ts.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { baixarRelatorioPdf } from './relatorioPdf';
import { useCaso } from '../store';
import { t } from '../percurso/textos';
import { href } from '../percurso/rota';
import { TESTE } from '../percurso/canal';
import { relatorioDe, type Relatorio } from '../percurso/relatorio';
import { casoNegocioDe, type CasoNegocio, type Tipos } from '../percurso/casoNegocio';
import { camadasDe, type CmCategoria } from '../percurso/relatorioCamadas';
import type { FrenteDecisao } from '../percurso/decisao';
import { formatarMoedaEst } from '../percurso/estimativasOrcamento';
import { LOC } from '../domain';
import { moedaCurta } from './CartaoCusto';
import { leadDe } from './Summary';
import { LOGOS_INICIO } from './logos';
import './relatorio.css';

export type VersaoRelatorio = 'v1' | 'v2' | 'v3' | 'v4' | 'v5' | 'v6' | 'v7';
type F = (v: number) => string;
const pct = (x: number) => Math.round(x * 100) + '%';
const nAcoes = (n: number, k: number) => (n === 1 ? t('1 ação') : t('{n} ações', { n })) + ' · ' + (k === 1 ? t('1 de alta prioridade') : t('{k} de alta prioridade', { k }));
const dois = (n: number) => String(n).padStart(2, '0');
const VERSAO = TESTE || '0.0.14';
const hoje = () => { try { return new Intl.DateTimeFormat(String(LOC()), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); } catch { return new Date().toISOString().slice(0, 10); } };
const mesAno = () => { try { return new Intl.DateTimeFormat(String(LOC()), { month: 'long', year: 'numeric' }).format(new Date()); } catch { return ''; } };

const Logos = ({ claro }: { claro?: boolean }) => <span className={'rp-logos' + (claro ? ' rp-logos--caixa' : '')}>
  {LOGOS_INICIO.map(l => <img key={l.alt} src={l.src} alt={l.alt} width={l.largura} height={l.altura} />)}
</span>;

/** Barra horizontal simples (proporção de um máximo). */
const Barra = ({ v, max, forte }: { v: number; max: number; forte?: boolean }) =>
  <span className={'rp-barra' + (forte ? ' is-forte' : '')} aria-hidden="true"><span style={{ inlineSize: Math.max(1, Math.min(100, v / (max || 1) * 100)) + '%' }} /></span>;

/** Gráfico de colunas do custo por fase (ou por tipo de custo). */
function Colunas({ r, f }: { r: Relatorio; f: F }) {
  const max = Math.max(...r.periodos.map(p => p.valor), 1), top = r.periodos.reduce((a, b) => (b.valor > a.valor ? b : a), r.periodos[0]);
  return <div className="rp-colunas" role="img" aria-label={r.periodos.map(p => p.rotulo + ': ' + f(p.valor)).join('; ')}>
    {r.periodos.map(p => <div key={p.rotulo} className={'rp-coluna' + (p === top ? ' is-forte' : '')}>
      <span className="rp-coluna-val">{f(p.valor)}</span>
      <span className="rp-coluna-barra" style={{ blockSize: Math.max(2, p.valor / max * 100) + '%' }} />
      <span className="rp-coluna-rot"><b>{p.rotulo}</b>{p.sub}</span>
    </div>)}
  </div>;
}

/** Tabela custo econômico × orçamento a pedir, por fase (ou tipo). */
function TabelaCusto({ r, F: Fcheio, f }: { r: Relatorio; F: F; f: F }) {
  const d = r.d, exist = d.existentes > 0, F = r.periodos.length > 3 ? f : Fcheio;
  return <table className="rp-tabela rp-tabela--num">
    <thead><tr><th scope="col">{d.moeda}</th>{r.periodos.map(p => <th key={p.rotulo} scope="col">{p.rotulo}</th>)}<th scope="col">{t('Total')}</th></tr></thead>
    <tbody>
      <tr><th scope="row">{t('Custo econômico')}</th>{r.periodos.map(p => <td key={p.rotulo}>{F(p.valor)}</td>)}<td><b>{F(d.total)}</b></td></tr>
      <tr><th scope="row">{t('Orçamento a pedir')}</th>{r.periodos.map(p => <td key={p.rotulo}>{exist ? '—' : F(p.valor)}</td>)}<td><b>{F(d.total - d.existentes)}</b></td></tr>
    </tbody>
  </table>;
}

const notaOrcamento = (r: Relatorio, f: F) => r.d.existentes > 0
  ? t('A diferença de {v} entre o custo econômico e o orçamento é tempo de servidores que a rede já paga: um custo real, mas não um gasto novo.', { v: f(r.d.existentes) })
  : t('Todo o custo é gasto novo: o orçamento a pedir é igual ao custo econômico.');

/** As categorias mais caras; o resto numa linha só. */
function topCategorias(r: Relatorio, n: number) {
  const cats = r.categorias.slice().sort((a, b) => b.total - a.total);
  if (cats.length <= n) return r.categorias;
  const resto = cats.slice(n - 1), v = resto.reduce((x, c) => x + c.total, 0);
  return [...cats.slice(0, n - 1), { ...resto[0], n: '', nome: t('Demais {n} categorias', { n: resto.length }), total: v, pct: v / (r.d.total || 1) }];
}

/** Barras das categorias, como as "camadas" do desenho. */
function Categorias({ r, f, max: lim }: { r: Relatorio; f: F; max?: number }) {
  const cats = r.categorias.slice().sort((a, b) => b.total - a.total).slice(0, lim || 99);
  const top = cats[0]?.total || 1;
  return <ol className="rp-cats">{cats.map((c, i) => <li key={c.frente + c.n} className={i === 0 ? 'is-forte' : undefined}>
    <span className="rp-cats-n">{c.n}</span><span className="rp-cats-nome">{(r.frentes.length > 1 ? (c.frente === 'governanca' ? t('Governança') : t('Educando sobre a IA')) + ' · ' : '') + c.nome}</span>
    <Barra v={c.total} max={top} forte={i === 0} /><span className="rp-cats-val">{f(c.total)}</span><span className="rp-cats-pct">{pct(c.pct)}</span>
  </li>)}</ol>;
}

function Tornado({ r, f }: { r: Relatorio; f: F }) {
  const amp = Math.max(...r.d.tornado.map(x => Math.max(Math.abs(x.baixo), Math.abs(x.alto))), 1);
  return <ul className="rp-tornado">{r.d.tornado.map(x => <li key={x.id} className={x.destaque ? 'is-forte' : undefined}>
    <span className="rp-tornado-rot">{x.rotulo}</span><Barra v={Math.max(Math.abs(x.baixo), x.alto)} max={amp} forte={x.destaque} />
    <span className="rp-tornado-val">{x.alto > 0 ? '±' + f(x.alto) : '−' + f(Math.abs(x.baixo))}</span>
  </li>)}</ul>;
}

function Premissas({ r, classe }: { r: Relatorio; classe?: string }) {
  return <table className={'rp-tabela ' + (classe || '')}><thead><tr><th scope="col">{t('Premissa')}</th><th scope="col">{t('Hoje')}</th><th scope="col">{t('Situação')}</th></tr></thead>
    <tbody>{r.d.premissas.map(p => <tr key={p.rotulo}><th scope="row">{p.rotulo}</th><td>{p.hoje}</td><td><span className={'rp-selo' + (p.alerta ? ' is-alerta' : '')}>{p.status}</span></td></tr>)}</tbody></table>;
}

function Condicoes({ r, f, classe }: { r: Relatorio; f: F; classe?: string }) {
  return <table className={'rp-tabela ' + (classe || '')}><thead><tr><th scope="col">{t('Condição')}</th><th scope="col">{t('O que protege')}</th><th scope="col">{t('Quando')}</th></tr></thead>
    <tbody>{r.d.condicoes.map(c => <tr key={c.titulo}><th scope="row">{c.titulo}<span className="rp-sub">{c.texto}</span></th>
      <td>{c.protege !== null ? t('{v} do plano', { v: f(c.protege) }) : t('O plano todo')}</td><td>{c.quando}</td></tr>)}</tbody></table>;
}

function Adicionais({ r, f }: { r: Relatorio; f: F }) {
  const max = Math.max(...r.adicionais.map(a => a.valor || 0), 1);
  return <ul className="rp-adic">{r.adicionais.map((a, i) => <li key={a.rotulo} className={i === 0 ? 'is-forte' : undefined}>
    <span className="rp-adic-rot">{a.rotulo}{a.base.length ? <span className="rp-sub">{a.base.join(' · ')}</span> : null}</span>
    <Barra v={a.valor || 0} max={max} /><span className="rp-adic-val">{a.valor === null ? t('falta valor') : f(a.valor)}</span>
  </li>)}</ul>;
}

function Itens({ r, f, F }: { r: Relatorio; f: F; F: F }) {
  const max = Math.max(...r.itens.map(i => i.valor), 1);
  return <ul className="rp-adic">{r.itens.map((i, k) => <li key={i.rotulo} className={k === 0 ? 'is-forte' : undefined}>
    <span className="rp-adic-rot">{i.rotulo}{i.onde ? <span className="rp-sub">{i.onde}</span> : null}</span>
    <Barra v={i.valor} max={max} forte={k === 0} /><span className="rp-adic-val">{f(i.valor)}</span>
  </li>)}
    <li className="rp-adic-total"><span className="rp-adic-rot">{t('Total')}</span><Barra v={1} max={1} forte /><span className="rp-adic-val">{F(r.d.total)}</span></li>
  </ul>;
}

/** Como o total se forma: cada desafio, os custos adicionais e o total. */
function ComoForma({ r, F }: { r: Relatorio; F: F }) {
  const adic = r.adicionais.reduce((n, a) => n + (a.valor || 0), 0);
  return <table className="rp-tabela rp-tabela--num"><tbody>
    {r.desafios.map(d => <tr key={d.frente + d.nome}><th scope="row">{(r.frentes.length > 1 ? d.nomeFrente + ' · ' : '') + d.nome}</th><td>{F(d.total)}</td></tr>)}
    {adic > 0 ? <tr><th scope="row">{t('Viagens, overhead e taxa administrativa')}</th><td>{F(adic)}</td></tr> : null}
    <tr className="rp-linha-total"><th scope="row">{t('Custo do plano')}</th><td>{F(r.d.total)}</td></tr>
  </tbody></table>;
}

/** Etapas do plano: antes de contratar, as fases e a revisão no fim. */
function etapas(r: Relatorio, f: F) {
  const fases = r.porTipo ? [{ rotulo: t('Plano completo'), sub: t('{n} meses', { n: r.meses }) + ' · ' + f(r.d.total) }]
    : r.periodos.map(p => ({ rotulo: p.rotulo, sub: p.sub + ' · ' + f(p.valor) }));
  const antes = r.d.acoes.filter(a => /antes/i.test(a.quando) || /before/i.test(a.quando));
  return [
    { rotulo: t('Antes de aprovar e contratar'), sub: nAcoes(antes.length, antes.filter(a => a.alta).length), portao: t('Portão · as condições estão prontas?'), forte: true },
    ...fases.map(x => ({ ...x, portao: '', forte: false })),
    { rotulo: t('Revisão · mês {n}', { n: r.meses }), sub: t('Continuar, mudar ou encerrar'), portao: '', forte: false },
  ];
}

function Checklist({ r, alta }: { r: Relatorio; alta: string }) {
  return <>{r.gruposAcoes.map(g => <section key={g.quando} className="rp-check-grupo">
    <h3><span>{g.quando}</span><small>{nAcoes(g.acoes.length, g.altas)}</small></h3>
    <ul className="rp-check">{g.acoes.map(a => <li key={a.texto} className={a.alta ? 'is-alta' : undefined}><span className="rp-caixa" aria-hidden="true" />
      <span>{a.texto}. <span className="rp-sub-inline">{a.porque}</span></span>{a.alta ? <b className="rp-alta">{alta}</b> : null}</li>)}</ul>
  </section>)}</>;
}

const Riscos = ({ r }: { r: Relatorio }) => <>{r.riscos.map(g => <div key={g.titulo || 'r'} className="rp-riscos">
  {g.titulo ? <p className="rp-riscos-tit">{g.titulo}</p> : null}
  <ul className="rp-lista">{g.itens.map(x => <li key={x}>{x}</li>)}</ul>
</div>)}</>;

const Escopo = ({ r, f }: { r: Relatorio; f: F }) => <ul className="rp-escopo">{r.desafios.map(d => <li key={d.frente + d.nome}>
  <p className="rp-escopo-tit">{(r.frentes.length > 1 ? d.nomeFrente + ' · ' : '') + d.nome}<span>{f(d.total)} · {pct(d.pct)}</span></p>
  <p className="rp-sub">{d.categorias.map(c => c.n + ' ' + c.nome).join(' · ')}</p>
</li>)}</ul>;

function ParaQuem({ r, f }: { r: Relatorio; f: F }) {
  const e = r.escala;
  return <aside className="rp-caixa-lado">
    <p className="rp-rotulo">{t('Para quem é')}</p>
    {e ? <>
      <p className="rp-grande">{e.itens[1]?.valor}</p><p className="rp-sub">{e.itens[1]?.rotulo}</p>
      <dl className="rp-pares">{e.itens.filter((_, i) => i !== 1).map(x => <div key={x.rotulo}><dt>{x.rotulo}</dt><dd>{x.valor}</dd></div>)}</dl>
      {e.nota ? <p className="rp-nota">{e.nota}</p> : null}
    </> : <>
      <p className="rp-grande">{t('{n} meses', { n: r.meses })}</p><p className="rp-sub">{t('A rede de ensino e o setor público que governa a IA na educação.')}</p>
      <dl className="rp-pares">{r.desafios.map(d => <div key={d.nome}><dt>{d.nome}</dt><dd>{t('{n} categorias', { n: d.categorias.length })}</dd></div>)}</dl>
    </>}
    <p className="rp-nota">{t('Custo do plano')}: {f(r.d.total)}</p>
  </aside>;
}

const kpis = (r: Relatorio, f: F) => [
  { v: f(r.d.total), r: t('Custo total do plano em {n} meses', { n: r.meses }), forte: true },
  { v: f(r.d.total - r.d.existentes), r: t('Orçamento novo a pedir') },
  { v: f(r.d.mensal), r: t('Por mês, durante o plano') },
  { v: pct(r.d.recorrentePct), r: t('É operação e custo de utilidades durante o plano') },
];

const umMinuto = (r: Relatorio, f: F) => [
  r.manchete,
  r.d.existentes > 0 ? t('O plano custa {v} em {n} meses; o orçamento novo a pedir é {b}.', { v: f(r.d.total), n: r.meses, b: f(r.d.total - r.d.existentes) })
    : t('O plano custa {v} em {n} meses, e todo esse valor é orçamento novo.', { v: f(r.d.total), n: r.meses }),
  ...r.achados.slice(1).map(a => a.forte + ' ' + a.texto),
  r.d.condicoes.length === 1 ? t('Uma condição precisa estar pronta antes de qualquer contrato.') : t('{n} condições precisam estar prontas antes de qualquer contrato.', { n: r.d.condicoes.length }),
];

/* =============================== v1 · caso de negócio com faixas =============================== */
function Faixa({ kicker, titulo }: { kicker: string; titulo: string }) {
  return <header className="rp1-faixa"><span className="rp-deco" aria-hidden="true" /><p className="rp-mono">{kicker}</p><h2>{titulo}</h2></header>;
}
const Rodape1 = ({ n, r }: { n: number; r: Relatorio }) => <footer className="rp1-rodape"><span className="rp-mono">{dois(n)}</span> / <b>{r.titulo}</b> | {t('Sumário do caso de negócio')}</footer>;

function V1({ r, f, F }: { r: Relatorio; f: F; F: F }) {
  const sum = [
    [t('Sumário executivo'), t('A recomendação, os números que importam e a decisão pedida')],
    ['1 ' + t('Caso estratégico'), t('Por que agir: o que o plano enfrenta, para quem e o que confirmar')],
    ['2 ' + t('Caso econômico'), t('Onde vai o dinheiro e como medir se vale o que custa')],
    ['3 ' + t('Caso comercial'), t('Como comprar e o que precisa estar pronto antes do contrato')],
    ['4 ' + t('Caso financeiro'), t('Quanto custa, por fase, e o que pode mudar o total')],
    ['5 ' + t('Caso de gestão'), t('Como executar em etapas e acompanhar')],
    [t('Anexo A') + ' ' + t('Detalhe do custo'), t('As opções que mais pesam e como o total se forma')],
    [t('Anexo B') + ' ' + t('Todas as {n} ações', { n: r.d.acoes.length }), t('Cada ação do plano, por quando é necessária')],
  ];
  const etp = etapas(r, f);
  return <div className="rp-doc rp-v1">
    <section className="rp-pagina rp1-capa">
      <div className="rp1-capa-topo"><Logos claro /><span className="rp-mono">{hoje()}</span></div>
      <div className="rp1-capa-meio"><p className="rp-mono rp-kicker">{t('Sumário do caso de negócio')}</p><h1>{r.titulo}</h1>
        <p className="rp1-capa-sub">{t('Plano de compra de IA')}{r.local ? ' · ' + r.local : ''}</p></div>
      <span className="rp-deco rp-deco--capa" aria-hidden="true" />
      <div className="rp1-capa-pe"><b>AI in Education Procurement Tool</b><span className="rp-mono">{t('versão')} {VERSAO}</span></div>
    </section>
    <section className="rp-pagina rp1-sumario">
      <span className="rp-deco rp-deco--sumario" aria-hidden="true" />
      <h2 className="rp1-sumario-tit">{t('Sumário')}</h2>
      <ol className="rp1-indice">{sum.map(([a, b], i) => <li key={a} className={i === 0 ? 'is-forte' : undefined}><span><b>{a}</b><small>{b}</small></span><span className="rp-mono">{dois(i + 3)}</span></li>)}</ol>
    </section>
    <section className="rp-pagina">
      <Faixa kicker={t('Sumário executivo')} titulo={r.manchete} />
      <div className="rp1-corpo">
        <p className="rp1-reco">{r.recomendacao}</p>
        <div className="rp-kpis">{kpis(r, f).map(k => <div key={k.r} className={k.forte ? 'is-forte' : undefined}><b>{k.v}</b><span>{k.r}</span></div>)}</div>
        <p className="rp-nota">{notaOrcamento(r, f)}</p>
        <p className="rp-rotulo">{t('O que isso diz')}</p>
        <ol className="rp-achados">{r.achados.map((a, i) => <li key={i}><span className="rp-n">{i + 1}</span><span><b>{a.forte}</b> {a.texto}</span></li>)}</ol>
        <div className="rp-decisao"><p className="rp-decisao-tit">{t('Decisão pedida')}</p>
          <ol>{r.decisoes.map(x => <li key={x.texto}><b>{x.texto}.</b> {x.efeito}</li>)}</ol></div>
      </div>
      <Rodape1 n={3} r={r} />
    </section>
    <section className="rp-pagina">
      <Faixa kicker={'1 ' + t('Caso estratégico')} titulo={t('Por que agir agora')} />
      <div className="rp1-corpo">
        <div className="rp-duas"><div>
          <p className="rp-rotulo">1.1 {t('O que o plano enfrenta')}</p>
          <p>{t('O plano reúne {d} desafios e {c} categorias de custo escolhidos no caso, em {n} meses.', { d: r.desafios.length, c: r.categorias.length, n: r.meses })}</p>
          <Escopo r={r} f={f} />
        </div><ParaQuem r={r} f={f} /></div>
        <p className="rp-rotulo">1.2 {t('Prontidão: o que confirmar')}</p>
        <p className="rp1-frase">{r.d.premissas.length === 1 ? t('Uma premissa precisa ser confirmada antes de aprovar.') : t('{n} premissas precisam ser confirmadas antes de aprovar.', { n: r.d.premissas.length })}</p>
        <Premissas r={r} />
      </div>
      <Rodape1 n={4} r={r} />
    </section>
    <section className="rp-pagina">
      <Faixa kicker={'2 ' + t('Caso econômico')} titulo={t('Onde vai o dinheiro')} />
      <div className="rp1-corpo">
        <p className="rp1-frase">{r.achados[0]?.forte} {r.achados[0]?.texto}</p>
        <p className="rp-rotulo">2.1 {t('Custo por desafio e categoria')}</p>
        <table className="rp-tabela rp-tabela--num"><thead><tr><th scope="col">{t('Desafio e categoria')}</th><th scope="col">{t('Custo')}</th><th scope="col">{t('Parte')}</th></tr></thead>
          <tbody>{r.desafios.flatMap(d => [<tr key={d.nome} className="rp-linha-grupo"><th scope="row">{(r.frentes.length > 1 ? d.nomeFrente + ' · ' : '') + d.nome}</th><td>{F(d.total)}</td><td>{pct(d.pct)}</td></tr>,
            ...(r.categorias.length > 12 ? [] : d.categorias.map(c => <tr key={d.nome + c.n}><th scope="row" className="rp-recuo">{c.n} {c.nome}</th><td>{F(c.total)}</td><td>{pct(c.pct)}</td></tr>))])}</tbody></table>
        {r.categorias.length > 12 ? <p className="rp-nota">{t('As categorias de cada desafio estão no caso financeiro (4.2) e no anexo A.')}</p> : null}
        <div className="rp-duas">
          <div><p className="rp-rotulo">2.2 {t('Medidas de valor pelo dinheiro')}</p>
            <table className="rp-tabela rp-tabela--num"><tbody>
              <tr><th scope="row">{t('Custo por mês')}</th><td>{f(r.d.mensal)}</td></tr>
              <tr><th scope="row">{t('Operação e utilidades')}</th><td>{pct(r.d.recorrentePct)}</td></tr>
              {r.d.maior ? <tr><th scope="row">{t('Parte do maior item')}</th><td>{pct(r.d.maior.pct)}</td></tr> : null}
              <tr><th scope="row">{t('Orçamento novo a pedir')}</th><td>{f(r.d.total - r.d.existentes)}</td></tr>
            </tbody></table>
            <p className="rp-nota">{t('Os benefícios não recebem valor em dinheiro: o plano compara o custo com o que se pretende alcançar.')}</p></div>
          <div className="rp-chamada"><b>{t('Lacuna a fechar antes de aprovar.')}</b> {r.d.premissas.filter(p => p.alerta).map(p => p.rotulo + ': ' + p.status.toLocaleLowerCase()).join('; ') || t('Nenhuma premissa crítica em aberto.')}</div>
        </div>
      </div>
      <Rodape1 n={5} r={r} />
    </section>
    <section className="rp-pagina">
      <Faixa kicker={'3 ' + t('Caso comercial')} titulo={t('Como comprar')} />
      <div className="rp1-corpo">
        <p className="rp1-frase">{t('Compre em etapas e deixe as condições prontas antes de assinar.')}</p>
        <div className="rp-duas"><div>
          <p className="rp-rotulo">3.1 {t('Rota de contratação')}</p>
          <dl className="rp-pares rp-pares--linha">
            <div><dt>{t('Rota')}</dt><dd>{r.d.taxa.rota || t('A decidir')}</dd></div>
            <div><dt>{t('Taxa administrativa')}</dt><dd>{r.d.taxa.valor > 0 ? t('{p}% · {v}', { p: r.d.taxa.pct, v: f(r.d.taxa.valor) }) : t('Não se aplica')}</dd></div>
            <div><dt>{t('Situação')}</dt><dd>{r.d.taxa.decidida ? t('Decidida no caso') : t('A decidir')}</dd></div>
            {r.d.maior ? <div><dt>{t('Maior item')}</dt><dd>{r.d.maior.nome} · {f(r.d.maior.valor)}</dd></div> : null}
          </dl></div>
          {r.d.maior?.estimado ? <aside className="rp-chamada"><p className="rp-chamada-tit">{r.d.maior.salarios ? t('Estimativa não é cotação') : t('Preço de referência não é cotação')}</p>{(r.d.maior.salarios ? t('{x} é calculado com salários do país e uma equipe de referência; o custo depende da equipe, dos prazos e dos salários. Valide-os antes de contratar.', { x: r.d.maior.nome }) : t('{x} usa um preço de referência, igual para todos os países. Peça uma cotação real antes de contratar.', { x: r.d.maior.nome }))}</aside> : null}
        </div>
        <p className="rp-rotulo">3.2 {t('O que precisa estar pronto antes do contrato')}</p>
        <Condicoes r={r} f={f} />
        {r.adicionais.length ? <><p className="rp-rotulo">3.3 {t('Custos adicionais')}</p><Adicionais r={r} f={f} /></> : null}
      </div>
      <Rodape1 n={6} r={r} />
    </section>
    <section className="rp-pagina">
      <Faixa kicker={'4 ' + t('Caso financeiro')} titulo={t('Quanto custa')} />
      <div className="rp1-corpo">
        <p className="rp1-frase">{t('{p} do custo de {v} é operação e custo de utilidades durante o plano; não é gasto permanente.', { p: pct(r.d.recorrentePct), v: F(r.d.total) })}</p>
        <p className="rp-rotulo">4.1 {r.porTipo ? t('Custo por tipo, {m}', { m: r.moeda }) : t('Custo por fase, {m}', { m: r.moeda })}</p>
        <Colunas r={r} f={f} />
        <TabelaCusto r={r} F={F} f={f} />
        <p className="rp-nota">{notaOrcamento(r, f)}</p>
        <p className="rp-rotulo">4.2 {t('Custo por categoria')}</p><Categorias r={r} f={f} max={8} />
        <div className="rp-duas">
          <div><p className="rp-rotulo">4.3 {t('O que mais muda o total')}</p><p className="rp-nota">{t('Cada premissa mudada, as demais fixas')}</p><Tornado r={r} f={f} />
          </div>
          <div><p className="rp-rotulo">{t('Premissas a confirmar')}</p><ul className="rp-lista">{r.d.premissas.map(p => <li key={p.rotulo}>{p.rotulo}: {p.hoje}.</li>)}</ul></div>
        </div>
      </div>
      <Rodape1 n={7} r={r} />
    </section>
    <section className="rp-pagina">
      <Faixa kicker={'5 ' + t('Caso de gestão')} titulo={t('Como executar')} />
      <div className="rp1-corpo">
        <p className="rp1-frase">{t('Avance em etapas e só passe à próxima quando a anterior mostrar resultado.')}</p>
        <p className="rp-rotulo">5.1 {t('Etapas e pontos de decisão')}</p>
        <ol className="rp-etapas">{etp.map(e => <li key={e.rotulo} className={e.forte ? 'is-forte' : undefined}><b>{e.rotulo}</b><span>{e.sub}</span>{e.portao ? <em>{e.portao}</em> : null}</li>)}</ol>
        <div className="rp-duas">
          <div><p className="rp-rotulo">5.2 {t('Governança e condições')}</p><ul className="rp-lista">{r.d.condicoes.map(c => <li key={c.titulo}><b>{c.titulo}.</b> {c.texto}</li>)}</ul></div>
          <div><p className="rp-rotulo">5.3 {t('Riscos')}</p><Riscos r={r} /></div>
        </div>
        <p className="rp-rotulo">5.4 {t('Acompanhamento')}</p>
        <ul className="rp-lista">{r.d.acoes.filter(a => a.efeito === 'revisoes' || a.efeito === 'mensal').map(a => <li key={a.texto}><b>{a.quando}:</b> {a.texto}.</li>)}</ul>
      </div>
      <Rodape1 n={8} r={r} />
    </section>
    <section className="rp-pagina">
      <Faixa kicker={t('Anexo A')} titulo={t('Detalhe do custo')} />
      <div className="rp1-corpo">
        <p className="rp-rotulo">A.1 {t('As opções que mais pesam')}</p><Itens r={r} f={f} F={F} />
        <p className="rp-rotulo">A.2 {t('Como o total se forma')}</p><p>{t('Cada opção é quantidade × preço. As opções somam cada categoria; as categorias e os custos adicionais somam o total.')}</p><ComoForma r={r} F={F} />
      </div>
      <Rodape1 n={9} r={r} />
    </section>
    <section className="rp-pagina">
      <Faixa kicker={t('Anexo B')} titulo={t('Todas as {n} ações', { n: r.d.acoes.length })} />
      <div className="rp1-corpo">
        <p>{t('As {n} ações que o plano gerou a partir das suas respostas, na ordem em que são necessárias.', { n: r.d.acoes.length })} <b className="rp-alta-txt">{t('{k} são de alta prioridade.', { k: r.d.acoes.filter(a => a.alta).length })}</b></p>
        <Checklist r={r} alta={t('ALTA')} />
      </div>
      <Rodape1 n={10} r={r} />
    </section>
  </div>;
}

/* =============================== v4 · caso de negócio detalhado (Modelo 1 + guia do Tesouro britânico) =============================== */
const pedacos = <T,>(xs: T[], n: number, primeiro = n): T[][] => { const o: T[][] = []; let i = 0; if (xs.length) { o.push(xs.slice(0, primeiro)); i = primeiro; } while (i < xs.length) { o.push(xs.slice(i, i + n)); i += n; } return o.length ? o : [[]]; };
/** Divide em páginas equilibradas: a primeira cabe até `primeiro`, as demais até `n`; com `ultimo`, a última página cabe só
 *  até esse número (porque leva outro bloco junto). */
function equilibrar<T,>(xs: T[], n: number, primeiro = n, ultimo = n): T[][] {
  for (let p = 1; p <= xs.length + 1; p++) {
    const cap = (k: number) => Math.min(k === 0 ? primeiro : n, k === p - 1 ? ultimo : 99);
    let total = 0; for (let k = 0; k < p; k++) total += cap(k);
    if (total < xs.length) continue;
    const base = Math.ceil(xs.length / p), out: T[][] = []; let i = 0;
    for (let k = 0; k < p; k++) { const q = Math.min(cap(k), Math.max(base, xs.length - i - (p - k - 1) * n)); out.push(xs.slice(i, i + q)); i += q; }
    if (i >= xs.length) return out.filter((x, k) => x.length || k === 0);
  }
  return [xs];
}
interface Pag4 { kicker: string; titulo: string; corpo: ReactNode; secao?: string; sub?: string }

function TabelaAnos({ c, r, F }: { c: CasoNegocio; r: Relatorio; F: F }) {
  const linhas: [string, keyof Tipos][] = [[t('Investimento (CapEx)'), 'k'], [t('Operação (OpEx)'), 'x'], [t('Custo de utilidades'), 'u']];
  const tot = { k: r.d.capex, x: r.d.opex, u: r.d.uso, total: r.d.total };
  return <table className="rp-tabela rp-tabela--num rp4c-anos">
    <thead><tr><th scope="col">{r.moeda}</th>{c.anos.map(a => <th key={a.rotulo} scope="col">{a.rotulo}<span className="rp-sub">{a.meses}</span></th>)}<th scope="col">{t('Total do plano')}</th><th scope="col" className="rp4c-depois">{t('Ano seguinte, se continuar')}</th></tr></thead>
    <tbody>{linhas.map(([rot, k]) => <tr key={k}><th scope="row">{rot}</th>{c.anos.map(a => <td key={a.rotulo}>{F(a.v[k])}</td>)}<td>{F(tot[k])}</td><td className="rp4c-depois">{F(c.depois[k])}</td></tr>)}
      <tr className="rp-linha-total"><th scope="row">{t('Custo total')}</th>{c.anos.map(a => <td key={a.rotulo}>{F(a.v.total)}</td>)}<td>{F(r.d.total)}</td><td className="rp4c-depois">{F(c.depois.total)}</td></tr>
      {r.d.existentes > 0 ? <tr><th scope="row">{t('Orçamento novo a pedir')}</th>{c.anos.map(a => <td key={a.rotulo}>—</td>)}<td>{F(r.d.total - r.d.existentes)}</td><td className="rp4c-depois">—</td></tr> : null}
    </tbody></table>;
}

function Gantt({ c, marcos, r }: { c: CasoNegocio; marcos: CasoNegocio['marcos']; r: Relatorio }) {
  const M = c.meses, marcas = Array.from({ length: Math.floor(M / 6) + 1 }, (_, i) => i * 6).filter(m => m <= M);
  return <div className="rp4c-gantt">
    <div className="rp4c-gantt-escala"><span />{<span className="rp4c-gantt-trilho">{marcas.map(m => <i key={m} style={{ insetInlineStart: (m / M * 100) + '%' }}>{m || 1}</i>)}</span>}<span /></div>
    {marcos.map(m => <div key={m.frente + m.n} className="rp4c-gantt-linha">
      <span className="rp4c-gantt-nome"><b>{m.n}</b> {(r.frentes.length > 1 ? (m.frente === 'governanca' ? t('Governança') : t('Educando sobre a IA')) + ' · ' : '') + m.nome}</span>
      <span className="rp4c-gantt-trilho"><span className="rp4c-gantt-barra" style={{ insetInlineStart: ((m.inicio - 1) / M * 100) + '%', inlineSize: Math.max(1.5, (m.fim - m.inicio + 1) / M * 100) + '%' }} /></span>
      <span className="rp4c-gantt-entrega">{m.entrega}</span>
    </div>)}
  </div>;
}


/** Barras horizontais com rótulo direto: azul só no item em destaque, o resto em cinza. */
function BarrasH({ itens, f }: { itens: { rotulo: string; sub?: string; valor: number; valorTxt?: string; nota?: string; forte?: boolean }[]; f: F }) {
  const max = Math.max(...itens.map(i => i.valor), 1);
  return <ul className="rp4s-barras">{itens.map((i, k) => <li key={i.rotulo + k} className={i.forte ? 'is-forte' : undefined}>
    <span className="rp4s-rot"><b>{i.rotulo}</b>{i.sub ? <small>{i.sub}</small> : null}</span>
    <span className="rp4s-trilho"><span style={{ inlineSize: Math.max(i.valor > 0 ? 0.8 : 0, i.valor / max * 100) + '%' }} /></span>
    <span className="rp4s-val">{i.valorTxt ?? f(i.valor)}{i.nota ? <small>{i.nota}</small> : null}</span>
  </li>)}</ul>;
}
/** Colunas empilhadas por ano (investimento, operação e utilidades), com o ano seguinte, se continuar, mais claro. */
function ColunasAnos({ c, f, H = 46, mini }: { c: CasoNegocio; f: F; H?: number; mini?: boolean }) {
  const cols = [...c.anos.map(a => ({ rotulo: a.rotulo, sub: a.meses, v: a.v, depois: false })), { rotulo: t('Ano seguinte'), sub: t('se continuar'), v: c.depois, depois: true }];
  const max = Math.max(...cols.map(x => x.v.total), 1);
  const tipos: [keyof Tipos, string][] = [['u', t('Utilidades')], ['x', 'OpEx'], ['k', 'CapEx']];
  return <div className={'rp4s-colunas' + (mini ? ' rp4s-colunas--mini' : '')}>{cols.map((col, k) => <div key={col.rotulo} className={'rp4s-col' + (col.depois ? ' is-depois' : '')}>
    <span className="rp4s-col-tot">{f(col.v.total)}</span>
    <span className="rp4s-pilha" style={{ blockSize: Math.max(1, col.v.total / max * H) + 'mm' }}>{tipos.map(([tp, nome]) => {
      const h = col.v[tp] / max * H; return h > 0.2 ? <span key={tp} className={'rp4s-seg rp4s-seg--' + tp} style={{ blockSize: h + 'mm' }}>{k === 0 && h > 4 ? nome : ''}</span> : null;
    })}</span>
    <span className="rp4s-col-rot"><b>{col.rotulo}</b><small>{col.sub}</small></span>
  </div>)}</div>;
}
const noMeioT = (x: string) => /^\p{Lu}\p{Ll}/u.test(x) ? x.charAt(0).toLocaleLowerCase() + x.slice(1) : x;

function V4({ r, f, F }: { r: Relatorio; f: F; F: F }) {
  const s = useCaso();
  const c = useMemo(() => casoNegocioDe(s as any, r, f), [s, r]);
  const multi = r.frentes.length > 1, nf = (x: 'governanca' | 'letramento') => multi ? (x === 'governanca' ? t('Governança') : t('Educando sobre a IA')) + ' · ' : '';
  const titulo = hoje() + ': ' + r.titulo + ' – ' + t('Sumário do caso de negócio');
  const pags: Pag4[] = [];

  pags.push({ secao: t('Sumário executivo'), sub: t('A recomendação, os números que importam e a decisão pedida'), kicker: t('Sumário executivo'), titulo: r.manchete, corpo: <>
    <p className="rp1-reco">{r.recomendacao}</p>
    <div className="rp-kpis">{kpis(r, f).map(k => <div key={k.r} className={k.forte ? 'is-forte' : undefined}><b>{k.v}</b><span>{k.r}</span></div>)}</div>
    <p className="rp-nota">{notaOrcamento(r, f)}</p>
    <p className="rp-rotulo">{t('O que isso diz')}</p>
    <ol className="rp-achados">{r.achados.map((a, i) => <li key={i}><span className="rp-n">{i + 1}</span><span><b>{a.forte}</b> {a.texto}</span></li>)}</ol>
    <div className="rp-decisao"><p className="rp-decisao-tit">{t('Decisão pedida')}</p><ol>{r.decisoes.map(x => <li key={x.texto}><b>{x.texto}.</b> {x.efeito}</li>)}</ol></div>
  </> });

  // ---------- Storytelling com dados: título de cada página é a conclusão; um gráfico por mensagem; azul só no que importa
  const curto = (x: number) => f(x);
  const pctT = (x: number) => Math.round(x * 100) + '%';
  const topDes = r.desafios.slice().sort((a, b) => b.total - a.total)[0];
  const nfmt = (v: number) => { try { return new Intl.NumberFormat(String(LOC()), { notation: 'compact', maximumFractionDigits: 1 }).format(v); } catch { return String(v); } };
  const temObj = (k: string) => c.desafios.some(x => x.frente === 'letramento' && x.objetivos.some(o => o.n.startsWith(k)));
  const metas = c.metas ? [
    ...(temObj('1') && c.metas.prof ? [{ v: nfmt(c.metas.prof), r: t('professores formados') }] : []),
    ...(c.metas.est ? [{ v: nfmt(c.metas.est), r: t('estudantes alcançados') }] : []),
    ...(c.metas.esc ? [{ v: nfmt(c.metas.esc), r: t('escolas com o currículo de IA') }] : []),
  ] : [];
  const gov = c.marcos.filter(m => m.frente === 'governanca'), Mg = Math.max(1, ...gov.map(m => m.fim));
  const entreguesAntes = gov.filter(m => m.fim < Mg).length;

  // 1 caso estratégico
  pags.push({ secao: '1 ' + t('Caso estratégico'), sub: t('Por que mudar, para quem, o que confirmar e os objetivos'), kicker: '1 ' + t('Caso estratégico'),
    titulo: t('{d} concentra {p} do custo; o plano enfrenta {n} desafios com {o} objetivos', { d: (multi ? topDes.nomeFrente + ' · ' : '') + topDes.nome, p: pctT(topDes.pct), n: c.desafios.length, o: c.nObjetivos }), corpo: <>
    <p className="rp4s-lead">{t('Para cada desafio: o que muda com o plano e quanto custa.')}</p>
    <BarrasH f={f} itens={r.desafios.slice().sort((a, b) => b.total - a.total).map(d => ({ rotulo: (multi ? d.nomeFrente + ' · ' : '') + d.nome, sub: c.desafios.find(x => x.frente === d.frente && x.nome === d.nome)?.motivo, valor: d.total, nota: pctT(d.pct), forte: d === topDes }))} />
    <p className="rp4s-linha">{c.responsavel} · {r.frentes.map(x => x === 'governanca' ? t('Governança da IA na educação') : t('Educando sobre a IA')).join(' · ')} · {t('{n} meses', { n: r.meses })}</p>
    <p className="rp-rotulo">{t('Antes de aprovar, confirmar')}</p>
    <ul className="rp4s-check">{r.d.premissas.map(x => <li key={x.rotulo} className={x.alerta ? 'is-forte' : undefined}><b>{x.rotulo}</b><span>{x.hoje}</span><em>{x.status}</em></li>)}</ul>
  </> });
  const tituloObj = metas.length
    ? t('Até o mês {m}: {lista}', { m: c.metas!.mes, lista: metas.map(x => x.v + ' ' + x.r).join(', ') })
    : entreguesAntes ? t('{n} objetivos: {a} com entrega antes do mês {m} e {b} em operação até o fim do plano', { n: gov.length, a: entreguesAntes, b: gov.length - entreguesAntes, m: Mg }) : t('{n} objetivos, todos em operação até o mês {m}', { n: gov.length, m: Mg });
  equilibrar(c.desafios.flatMap(d => d.objetivos.map(o => ({ d, o }))), 14, metas.length ? 10 : 13).forEach((pd, i) => pags.push({ kicker: '1 ' + t('Caso estratégico'), titulo: i ? t('Objetivos (continuação)') : tituloObj, corpo: <>
    {i || !metas.length ? null : <div className="rp4s-metas">{metas.map(x => <div key={x.r}><b>{x.v}</b><span>{x.r}</span></div>)}<p>{t('no alcance de {p}% da rede, até o mês {m}', { p: c.metas!.alc, m: c.metas!.mes })}</p></div>}
    {i ? null : <p className="rp-rotulo">{t('Objetivos e metas')}</p>}
    <ul className="rp4s-obj">{pd.map(({ d, o }, k) => <li key={d.frente + o.n}><span className="rp4s-obj-n">{o.n}</span><span><b>{o.nome}</b><small>{o.texto}</small></span><em>{d.frente === 'letramento' && k > 0 && pd[k - 1].d === d ? '' : o.meta}</em></li>)}</ul>
  </> }));

  // 2 caso econômico
  const alt = c.opcoes.find(o => o.id === 'fases' || o.id === 'sem'), pref = c.opcoes.find(o => o.preferida)!;
  const consequencia = alt?.id === 'fases' ? t('alcança só {a}% da rede', { a: alt.alcance ?? 0 }) : alt ? t('deixa uma categoria sem a sua opção principal') : '';
  const tor0 = r.d.tornado[0];
  pags.push({ secao: '2 ' + t('Caso econômico'), sub: t('As alternativas descritas e o que a seleção cobre'), kicker: '2 ' + t('Caso econômico'),
    titulo: alt ? t('O plano selecionado custa {v}; a alternativa economiza {e}, mas {c}', { v: curto(pref.custo), e: curto(pref.custo - alt.custo), c: consequencia }) : t('O plano selecionado custa {v} e cobre os {n} objetivos', { v: curto(pref.custo), n: c.nObjetivos }), corpo: <>
    <p className="rp-rotulo">{t('Custo de cada opção')}</p>
    <BarrasH f={f} itens={c.opcoes.map(o => ({ rotulo: o.nome, sub: o.cobre, valor: o.custo, nota: o.custo ? t('média de {v} por mês', { v: f(o.mensal) }) : '', forte: o.preferida }))} />
    <div className="rp4s-por">{c.opcoes.filter(o => o.id !== 'pref').map(o => <p key={o.id}><b>{o.nome.split('·')[0].trim()}:</b> {o.riscos}</p>)}</div>
    <p className="rp-rotulo">{t('O que a seleção cobre (não é comparação econômica)')}</p>
    <ul className="rp-lista rp4c-compacta">{c.razao.map(x => <li key={x}>{x}</li>)}</ul>
    {tor0 ? <><p className="rp-rotulo">{t('O que mais move o total: {x}', { x: tor0.rotulo.toLocaleLowerCase() })}</p><Tornado r={r} f={f} /></> : null}
  </> });

  // 3 caso comercial
  const lotesOrd = c.lotes.slice().sort((a, b) => b.valor - a.valor), topLote = lotesOrd[0], totLotes = lotesOrd.reduce((n, l) => n + l.valor, 0) + c.adicionais;
  const nMostra0 = multi ? 5 : r.d.condicoes.length > 3 ? 6 : 8, nMostra = lotesOrd.length === nMostra0 + 1 ? nMostra0 + 1 : nMostra0, mostra = lotesOrd.slice(0, nMostra), resto = lotesOrd.slice(nMostra), todosRef = c.lotes.every(l => l.alerta);
  const naturezas = [...new Map(c.lotes.map(l => [l.natureza, l.abordagem])).entries()];
  pags.push({ secao: '3 ' + t('Caso comercial'), sub: t('Rota, lotes de contratação e condições'), kicker: '3 ' + t('Caso comercial'),
    titulo: topLote && topLote.valor / (totLotes || 1) >= 0.3 ? t('{n} lotes; {x} sozinho é {p} do valor e deve ser cotado primeiro', { n: c.lotes.length, x: topLote.n + ' ' + topLote.nome, p: pctT(topLote.valor / (totLotes || 1)) }) : t('{n} lotes de contratação; os três maiores somam {p} do valor', { n: c.lotes.length, p: pctT(lotesOrd.slice(0, 3).reduce((a, l) => a + l.valor, 0) / (totLotes || 1)) }), corpo: <>
    <p className="rp-rotulo">{t('Valor de cada lote')}</p>
    <BarrasH f={f} itens={[...mostra.map((l, k) => ({ rotulo: l.n + ' ' + nf(l.frente) + l.nome, sub: l.natureza + (todosRef ? '' : ' · ' + l.preco), valor: l.valor, nota: pctT(l.valor / (totLotes || 1)), forte: k === 0 })),
      ...(resto.length ? [{ rotulo: t('Demais {n} lotes', { n: resto.length }), valor: resto.reduce((a, l) => a + l.valor, 0), nota: pctT(resto.reduce((a, l) => a + l.valor, 0) / (totLotes || 1)) }] : []),
      ...(c.adicionais > 0 ? [{ rotulo: t('Viagens, overhead e taxa administrativa'), sub: r.d.taxa.rota ? t('Rota: {r} · taxa de {p}%', { r: r.d.taxa.rota, p: r.d.taxa.pct }) + (r.d.taxa.decidida ? '' : ' (' + t('a decidir') + ')') : '', valor: c.adicionais, nota: pctT(c.adicionais / (totLotes || 1)) }] : [])]} />
    {todosRef ? <p className="rp-nota rp4c-alerta">{t('Todos os lotes usam preço de referência: peça cotações antes de contratar, começando pelo maior.')}</p> : null}
    <p className="rp-rotulo">{t('Como contratar cada tipo de lote')}</p>
    <ul className="rp-lista rp4c-compacta">{naturezas.map(([n, a]) => <li key={n}><b>{n}:</b> {a}.</li>)}</ul>
    <p className="rp-rotulo">{t('O que precisa estar pronto antes do contrato')}</p>
    <ul className="rp4s-check">{r.d.condicoes.map(x => <li key={x.titulo}><b>{x.titulo}</b><span>{x.texto}</span><em>{x.quando}</em></li>)}</ul>
  </> });

  // 4 caso financeiro
  const anoMax = c.anos.slice().sort((a, b) => b.v.total - a.v.total)[0];
  pags.push({ secao: '4 ' + t('Caso financeiro'), sub: t('O custo por ano, por tipo, e o que continua depois do plano'), kicker: '4 ' + t('Caso financeiro'),
    titulo: t('{a} concentra {p} do custo; depois do mês {m}, {v} por ano continuam', { a: anoMax.rotulo, p: pctT(anoMax.v.total / (r.d.total || 1)), m: r.meses, v: curto(c.depois.total) }), corpo: <>
    <p className="rp-rotulo">{t('Custo por ano e por tipo')}</p>
    <ColunasAnos c={c} f={f} />
    <TabelaAnos c={c} r={r} F={f} />
    <p className="rp-nota">{notaOrcamento(r, f)} {t('Viagens, overhead e taxa ({v}) estão incluídos em cada ano.', { v: f(c.adicionais) })}</p>
    <p className="rp-nota rp4s-nota">{c.premissasPerfil.join(' ')}</p>
  </> });

  // 5 caso de gestão
  const aval = <><p className="rp-rotulo">{t('Como saber se deu certo')}</p>
    <table className="rp-tabela rp4c-aval"><tbody>{c.indicadores.map(x => <tr key={x.oque}><th scope="row">{x.oque}</th><td>{x.como}</td><td>{x.quando}</td></tr>)}</tbody></table></>;
  const avalJunto = c.riscos.length + c.indicadores.length <= 12, avalGestao = !avalJunto && c.marcos.length <= 12;
  const pontos = [
    { quando: t('Mês 0 · aprovação'), o: r.d.premissas.filter(x => x.alerta).map(x => x.rotulo + ': ' + x.status.toLocaleLowerCase()).join('; ') || t('Premissas confirmadas') },
    { quando: t('Antes de contratar'), o: r.d.condicoes.map(x => x.titulo).join('; ') },
    { quando: t('A cada 6 meses'), o: t('Custo real × plano e entregas do cronograma') },
    { quando: t('Mês {m} · continuidade', { m: c.meses }), o: t('Decidir o que continua ({v} por ano se tudo continuar)', { v: f(c.depois.total) }) },
  ];
  pags.push({ secao: '5 ' + t('Caso de gestão'), sub: t('Cronograma, governança, dependências, riscos e avaliação'), kicker: '5 ' + t('Caso de gestão'),
    titulo: t('Um portão antes de contratar, revisões a cada 6 meses e a decisão de continuar no mês {m}', { m: c.meses }), corpo: <>
    <p className="rp-rotulo">{t('Pontos de decisão')}</p>
    <ol className="rp4s-pontos">{pontos.map((x, k) => <li key={x.quando} className={k === 0 ? 'is-forte' : undefined}><b>{x.quando}</b><span>{x.o}</span></li>)}</ol>
    <p className="rp-rotulo">{t('Quando cada categoria tem custo')}</p>
    <Gantt c={c} marcos={c.marcos} r={r} />
    <p className="rp-rotulo">{t('Quem decide')}</p>
    <ul className="rp-lista rp4c-compacta rp4s-duascol">{c.governanca.map(g => <li key={g.papel}><b>{g.papel}:</b> {g.faz}</li>)}</ul>
    {avalGestao ? aval : null}
  </> });
  const riscosV = c.riscos.filter(x => typeof x.valor === 'number' && x.valor > 0).sort((a, b) => (b.valor || 0) - (a.valor || 0));
  pags.push({ kicker: '5 ' + t('Caso de gestão'),
    titulo: riscosV[0] ? t('Maior risco: {r} ({v}); cada risco tem responsável e prazo', { r: noMeioT(riscosV[0].risco), v: riscosV[0].exposicao }) : t('Riscos e avaliação'), corpo: <>
    {riscosV.length ? <><p className="rp-rotulo">{t('Quanto cada risco pode custar')}</p>
      <BarrasH f={f} itens={riscosV.slice(0, 4).map((x, k) => ({ rotulo: x.risco, valor: x.valor || 0, valorTxt: x.exposicao, forte: k === 0 }))} /></> : null}
    <p className="rp-rotulo">{t('Registro de riscos')}</p>
    <table className="rp-tabela rp4c-riscos"><thead><tr><th scope="col">{t('Risco')}</th><th scope="col">{t('Quando agir')}</th><th scope="col">{t('Mitigação')}</th><th scope="col">{t('Responsável sugerido')}</th></tr></thead>
      <tbody>{c.riscos.map(x => <tr key={x.risco}><th scope="row">{x.risco}</th><td>{x.quando}</td><td>{x.mitigacao}</td><td>{x.dono}</td></tr>)}</tbody></table>
    {avalJunto ? aval : null}
  </> });
  if (!avalJunto && !avalGestao) pags.push({ kicker: '5 ' + t('Caso de gestão'), titulo: t('O plano dá certo se cumprir {n} metas até o mês {m}', { n: c.indicadores.length, m: c.meses }), corpo: aval });

  // anexos
  const restoA = Math.max(0, c.linhas.length - 15), nA = Math.ceil(restoA / 27);
  const blocosA = pedacos(c.linhas, nA ? Math.ceil(restoA / nA) : 27, 15);
  const a2 = <><p className="rp-rotulo">A.1 {t('Como o total se forma')}</p><p>{t('Cada opção é quantidade × preço. As opções somam cada categoria; as categorias e os custos adicionais somam o total.')}</p><ComoForma r={r} F={F} /></>;
  blocosA.forEach((ls, i) => pags.push({ ...(i ? {} : { secao: t('Anexo A') + ' ' + t('Todas as opções'), sub: t('Cada opção com equipe, tipo de custo e total') }), kicker: t('Anexo A'), titulo: i ? t('Todas as opções (continuação)') : t('Todas as {n} opções', { n: c.linhas.length }), corpo: <>
    {i ? null : <>{a2}<p className="rp-rotulo">A.2 {t('Cada opção')}</p></>}
    <table className="rp-tabela rp-tabela--num rp4c-anexo"><thead><tr><th scope="col">{t('Opção')}</th><th scope="col">{t('Equipe')}</th><th scope="col">CapEx</th><th scope="col">OpEx</th><th scope="col">{t('Utilidades')}</th><th scope="col">{t('Total')}</th></tr></thead>
      <tbody>{ls.map((l, k) => <tr key={l.frente + l.n + l.nome + k}><th scope="row"><b>{l.n}</b> {l.nome}<span className="rp-sub">{l.status}</span></th><td className="rp4c-eq">{l.equipe || '—'}</td><td>{f(l.v.k)}</td><td>{f(l.v.x)}</td><td>{f(l.v.u)}</td><td><b>{f(l.v.total)}</b></td></tr>)}</tbody></table>
  </> }));
  pags.push({ secao: t('Anexo B') + ' ' + t('Todas as {n} ações', { n: r.d.acoes.length }), sub: t('Cada ação do plano, por quando é necessária'), kicker: t('Anexo B'), titulo: t('Todas as {n} ações', { n: r.d.acoes.length }), corpo: <>
    <p>{t('As {n} ações que o plano gerou a partir das suas respostas, na ordem em que são necessárias.', { n: r.d.acoes.length })} <b className="rp-alta-txt">{t('{k} são de alta prioridade.', { k: r.d.acoes.filter(a => a.alta).length })}</b></p>
    <Checklist r={r} alta={t('ALTA')} />
  </> });

  const sum = pags.map((p, i) => ({ p, n: i + 3 })).filter(x => x.p.secao);
  const Rod = ({ n }: { n: number }) => <footer className="rp1-rodape"><span className="rp-mono">{dois(n)}</span> / <b>{r.titulo}</b> | {t('Sumário do caso de negócio')}</footer>;
  return <div className="rp-doc rp-v1 rp-v4c">
    <section className="rp-pagina rp1-capa">
      <div className="rp1-capa-topo"><Logos claro /><span className="rp-mono">{hoje()}</span></div>
      <div className="rp1-capa-meio"><p className="rp-mono rp-kicker">{t('Sumário do caso de negócio')}</p><h1>{r.titulo}</h1>
        <p className="rp1-capa-sub">{t('Plano de compra de IA')}{r.local ? ' · ' + r.local : ''}</p>
        <p className="rp4c-capa-ref rp-mono">{titulo}</p></div>
      <span className="rp-deco rp-deco--capa" aria-hidden="true" />
      <div className="rp1-capa-pe"><b>AI in Education Procurement Tool</b><span className="rp-mono">{t('versão')} {VERSAO}</span></div>
    </section>
    <section className="rp-pagina rp1-sumario">
      <span className="rp-deco rp-deco--sumario" aria-hidden="true" />
      <h2 className="rp1-sumario-tit">{t('Sumário')}</h2>
      <ol className="rp1-indice">{sum.map((x, i) => <li key={x.p.secao} className={i === 0 ? 'is-forte' : undefined}><span><b>{x.p.secao}</b><small>{x.p.sub}</small></span><span className="rp-mono">{dois(x.n)}</span></li>)}</ol>
    </section>
    {pags.map((p, i) => <section key={i} className="rp-pagina"><Faixa kicker={p.kicker} titulo={p.titulo} /><div className="rp1-corpo">{p.corpo}</div><Rod n={i + 3} /></section>)}
  </div>;
}

/* =============================== v5 e v6 · o plano em camadas, na ordem das telas da ferramenta =============================== */
const ETAPAS = () => [t('Contexto'), t('Desafios'), t('Custos adicionais'), t('Plano')];
/** A mesma barra de etapas da ferramenta: Contexto, Desafios, Custos adicionais e Plano, com a tela atual. */
function Trilha({ atual, tela }: { atual: number; tela?: string }) {
  return <div className="rp5-trilha-caixa"><ol className="rp5-trilha" aria-label={t('Etapas da ferramenta')}>{ETAPAS().map((c, i) => <li key={c} className={i === atual ? 'is-atual' : i < atual ? 'is-feita' : undefined}><span>{i + 1}</span>{c}</li>)}</ol>
    {tela ? <p className="rp5-tela">{t('Tela')}: {tela}</p> : null}</div>;
}
const Bloco = ({ tit, children, gestao }: { tit: string; children: ReactNode; gestao?: boolean }) =>
  <section className={'rp5-bloco' + (gestao ? ' rp5-bloco--gestao' : '')}><h3>{tit}</h3>{children}</section>;
const Gestao = ({ itens }: { itens: string[] }) => itens.filter(Boolean).length ? <Bloco tit={t('O que a gestão precisa fazer')} gestao>
  <ul className="rp5-tarefas">{itens.filter(Boolean).map(x => <li key={x}><span className="rp-caixa" aria-hidden="true" />{x}</li>)}</ul></Bloco> : null;
/** Escada: cada parte começa onde a anterior terminou, até o total. */
function Cascata({ itens, total, f }: { itens: { rotulo: string; valor: number; forte?: boolean }[]; total: number; f: F }) {
  let acc = 0; const T = total || 1;
  return <ul className="rp5-cascata">{itens.map((i, k) => { const ini = acc; acc += i.valor;
    return <li key={i.rotulo + k} className={i.forte ? 'is-forte' : undefined}><span className="rp4s-rot"><b>{i.rotulo}</b></span>
      <span className="rp5-cascata-trilho"><span style={{ insetInlineStart: ini / T * 100 + '%', inlineSize: Math.max(0.6, i.valor / T * 100) + '%' }} /></span>
      <span className="rp4s-val">{f(i.valor)}<small>{Math.round(i.valor / T * 100)}%</small></span></li>; })}
    <li className="rp5-cascata-total"><span className="rp4s-rot"><b>{t('Custo do plano')}</b></span><span className="rp5-cascata-trilho"><span style={{ insetInlineStart: 0, inlineSize: '100%' }} /></span><span className="rp4s-val">{f(total)}</span></li>
  </ul>;
}
/** As fases da ferramenta numa linha do tempo: meses, alcance acumulado e custo de cada fase. */
function LinhaFases({ fases, f }: { fases: { nome: string; meses: number; alcance: number; valor: number }[]; f: F }) {
  const M = fases.reduce((n, x) => n + x.meses, 0) || 1, maxV = Math.max(...fases.map(x => x.valor), 1); let ini = 0;
  return <div className="rp5-fases-linha">{fases.map((x, k) => { const a = ini + 1; ini += x.meses;
    return <div key={x.nome + k} className={'rp5-fase' + (x.valor === maxV ? ' is-forte' : '')} style={{ flexGrow: x.meses }}>
      <span className="rp5-fase-barra"><b>{x.nome}</b>{t('meses {a} a {b}', { a, b: ini })}</span>
      <span className="rp5-fase-dados"><b>{f(x.valor)}</b>{t('alcance de {p}% da rede', { p: x.alcance })}</span>
    </div>; })}<p className="rp-nota">{t('{n} meses no total', { n: M })}</p></div>;
}
interface Pag5 { etapa?: number; tela?: string; kicker: string; titulo: string; corpo: ReactNode; secao?: string; sub?: string }

function VCamadas({ r, f, F, modo }: { r: Relatorio; f: F; F: F; modo: 'desafio' | 'categoria' }) {
  const s = useCaso();
  const c = useMemo(() => casoNegocioDe(s as any, r, f), [s, r]);
  const cm = useMemo(() => camadasDe(s as any, r, c), [s, r, c]);
  const multi = r.frentes.length > 1, nf = (x: 'governanca' | 'letramento') => multi ? (x === 'governanca' ? t('Governança') : t('Educando sobre a IA')) + ' · ' : '';
  const pctT = (x: number) => Math.round(x * 100) + '%';
  const nInt = (v: number) => { try { return new Intl.NumberFormat(String(LOC()), { maximumFractionDigits: 0 }).format(v); } catch { return String(v); } };
  const nCurto = (v: number) => { try { return new Intl.NumberFormat(String(LOC()), { notation: 'compact', maximumFractionDigits: 1 }).format(v); } catch { return String(v); } };
  const E = ETAPAS(), pags: Pag5[] = [];
  const kick = (i: number, tela?: string) => t('Etapa {n}', { n: i + 1 }) + ' · ' + E[i] + (tela ? ' · ' + tela : '');
  const tipos = (v: { k: number; x: number; u: number }) => t('Investimento {k} · operação {x} · utilidades {u}', { k: f(v.k), x: f(v.x), u: f(v.u) });
  const rede = cm.rede || cm.pais || t('A rede');
  const est = cm.escala.find(x => x.rotulo === t('Estudantes')), prof = cm.escala.find(x => x.rotulo === t('Professores')), esc = cm.escala.find(x => x.rotulo === t('Escolas'));
  const desOrd = r.desafios.slice().sort((a, b) => b.total - a.total), topD = desOrd[0];
  const temObj = (k: string) => c.desafios.some(x => x.frente === 'letramento' && x.objetivos.some(o => o.n.startsWith(k)));
  const metas = c.metas ? [
    ...(temObj('1') && c.metas.prof ? [{ v: nCurto(c.metas.prof), r: t('professores formados') }] : []),
    ...(c.metas.est ? [{ v: nCurto(c.metas.est), r: t('estudantes alcançados') }] : []),
    ...(c.metas.esc ? [{ v: nCurto(c.metas.esc), r: t('escolas com o currículo de IA') }] : []),
  ] : [];
  const govCats = c.marcos.filter(m => m.frente === 'governanca');
  const riscosV = c.riscos.filter(x => typeof x.valor === 'number' && x.valor > 0).sort((a, b) => (b.valor || 0) - (a.valor || 0));

  // ---------------- sumário executivo: cada pergunta com uma frase curta e um gráfico que a sustenta
  const passos = [
    { q: t('Agora'), o: r.decisoes.map(x => x.texto).join('; ') },
    { q: t('Antes de contratar'), o: r.d.condicoes.map(x => x.titulo).join('; ') },
    { q: t('A cada 6 meses'), o: t('Comparar custo real e entregas com o plano') },
    { q: t('Mês {m}', { m: r.meses }), o: t('Decidir o que continua ({v} por ano)', { v: f(c.depois.total) }) },
  ];
  const anoMax0 = c.anos.slice().sort((a, b) => b.v.total - a.v.total)[0];
  pags.push({ secao: t('Sumário executivo'), sub: t('O pedido, por quê, o que será feito, quanto custa, riscos e próximos passos'), kicker: t('Sumário executivo'),
    titulo: t('Plano de {n} meses com custo estimado de {v}: validar escopo e premissas', { v: f(r.d.total), n: r.meses }), corpo: <div className="rp5-exec">
    <div className="rp5-exec-pedido"><p className="rp5-exec-rot">{t('O que se pede')}</p><ol>{r.decisoes.map(x => <li key={x.texto}><b>{x.texto}.</b> <span>{x.efeito}</span></li>)}</ol></div>
    <div className="rp5-exec-linha"><div className="rp5-exec-txt"><p className="rp5-exec-rot">{t('Por quê e onde vai o dinheiro')}</p>
      <p>{t('{n} desafios em {p}.', { n: r.desafios.length, p: cm.prioridades.map(p => p.nome).join(' · ') })} <b>{t('{d} concentra {q} do custo.', { d: (multi ? topD.nomeFrente + ' · ' : '') + topD.nome, q: pctT(topD.pct) })}</b></p></div>
      <Cascata f={f} total={r.d.total} itens={[...(multi ? cm.prioridades.map(p => ({ rotulo: p.nome, valor: p.valor, forte: p.valor === Math.max(...cm.prioridades.map(x => x.valor)) })) : desOrd.map(d => ({ rotulo: d.nome, valor: d.total, forte: d === topD }))), ...(c.adicionais > 0 ? [{ rotulo: t('Viagens, overhead e taxa administrativa'), valor: c.adicionais }] : [])]} /></div>
    <div className="rp5-exec-linha"><div className="rp5-exec-txt"><p className="rp5-exec-rot">{t('O que será feito')}</p>
      <p>{metas.length ? t('Metas até o mês {m}, com {p}% da rede.', { m: c.metas!.mes, p: c.metas!.alc }) : t('{n} entregas, a maior em {x}.', { n: govCats.length, x: (() => { const g = cm.categorias.slice().sort((a, b) => b.tot.total - a.tot.total)[0]; return g ? g.n + ' ' + g.nome : ''; })() })}</p></div>
      {metas.length ? <div className="rp4s-metas rp5-exec-metas">{metas.map(x => <div key={x.r}><b>{x.v}</b><span>{x.r}</span></div>)}</div>
        : <BarrasH f={f} itens={cm.categorias.slice().sort((a, b) => b.tot.total - a.tot.total).slice(0, 3).map((x, k) => ({ rotulo: x.n + ' ' + x.nome, valor: x.tot.total, forte: k === 0 }))} />}</div>
    <div className="rp5-exec-linha"><div className="rp5-exec-txt"><p className="rp5-exec-rot">{t('Quanto custa')}</p>
      <p>{t('{a} é o ano mais caro. {p} do custo é operação e custo de utilidades.', { a: anoMax0.rotulo, p: pctT(r.d.recorrentePct) })} <b>{t('Depois do plano, {v} por ano.', { v: f(c.depois.total) })}</b></p></div>
      <ColunasAnos c={c} f={f} H={26} mini /></div>
    {riscosV.length ? <div className="rp5-exec-linha"><div className="rp5-exec-txt"><p className="rp5-exec-rot">{t('Riscos')}</p><p>{t('Os três que mais mexem no custo.')}</p></div>
      <BarrasH f={f} itens={riscosV.slice(0, 3).map((x, k) => ({ rotulo: x.risco, valor: x.valor || 0, valorTxt: x.exposicao, forte: k === 0 }))} /></div> : null}
    <div className="rp5-exec-passos"><p className="rp5-exec-rot">{t('Próximos passos')}</p><ol className="rp4s-pontos">{passos.map((x, k) => <li key={x.q} className={k === 0 ? 'is-forte' : undefined}><b>{x.q}</b><span>{x.o}</span></li>)}</ol></div>
  </div> });

  // ---------------- etapa 1 · contexto (telas: local, prioridades, desafios)
  pags.push({ etapa: 0, tela: t('Local e moeda'), secao: kick(0), sub: t('Local e moeda, prioridades e desafios'), kicker: kick(0, t('Local e moeda')),
    titulo: est ? t('{rede}: {e} estudantes, {p} professores e {s} escolas, em {m}', { rede, e: nCurto(est.valor), p: prof ? nCurto(prof.valor) : '—', s: esc ? nCurto(esc.valor) : '—', m: cm.moeda })
      : t('{rede}: plano de {n} meses, em {m}', { rede, n: cm.meses, m: cm.moeda }), corpo: <>
    <Bloco tit={t('O que foi decidido')}><dl className="rp-pares rp-pares--linha">
      <div><dt>{t('País')}</dt><dd>{cm.pais || t('A definir')}</dd></div>
      <div><dt>{t('Rede')}</dt><dd>{cm.rede || t('Não informada')}</dd></div>
      <div><dt>{t('Moeda do plano')}</dt><dd>{cm.moeda}{cm.cambio && cm.moeda !== 'USD' ? ' · ' + t('US$ 1 = {v} {m}', { v: new Intl.NumberFormat(String(LOC()), { maximumFractionDigits: 4 }).format(cm.cambio), m: cm.moeda }) : ''}</dd></div>
      <div><dt>{t('Duração')}</dt><dd>{r.frentes.includes('governanca') && !cm.fases.length ? t('{n} meses (padrão da ferramenta para a governança)', { n: cm.meses }) : t('{n} meses, somando as fases', { n: cm.meses })}</dd></div>
    </dl></Bloco>
    {cm.escala.length ? <Bloco tit={t('Tamanho da rede')}><table className="rp-tabela rp5-escala"><tbody>{cm.escala.map(x => <tr key={x.rotulo}><th scope="row">{x.rotulo}</th><td className="rp-num">{nInt(x.valor)}</td><td>{x.origem}</td></tr>)}</tbody></table></Bloco> : null}
    <Bloco tit={t('Quanto custa')}><p className="rp5-numeros">{est ? <span><b>{f(r.d.total / est.valor)}</b>{t('por estudante, no plano todo')}</span> : null}{prof ? <span><b>{f(r.d.total / prof.valor)}</b>{t('por professor, no plano todo')}</span> : null}<span><b>{f(r.d.total / (r.meses || 1))}</b>{t('por mês, em média')}</span></p></Bloco>
    <Gestao itens={[...(cm.escala.some(x => !/informado/i.test(x.origem)) ? [t('Conferir com a rede os números de {x}: hoje vêm de dados internacionais (tabela acima).', { x: cm.escala.filter(x => !/informado/i.test(x.origem)).map(x => x.rotulo.toLocaleLowerCase()).join(', ') })] : []),
      cm.moeda !== 'USD' ? t('Atualizar o câmbio na data da aprovação.') : '', cm.rede ? '' : t('Informar o nome da rede de ensino responsável pelo plano.')]} />
  </> });
  pags.push({ etapa: 0, tela: t('Prioridades e desafios'), kicker: kick(0, t('Prioridades e desafios')),
    titulo: t('{d} concentra {p} do custo dos {n} desafios escolhidos', { d: (multi ? topD.nomeFrente + ' · ' : '') + topD.nome, p: pctT(topD.total / (r.desafios.reduce((a, x) => a + x.total, 0) || 1)), n: r.desafios.length }), corpo: <>
    <Bloco tit={t('Prioridades escolhidas')}><ul className="rp5-cartoes">{cm.prioridades.map(p => <li key={p.frente}><b>{p.nome}</b><span>{p.desc}</span><small>{f(p.valor)} · {t('{n} desafios', { n: r.desafios.filter(d => d.frente === p.frente).length })}</small></li>)}</ul></Bloco>
    <Bloco tit={t('Desafios escolhidos e quanto custam')}><BarrasH f={f} itens={desOrd.map(d => ({ rotulo: (multi ? d.nomeFrente + ' · ' : '') + d.nome, sub: c.desafios.find(x => x.frente === d.frente && x.nome === d.nome)?.motivo, valor: d.total, nota: pctT(d.pct), forte: d === topD }))} /></Bloco>
    <Gestao itens={[t('Nomear um responsável por prioridade.'), cm.prioridades.length > 1 ? t('Coordenar as prioridades num comitê único, com um calendário comum.') : '', t('Começar pelo desafio de maior custo: {d}.', { d: topD.nome })]} />
  </> });

  // ---------------- etapa 2 · desafios (categorias e opções de cada desafio; fases no fim, quando houver)
  const tarefasCat = (cs: CmCategoria[]) => cs.map(x => x.referencias ? (x.referencias === 1 ? t('Pedir cotação para a opção de {n} ({v}), que hoje usa preço de referência.', { n: x.n + ' ' + x.nome, v: f(x.refValor) }) : t('Pedir cotação para as {k} opções de {n} ({v}), que hoje usam preço de referência.', { k: x.referencias, n: x.n + ' ' + x.nome, v: f(x.refValor) })) : '').filter(Boolean);
  if (modo === 'desafio') {
    const porDes: { frente: FrenteDecisao; nome: string; cats: CmCategoria[] }[] = [];
    for (const x of cm.categorias) { let g = porDes.find(d => d.frente === x.frente && d.nome === x.desafio); if (!g) { g = { frente: x.frente, nome: x.desafio, cats: [] }; porDes.push(g); } g.cats.push(x); }
    porDes.forEach((g, gi) => {
      const v = g.cats.reduce((a, x) => a + x.tot.total, 0), topC = g.cats.slice().sort((a, b) => b.tot.total - a.tot.total)[0];
      const vt = { k: g.cats.reduce((a, x) => a + x.tot.k, 0), x: g.cats.reduce((a, x) => a + x.tot.x, 0), u: g.cats.reduce((a, x) => a + x.tot.u, 0) };
      pags.push({ etapa: 1, tela: nf(g.frente) + g.nome, ...(gi ? {} : { secao: kick(1), sub: t('Uma página por desafio: categorias, opções e custos') }), kicker: kick(1, nf(g.frente) + g.nome),
        titulo: g.cats.length > 1 ? t('{d} custa {v}; {c} responde por {p}', { d: g.nome, v: f(v), c: topC.n + ' ' + topC.nome, p: pctT(topC.tot.total / (v || 1)) }) : t('{d} custa {v}', { d: g.nome, v: f(v) }), corpo: <>
        <Bloco tit={t('O que foi decidido')}><ul className="rp5-cats">{g.cats.map((x, k) => <li key={x.n}><span className="rp4s-obj-n">{x.n}</span><span><b>{x.nome}</b><small>{x.objetivo}</small></span><em>{x.frente === 'letramento' && k > 0 ? '' : x.meta}</em></li>)}</ul></Bloco>
        <Bloco tit={t('Quanto custa')}><BarrasH f={f} itens={g.cats.slice().sort((a, b) => b.tot.total - a.tot.total).map(x => ({ rotulo: x.n + ' ' + x.nome, sub: (x.linhas.length === 1 ? t('1 opção') : t('{n} opções', { n: x.linhas.length })) + (x.lote ? ' · ' + x.lote.natureza : ''), valor: x.tot.total, nota: pctT(x.tot.total / (v || 1)), forte: x === topC }))} />
          <p className="rp-nota">{tipos(vt)}</p></Bloco>
        <Gestao itens={[...tarefasCat(g.cats).slice(0, 2), ...[...new Set(g.cats.map(x => x.lote ? t('{n}: {a}.', { n: x.lote.natureza, a: x.lote.abordagem.toLocaleLowerCase() }) : ''))].filter(Boolean).slice(0, 2)]} />
      </> });
    });
  } else {
    cm.categorias.forEach((x, ci) => {
      const ls = x.linhas.slice().sort((a, b) => (b.v?.total || 0) - (a.v?.total || 0)), topO = ls[0];
      pags.push({ etapa: 1, tela: nf(x.frente) + x.desafio + ' · ' + x.n + ' ' + x.nome, ...(ci ? {} : { secao: kick(1), sub: t('Uma página por categoria: opções, equipe e custos') }), kicker: kick(1, nf(x.frente) + x.desafio),
        titulo: ls.length > 1 ? t('{c} custa {v}; {o} responde por {p}', { c: x.n + ' ' + x.nome, v: f(x.tot.total), o: noMeioT(topO.nome), p: pctT((topO.v?.total || 0) / (x.tot.total || 1)) }) : t('{c} custa {v}', { c: x.n + ' ' + x.nome, v: f(x.tot.total) }), corpo: <>
        <Bloco tit={t('O que foi decidido')}>{x.objetivo ? <p className="rp5-objetivo">{x.objetivo}</p> : null}{x.meta ? <p className="rp5-meta"><b>{t('Meta')}:</b> {x.meta}</p> : null}</Bloco>
        <Bloco tit={t('Quanto custa')}>
          {ls.length > 2 && ls.length <= 5 ? <BarrasH f={f} itens={ls.map((l, k) => ({ rotulo: l.nome, sub: l.equipe ? t('{p} pessoas · {f} FTE', { p: l.equipe.pessoas, f: l.equipe.fte }) + (l.equipe.meses ? ' × ' + t('{n} meses', { n: l.equipe.meses }) : '') : l.comps.slice(0, 2).map(cp => cp.valor ? cp.rotulo + ': ' + cp.valor : cp.rotulo).join(' · '), valor: l.v?.total || 0, nota: l.status === 'informado' ? t('Informado') : t('Referência'), forte: k === 0 }))} /> : null}
          <table className="rp-tabela rp-tabela--num rp5-opcoes"><thead><tr><th scope="col">{t('Opção')}</th><th scope="col">{t('Investimento')}</th><th scope="col">{t('Operação')}</th><th scope="col">{t('Utilidades')}</th><th scope="col">{t('Total')}</th></tr></thead>
            <tbody>{ls.map(l => <tr key={l.id}><th scope="row">{l.nome}</th><td>{f(l.v?.k || 0)}</td><td>{f(l.v?.x || 0)}</td><td>{f(l.v?.u || 0)}</td><td><b>{f(l.v?.total || 0)}</b></td></tr>)}
              <tr className="rp-linha-total"><th scope="row">{t('Total da categoria')}</th><td>{f(x.tot.k)}</td><td>{f(x.tot.x)}</td><td>{f(x.tot.u)}</td><td>{f(x.tot.total)}</td></tr></tbody></table></Bloco>
        <Gestao itens={[...tarefasCat([x]), x.lote ? t('Contratar como {n}: {a}.', { n: x.lote.natureza.toLocaleLowerCase(), a: x.lote.abordagem.toLocaleLowerCase() }) : '',
          x.equipe ? t('Confirmar o tamanho das equipes de referência com a área técnica.') : '']} />
      </> });
    });
  }
  // tela de fases (só quando a ferramenta tem fases: Educando sobre a IA)
  for (const fr of r.frentes) {
    const fs = cm.fases.filter(x => x.frente === fr);
    if (!fs.length) continue;
    const tot = fs.reduce((a, x) => a + x.valor, 0), fm = fs.slice().sort((a, b) => b.valor - a.valor)[0];
    pags.push({ etapa: 1, tela: t('Fases'), kicker: kick(1, nf(fr) + t('Fases')),
      titulo: t('{n} fases em {m} meses; a {f} concentra {p} do custo e leva o alcance a {a}%', { n: fs.length, m: fs.reduce((a, x) => a + x.meses, 0), f: fm.nome.toLocaleLowerCase(), p: pctT(fm.valor / (tot || 1)), a: fm.alcance }), corpo: <>
      <Bloco tit={t('O que foi decidido')}><LinhaFases fases={fs} f={f} /></Bloco>
      <Bloco tit={t('Quanto custa')}><BarrasH f={f} itens={fs.map(x => ({ rotulo: x.nome, sub: t('{m} meses · alcance de {p}%', { m: x.meses, p: x.alcance }), valor: x.valor, nota: pctT(x.valor / (tot || 1)), forte: x === fm }))} /></Bloco>
      <Gestao itens={[t('Passar à fase seguinte só com os resultados da anterior.'), t('Confirmar o calendário das fases com a rede antes de contratar.')]} />
    </> });
  }

  // ---------------- etapa 3 · custos adicionais
  const adMax = r.adicionais.reduce((m, x, i, arr) => (x.valor || 0) > (arr[m].valor || 0) ? i : m, 0);
  pags.push({ etapa: 2, tela: t('Custos adicionais'), secao: kick(2), sub: t('Viagens, overhead, taxa e a rota de contratação'), kicker: kick(2),
    titulo: t('Viagens, overhead e taxa somam {v}, {p} do total', { v: f(c.adicionais), p: pctT(c.adicionais / (r.d.total || 1)) }), corpo: <>
    <Bloco tit={t('O que foi decidido')}><dl className="rp-pares rp-pares--linha">
      <div><dt>{t('Rota de contratação')}</dt><dd>{r.d.taxa.rota || t('A decidir')}{r.d.taxa.decidida ? '' : ' (' + t('a decidir') + ')'}</dd></div>
      <div><dt>{t('Taxa administrativa')}</dt><dd>{r.d.taxa.valor > 0 ? r.d.taxa.pct + '%' : t('Não se aplica')}</dd></div>
    </dl></Bloco>
    <Bloco tit={t('Quanto custa')}><BarrasH f={f} itens={r.adicionais.map((a, k) => ({ rotulo: a.rotulo, sub: a.base.join(' · '), valor: a.valor || 0, forte: k === adMax }))} /></Bloco>
    <Gestao itens={[r.d.taxa.decidida ? '' : t('Decidir a rota de contratação. A taxa muda o total em até {v}.', { v: f(r.d.taxa.valor) }), t('Confirmar com a área de orçamento os percentuais de viagens e overhead.')]} />
  </> });

  // ---------------- plano: custo no tempo, cronograma e decisões, riscos e metas
  const quemDecide = <Bloco tit={t('Quem decide')}><ul className="rp-lista rp4c-compacta rp4s-duascol">{c.governanca.map(g => <li key={g.papel}><b>{g.papel}:</b> {g.faz}</li>)}</ul></Bloco>;
  const anoMax = c.anos.slice().sort((a, b) => b.v.total - a.v.total)[0];
  pags.push({ etapa: 3, tela: t('Custo no tempo'), secao: kick(3), sub: t('Custo por ano, cronograma, decisões, riscos e metas'), kicker: kick(3, t('Custo no tempo')),
    titulo: t('{a} concentra {p} do custo; depois do mês {m}, {v} por ano continuam se tudo seguir', { a: anoMax.rotulo, p: pctT(anoMax.v.total / (r.d.total || 1)), m: r.meses, v: f(c.depois.total) }), corpo: <>
    <Bloco tit={t('Quanto custa, por ano')}><ColunasAnos c={c} f={f} /><TabelaAnos c={c} r={r} F={f} /><p className="rp-nota rp4s-nota">{c.premissasPerfil.join(' ')}</p></Bloco>
    <Gestao itens={[t('Prever no orçamento anual o que continua depois do mês {m} ({v} por ano).', { m: r.meses, v: f(c.depois.total) })]} />
    {c.marcos.length > 12 ? quemDecide : null}
  </> });
  pags.push({ etapa: 3, tela: t('Cronograma e decisões'), kicker: kick(3, t('Cronograma e decisões')),
    titulo: t('Um portão antes de contratar, revisões a cada 6 meses e a decisão de continuar no mês {m}', { m: r.meses }), corpo: <>
    <Bloco tit={t('Pontos de decisão')}><ol className="rp4s-pontos">{[
      { q: t('Mês 0 · aprovação'), o: r.d.premissas.filter(x => x.alerta).map(x => x.rotulo + ': ' + x.status.toLocaleLowerCase()).join('; ') || t('Premissas confirmadas') },
      { q: t('Antes de contratar'), o: r.d.condicoes.map(x => x.titulo).join('; ') },
      { q: t('A cada 6 meses'), o: t('Comparar custo real e entregas com o plano') },
      { q: t('Mês {m} · continuidade', { m: r.meses }), o: t('Decidir o que continua ({v} por ano)', { v: f(c.depois.total) }) },
    ].map((x, k) => <li key={x.q} className={k === 0 ? 'is-forte' : undefined}><b>{x.q}</b><span>{x.o}</span></li>)}</ol></Bloco>
    <Bloco tit={t('Quando cada categoria tem custo')}><Gantt c={c} marcos={c.marcos} r={r} /></Bloco>
    {c.marcos.length <= 12 ? quemDecide : null}
  </> });
  pags.push({ etapa: 3, tela: t('Riscos e metas'), kicker: kick(3, t('Riscos e metas')),
    titulo: riscosV[0] ? t('Maior risco: {r} ({v}); o plano dá certo se cumprir {n} metas', { r: noMeioT(riscosV[0].risco), v: riscosV[0].exposicao, n: c.indicadores.length }) : t('Riscos e metas'), corpo: <>
    {riscosV.length ? <Bloco tit={t('Quanto cada risco pode custar')}><BarrasH f={f} itens={riscosV.slice(0, 4).map((x, k) => ({ rotulo: x.risco, valor: x.valor || 0, valorTxt: x.exposicao, forte: k === 0 }))} /></Bloco> : null}
    <Bloco tit={t('Registro de riscos')}><table className="rp-tabela rp4c-riscos"><thead><tr><th scope="col">{t('Risco')}</th><th scope="col">{t('Quando agir')}</th><th scope="col">{t('Mitigação')}</th><th scope="col">{t('Responsável sugerido')}</th></tr></thead>
      <tbody>{c.riscos.map(x => <tr key={x.risco}><th scope="row">{x.risco}</th><td>{x.quando}</td><td>{x.mitigacao}</td><td>{x.dono}</td></tr>)}</tbody></table></Bloco>
    {c.riscos.length + c.indicadores.length <= 13 ? <Bloco tit={t('Como saber se deu certo')}><table className="rp-tabela rp4c-aval"><tbody>{c.indicadores.map(x => <tr key={x.oque}><th scope="row">{x.oque}</th><td>{x.como}</td><td>{x.quando}</td></tr>)}</tbody></table></Bloco> : null}
  </> });
  if (c.riscos.length + c.indicadores.length > 13) pags.push({ etapa: 3, tela: t('Riscos e metas'), kicker: kick(3, t('Riscos e metas')), titulo: t('O plano dá certo se cumprir {n} metas até o mês {m}', { n: c.indicadores.length, m: r.meses }), corpo: <>
    <Bloco tit={t('Como saber se deu certo')}><table className="rp-tabela rp4c-aval"><tbody>{c.indicadores.map(x => <tr key={x.oque}><th scope="row">{x.oque}</th><td>{x.como}</td><td>{x.quando}</td></tr>)}</tbody></table></Bloco>
  </> });

  // ---------------- anexos
  const linhasA = cm.categorias.flatMap(x => x.linhas.map(l => ({ x, l })));
  equilibrar(linhasA, 16, 13).forEach((ls, i) => pags.push({ ...(i ? {} : { secao: t('Anexo A') + ' ' + t('A conta de cada opção'), sub: t('Quantidade × preço, equipe, fonte e situação de cada opção') }), kicker: t('Anexo A'), titulo: i ? t('A conta de cada opção (continuação)') : t('A conta de cada uma das {n} opções', { n: linhasA.length }), corpo: <>
    {i ? null : <><p className="rp-rotulo">{t('Como o total se forma')}</p><ComoForma r={r} F={F} /></>}
    <ul className="rp5-contas">{ls.map(({ x, l }, k) => <li key={x.frente + x.n + l.id + k}><span className="rp4s-obj-n">{x.n}</span>
      <span><b>{l.nome}</b><small>{(l.equipe ? [t('{p} pessoas · {f} FTE', { p: l.equipe.pessoas, f: l.equipe.fte }) + (l.equipe.meses ? ' × ' + t('{n} meses', { n: l.equipe.meses }) : '')] : l.comps.map(cp => cp.valor ? cp.rotulo + ': ' + cp.valor : cp.rotulo)).join(' · ')}</small></span>
      <em>{l.status === 'informado' ? t('Informado') : t('Referência')}</em><b className="rp-num">{f(l.v?.total || 0)}</b></li>)}</ul>
  </> }));
  const equipes = cm.categorias.flatMap(x => x.linhas.filter(l => l.equipe).map(l => ({ x, l })));
  pags.push({ secao: t('Anexo B') + ' ' + t('Equipes, salários e encargos'), sub: t('A base de custeio das pessoas'), kicker: t('Anexo B'), titulo: t('Equipes, salários e encargos'), corpo: <>
    {cm.bases.map(b => <Bloco key={b.frente + b.desafio + b.base.titulo} tit={nf(b.frente) + b.base.titulo}><dl className="rp-pares rp-pares--linha rp5-base">{b.base.itens.map(it => <div key={it.rotulo}><dt>{it.rotulo}</dt><dd>{it.valor}</dd></div>)}</dl></Bloco>)}
  </> });
  equilibrar(equipes, 30, 30).forEach((eq, i) => eq.length ? pags.push({ kicker: t('Anexo B'), titulo: i ? t('Equipes de referência (continuação)') : t('Equipes de referência por opção'), corpo: <>
    <table className="rp-tabela rp5-opcoes"><tbody>{eq.map(({ x, l }) => <tr key={x.frente + x.n + l.id}><th scope="row"><b>{x.n}</b> {nf(x.frente) + l.nome}</th><td>{t('{p} pessoas · {f} FTE', { p: l.equipe!.pessoas, f: l.equipe!.fte })}</td><td>{l.equipe!.meses ? t('{n} meses', { n: l.equipe!.meses }) : '—'}</td></tr>)}</tbody></table>
  </> }) : null);
  pags.push({ secao: t('Anexo C') + ' ' + t('Premissas e fontes'), sub: t('De onde vem cada número'), kicker: t('Anexo C'), titulo: t('Premissas e fontes'), corpo: <>
    <Bloco tit={t('Premissas a confirmar')}><ul className="rp-lista rp4c-compacta">{r.d.premissas.map(x => <li key={x.rotulo}><b>{x.rotulo}:</b> {x.hoje}</li>)}{cm.notas.map(n => <li key={n}>{n}</li>)}</ul></Bloco>
    <Bloco tit={t('Como o custo foi distribuído no tempo')}><ul className="rp-lista rp4c-compacta">{c.premissasPerfil.map(x => <li key={x}>{x}</li>)}</ul></Bloco>
    {cm.fontes.length ? <Bloco tit={t('Fontes')}><ul className="rp-lista rp4c-compacta rp5-fontes">{cm.fontes.slice(0, 18).map(x => <li key={x.titulo}>{t(x.titulo)}{x.url ? <span className="rp-sub">{x.url}</span> : null}</li>)}</ul></Bloco> : null}
  </> });
  pags.push({ secao: t('Anexo D') + ' ' + t('Todas as {n} ações', { n: r.d.acoes.length }), sub: t('Cada ação do plano, por quando é necessária'), kicker: t('Anexo D'), titulo: t('Todas as {n} ações', { n: r.d.acoes.length }), corpo: <>
    <p>{t('As {n} ações que o plano gerou a partir das suas respostas, na ordem em que são necessárias.', { n: r.d.acoes.length })} <b className="rp-alta-txt">{t('{k} são de alta prioridade.', { k: r.d.acoes.filter(a => a.alta).length })}</b></p>
    <Checklist r={r} alta={t('ALTA')} />
  </> });

  const sum = pags.map((p, i) => ({ p, n: i + 3 })).filter(x => x.p.secao);
  const Rod = ({ n }: { n: number }) => <footer className="rp1-rodape"><span className="rp-mono">{dois(n)}</span> / <b>{r.titulo}</b> | {t('Plano em camadas')}</footer>;
  return <div className="rp-doc rp-v1 rp-v4c rp-v5">
    <section className="rp-pagina rp1-capa">
      <div className="rp1-capa-topo"><Logos claro /><span className="rp-mono">{hoje()}</span></div>
      <div className="rp1-capa-meio"><p className="rp-mono rp-kicker">{t('Plano em camadas')}</p><h1>{r.titulo}</h1>
        <p className="rp1-capa-sub">{t('Plano de compra de IA')}{r.local ? ' · ' + r.local : ''}</p></div>
      <span className="rp-deco rp-deco--capa" aria-hidden="true" />
      <div className="rp1-capa-pe"><b>AI in Education Procurement Tool</b><span className="rp-mono">{t('versão')} {VERSAO}</span></div>
    </section>
    <section className="rp-pagina rp1-sumario">
      <span className="rp-deco rp-deco--sumario" aria-hidden="true" />
      <h2 className="rp1-sumario-tit">{t('Sumário')}</h2>
      <ol className="rp1-indice rp5-indice">{sum.map((x, i) => <li key={x.p.secao} className={i === 0 ? 'is-forte' : undefined}><span><b>{x.p.secao}</b><small>{x.p.sub}</small></span><span className="rp-mono">{dois(x.n)}</span></li>)}</ol>
    </section>
    {pags.map((p, i) => <section key={i} className="rp-pagina"><Faixa kicker={p.kicker} titulo={p.titulo} />{p.etapa !== undefined ? <Trilha atual={p.etapa} tela={p.tela} /> : null}<div className="rp1-corpo">{p.corpo}</div><Rod n={i + 3} /></section>)}
  </div>;
}

/* =============================== v2 · resumo para decisão =============================== */
const SECOES_V2 = () => [t('A decisão'), t('O dinheiro'), t('Os riscos'), t('Como comprar'), t('Como executar'), t('Checklist')];
function Lateral({ r, atual }: { r: Relatorio; atual: number }) {
  return <aside className="rp2-lado"><Logos /><p className="rp2-lado-tit">{r.titulo}</p><p className="rp-mono rp2-lado-data">{t('Resumo para decisão')} · {hoje()}</p>
    <ol>{SECOES_V2().map((s, i) => <li key={s} className={i === atual ? 'is-atual' : undefined}><span>{i + 1}</span><span>{s}</span><span className="rp-mono">{dois(i + 3)}</span></li>)}</ol></aside>;
}
function Pagina2({ r, n, kicker, titulo, lead, children }: { r: Relatorio; n: number; kicker: string; titulo: string; lead?: string; children: React.ReactNode }) {
  return <section className="rp-pagina rp2-pagina"><Lateral r={r} atual={n - 1} />
    <div className="rp2-corpo">
      <p className="rp2-kicker"><span>{n}</span><span className="rp-mono">{kicker}</span></p>
      <h2>{titulo}</h2>{lead ? <p className="rp2-lead">{lead}</p> : null}
      {children}
      <footer className="rp2-rodape"><span><span className="rp-mono">{dois(n + 2)}</span> · {r.titulo} | {t('Resumo para decisão')}</span><span>{r.local}</span></footer>
    </div>
  </section>;
}
function V2({ r, f, F }: { r: Relatorio; f: F; F: F }) {
  const maxD = Math.max(...r.desafios.map(d => d.total), 1), etp = etapas(r, f);
  return <div className="rp-doc rp-v2">
    <section className="rp-pagina rp2-capa">
      <div className="rp2-capa-topo"><Logos /><span className="rp-mono">{hoje()}</span></div>
      <div className="rp2-capa-meio"><p className="rp-mono rp-kicker">{t('Resumo para decisão')} · {t('Plano de compra de IA')}</p><h1>{r.titulo}</h1><p className="rp2-capa-sub">{r.local || t('País a definir')}</p></div>
      <div className="rp2-capa-graf"><p className="rp-mono rp-kicker">{t('Para onde vai o custo de {v}, por desafio', { v: f(r.d.total) })}</p>
        <ol className="rp-cats">{r.desafios.map((d, i) => <li key={d.frente + d.nome} className={d.total === maxD ? 'is-forte' : undefined}><span className="rp-cats-n">{i + 1}</span><span className="rp-cats-nome">{(r.frentes.length > 1 ? d.nomeFrente + ' · ' : '') + d.nome} · {f(d.total)}</span><Barra v={d.total} max={maxD} forte={d.total === maxD} /></li>)}</ol></div>
      <div className="rp2-capa-pe"><span><b>AI in Education Procurement Tool</b> · {t('Valores ilustrativos; as opiniões são da ferramenta, não da UNESCO')}</span><span className="rp-mono">{t('versão')} {VERSAO}</span></div>
    </section>
    <section className="rp-pagina rp2-indice">
      <div className="rp2-indice-topo"><span className="rp-deco rp-deco--sumario" aria-hidden="true" /><h2>{t('Sumário')}</h2>
        <ol>{SECOES_V2().map((s, i) => <li key={s}><span>{i + 1}</span><span>{s}</span><span className="rp-mono">{dois(i + 3)}</span></li>)}</ol></div>
      <div className="rp2-minuto"><p className="rp-mono rp-kicker">{t('O plano em um minuto')}</p>
        <ol>{umMinuto(r, f).map((x, i) => <li key={i}><span>{i + 1}</span><span>{x}</span></li>)}</ol>
        <p className="rp-nota">{t('Este resumo condensa o plano que a ferramenta gerou em {d}. O plano completo continua sendo a referência para cada resposta e cálculo.', { d: hoje() })}</p></div>
    </section>
    <Pagina2 r={r} n={1} kicker={t('A decisão')} titulo={r.manchete} lead={r.recomendacao}>
      <div className="rp2-decisao">
        <div className="rp-decisao"><p className="rp-decisao-tit">{t('Decisão pedida')}</p><ol>{r.decisoes.map(x => <li key={x.texto}><b>{x.texto}.</b><span>{x.efeito}</span></li>)}</ol></div>
        <div className="rp2-kpis">{kpis(r, f).map(k => <div key={k.r}><b>{k.v}</b><span>{k.r}</span></div>)}<p className="rp-nota">{notaOrcamento(r, f)}</p></div>
      </div>
      {r.d.maior ? <><p className="rp-mono rp-kicker">{t('Por que cotar primeiro')}</p><p><b>{t('{x} é {p} do custo, {v}.', { x: r.d.maior.nome, p: pct(r.d.maior.pct), v: f(r.d.maior.valor) })}</b> {r.d.maior.estimado ? t('O valor é um preço de referência: peça uma cotação real antes de aprovar.') : t('O valor foi informado no caso.')}</p></> : null}
      <p className="rp-mono rp-kicker">{t('Prontidão hoje')}</p>
      <div className="rp2-tres">
        <div><b>{r.d.premissas.filter(p => p.alerta).length}</b><span>{t('premissas a decidir ou cotar')}</span></div>
        <div><b>{r.d.condicoes.length}</b><span>{t('condições antes de qualquer contrato')}</span></div>
        <div><b>{r.d.acoes.filter(a => a.alta).length}</b><span>{t('ações de alta prioridade')}</span></div>
      </div>
    </Pagina2>
    <Pagina2 r={r} n={2} kicker={t('O dinheiro')} titulo={t('{p} do custo é operação e custo de utilidades.', { p: pct(r.d.recorrentePct) })} lead={t('São {v} por mês em operação e custo de utilidades, durante os {n} meses do plano.', { v: f(r.d.mensal), n: r.meses })}>
      <p className="rp-mono rp-kicker">{r.porTipo ? t('Custo por tipo, {m}', { m: r.moeda }) : t('Custo por fase, {m}', { m: r.moeda })}</p>
      <Colunas r={r} f={f} /><TabelaCusto r={r} F={F} f={f} /><p className="rp-nota">{notaOrcamento(r, f)}</p>
      <p className="rp-mono rp-kicker">{t('Custo por categoria')}</p><Categorias r={r} f={f} max={8} />
    </Pagina2>
    <Pagina2 r={r} n={3} kicker={t('Os riscos')} titulo={r.d.premissas.length === 1 ? t('Uma premissa precisa ser confirmada antes de aprovar.') : t('{n} premissas precisam ser confirmadas antes de aprovar.', { n: r.d.premissas.length })}>
      <p className="rp-mono rp-kicker">{t('O que confirmar')}</p><Premissas r={r} />
      <div className="rp-duas">
        <div><p className="rp-mono rp-kicker">{t('Riscos')}</p><Riscos r={r} /></div>
        <div><p className="rp-mono rp-kicker">{t('O que mais muda o total')}</p><p className="rp-nota">{t('Cada premissa mudada, as demais fixas')}</p><Tornado r={r} f={f} /></div>
      </div>
    </Pagina2>
    <Pagina2 r={r} n={4} kicker={t('Como comprar')} titulo={t('Compre em etapas e deixe as condições prontas antes de assinar.')}>
      <dl className="rp-pares rp-pares--linha">
        <div><dt>{t('Rota')}</dt><dd>{r.d.taxa.rota || t('A decidir')}</dd></div>
        <div><dt>{t('Taxa administrativa')}</dt><dd>{r.d.taxa.valor > 0 ? t('{p}% · {v}', { p: r.d.taxa.pct, v: f(r.d.taxa.valor) }) : t('Não se aplica')}</dd></div>
        <div><dt>{t('Situação')}</dt><dd>{r.d.taxa.decidida ? t('Decidida no caso') : t('A decidir')}</dd></div>
      </dl>
      {r.d.maior?.estimado ? <p className="rp-chamada"><b>{r.d.maior.salarios ? t('Estimativa não é cotação.') : t('Preço de referência não é cotação.')}</b> {(r.d.maior.salarios ? t('{x} é calculado com salários do país e uma equipe de referência; o custo depende da equipe, dos prazos e dos salários. Valide-os antes de contratar.', { x: r.d.maior.nome }) : t('{x} usa um preço de referência, igual para todos os países. Peça uma cotação real antes de contratar.', { x: r.d.maior.nome }))}</p> : null}
      <p className="rp-mono rp-kicker">{t('O que precisa estar pronto antes do contrato')}</p><Condicoes r={r} f={f} />
      {r.adicionais.length ? <><p className="rp-mono rp-kicker">{t('Custos adicionais')}</p><Adicionais r={r} f={f} /></> : null}
    </Pagina2>
    <Pagina2 r={r} n={5} kicker={t('Como executar')} titulo={t('Avance em etapas e só passe à próxima quando a anterior mostrar resultado.')}>
      <div className="rp-duas">
        <ol className="rp-linha-tempo">{etp.map(e => <li key={e.rotulo} className={e.forte ? 'is-forte' : undefined}><b>{e.rotulo}</b><span>{e.sub}</span>{e.portao ? <em>{e.portao}</em> : null}</li>)}</ol>
        <div><p className="rp-mono rp-kicker">{t('Governança e condições')}</p><ul className="rp-lista">{r.d.condicoes.map(c => <li key={c.titulo}><b>{c.titulo}.</b> {c.texto}</li>)}</ul></div>
      </div>
      <p className="rp-mono rp-kicker">{t('Acompanhamento')}</p>
      <table className="rp-tabela"><tbody>{r.d.acoes.filter(a => a.efeito === 'revisoes' || a.efeito === 'mensal').map(a => <tr key={a.texto}><th scope="row">{a.texto}</th><td>{a.quando}</td></tr>)}</tbody></table>
    </Pagina2>
    <Pagina2 r={r} n={6} kicker={t('Checklist')} titulo={t('Todas as {n} ações, na ordem em que você precisa delas.', { n: r.d.acoes.length })}>
      <Checklist r={r} alta={t('ALTA')} />
    </Pagina2>
  </div>;
}

/* =============================== v3 · caso de negócio (Tesouro) =============================== */
const P = ({ n, children }: { n: string; children: React.ReactNode }) => <div className="rp3-p"><span>{n}</span><div>{children}</div></div>;
function Capitulo3({ n, titulo, pag, children }: { n: string; titulo: string; pag: number; children: React.ReactNode }) {
  return <section className="rp-pagina rp3-pagina"><p className="rp3-cap">{n}</p><h2 className="rp3-tit">{titulo}</h2>{children}<footer className="rp3-pag">{pag}</footer></section>;
}
function V3({ r, f, F }: { r: Relatorio; f: F; F: F }) {
  const caps = [[t('Capítulo {n}', { n: 1 }), t('Caso estratégico')], [t('Capítulo {n}', { n: 2 }), t('Caso econômico')], [t('Capítulo {n}', { n: 3 }), t('Caso comercial')],
    [t('Capítulo {n}', { n: 4 }), t('Caso financeiro')], [t('Capítulo {n}', { n: 5 }), t('Caso de gestão')], [t('Anexo A'), t('Ações')]];
  const etp = etapas(r, f);
  return <div className="rp-doc rp-v3">
    <section className="rp-pagina rp3-capa"><Logos /><div className="rp3-capa-meio"><h1>{r.titulo}</h1><p>{t('Sumário do caso de negócio')}</p></div><p className="rp3-capa-data">{mesAno()}</p></section>
    <section className="rp-pagina rp3-notas"><div>
      <p className="rp3-notas-tit">AI in Education Procurement Tool</p>
      <p>{t('Este resumo foi preparado a partir do plano que a ferramenta gerou em {d}{l}. O plano completo continua sendo a referência para cada resposta e cálculo.', { d: hoje(), l: r.local ? ' (' + r.local + ')' : '' })}</p>
      <p>{t('Os valores são estimativas em {m}. Troque-os por cotações e dados locais antes da aprovação.', { m: r.moeda })}</p>
      <p>{t('Projeto ligado à Cátedra UNESCO UNITWIN de Inteligência Artificial Desplugada na Educação e ao IA.EDU. As designações empregadas e a apresentação do material nesta ferramenta não implicam a expressão de qualquer opinião da UNESCO.')}</p>
      <p className="rp3-versao">{t('Versão')} {VERSAO}</p></div><footer className="rp3-pag">2</footer></section>
    <section className="rp-pagina rp3-pagina"><h2 className="rp3-tit">{t('Sumário')}</h2>
      <table className="rp3-indice"><tbody><tr><td /><td><b>{t('Resumo')}</b></td><td>4</td></tr>
        {caps.map(([a, b], i) => <tr key={b}><td>{a}</td><td><b>{b}</b></td><td>{i + 5}</td></tr>)}</tbody></table><footer className="rp3-pag">3</footer></section>
    <section className="rp-pagina rp3-pagina"><h2 className="rp3-tit">{t('Resumo')}</h2>
      {umMinuto(r, f).map((x, i) => <P key={i} n={'S.' + (i + 1)}>{x}</P>)}
      <h3 className="rp3-sec">{t('Decisão pedida')}</h3>
      <P n={'S.' + (umMinuto(r, f).length + 1)}>{t('Pede-se aprovação para:')}<ul>{r.decisoes.map(x => <li key={x.texto}>{x.texto.charAt(0).toLocaleLowerCase() + x.texto.slice(1)} ({x.efeito})</li>)}</ul></P>
      <footer className="rp3-pag">4</footer></section>
    <Capitulo3 n={caps[0][0]} titulo={caps[0][1]} pag={5}>
      <h3 className="rp3-sec">{t('O que o plano enfrenta')}</h3>
      <P n="1.1">{t('O plano reúne {d} desafios e {c} categorias de custo escolhidos no caso, em {n} meses.', { d: r.desafios.length, c: r.categorias.length, n: r.meses })}</P>
      <P n="1.2">{t('Os desafios são:')}<ul>{r.desafios.map(d => <li key={d.frente + d.nome}>{(r.frentes.length > 1 ? d.nomeFrente + ' · ' : '') + d.nome}: {d.categorias.map(c => c.nome).join('; ')}</li>)}</ul></P>
      {r.escala ? <><h3 className="rp3-sec">{t('Escopo')}</h3><P n="1.3">{r.escala.itens.map(x => x.rotulo + ': ' + x.valor).join(' · ')}.</P></> : null}
      <h3 className="rp3-sec">{t('Prontidão')}</h3>
      <P n={r.escala ? '1.4' : '1.3'}>{r.d.premissas.length === 1 ? t('Uma premissa precisa ser confirmada antes de aprovar.') : t('{n} premissas precisam ser confirmadas antes de aprovar.', { n: r.d.premissas.length })}</P>
      <p className="rp3-tab">{t('Tabela {n}', { n: '1.A' })} {t('Premissas a confirmar')}</p><Premissas r={r} classe="rp3-t" />
    </Capitulo3>
    <Capitulo3 n={caps[1][0]} titulo={caps[1][1]} pag={6}>
      <h3 className="rp3-sec">{t('Onde vai o dinheiro')}</h3>
      <P n="2.1">{r.achados[0]?.forte} {r.achados[0]?.texto}</P>
      <p className="rp3-tab">{t('Tabela {n}', { n: '2.A' })} {t('Custo por desafio')}</p>
      <table className="rp-tabela rp-tabela--num rp3-t"><thead><tr><th scope="col">{t('Desafio')}</th><th scope="col">{t('Categorias')}</th><th scope="col">{t('Custo')}</th><th scope="col">{t('Parte')}</th></tr></thead>
        <tbody>{r.desafios.map(d => <tr key={d.frente + d.nome}><th scope="row">{(r.frentes.length > 1 ? d.nomeFrente + ' · ' : '') + d.nome}</th><td>{d.categorias.length}</td><td>{F(d.total)}</td><td>{pct(d.pct)}</td></tr>)}</tbody></table>
      <h3 className="rp3-sec">{t('Valor pelo dinheiro')}</h3>
      <P n="2.2">{t('Os benefícios não recebem valor em dinheiro: o plano compara o custo com o que se pretende alcançar.')}</P>
      <p className="rp3-tab">{t('Tabela {n}', { n: '2.B' })} {t('Medidas de valor pelo dinheiro')}</p>
      <table className="rp-tabela rp-tabela--num rp3-t"><thead><tr><th scope="col">{t('Medida')}</th><th scope="col">{t('Valor')}</th></tr></thead><tbody>
        <tr><th scope="row">{t('Custo por mês')}</th><td>{f(r.d.mensal)}</td></tr>
        <tr><th scope="row">{t('Operação e utilidades')}</th><td>{pct(r.d.recorrentePct)}</td></tr>
        {r.d.maior ? <tr><th scope="row">{t('Parte do maior item')}</th><td>{pct(r.d.maior.pct)}</td></tr> : null}</tbody></table>
      <P n="2.3">{t('Antes da aprovação, os preços de referência devem ser trocados por cotações, para que as opções possam ser comparadas em bases iguais.')}</P>
    </Capitulo3>
    <Capitulo3 n={caps[2][0]} titulo={caps[2][1]} pag={7}>
      <h3 className="rp3-sec">{t('Estratégia de contratação')}</h3>
      <P n="3.1">{t('Rota considerada: {r}.', { r: r.d.taxa.rota || t('A decidir') })} {r.d.taxa.valor > 0 ? t('A taxa administrativa é de {p}% ({v}).', { p: r.d.taxa.pct, v: f(r.d.taxa.valor) }) : ''} {r.d.taxa.decidida ? '' : t('A rota ainda precisa ser decidida.')}</P>
      {r.d.maior?.estimado ? <P n="3.2">{(r.d.maior.salarios ? t('{x} é calculado com salários do país e uma equipe de referência; o custo depende da equipe, dos prazos e dos salários. Valide-os antes de contratar.', { x: r.d.maior.nome }) : t('{x} usa um preço de referência, igual para todos os países. Peça uma cotação real antes de contratar.', { x: r.d.maior.nome }))}</P> : null}
      <h3 className="rp3-sec">{t('O que precisa estar pronto antes do contrato')}</h3>
      <p className="rp3-tab">{t('Tabela {n}', { n: '3.A' })} {t('Condições')}</p><Condicoes r={r} f={f} classe="rp3-t" />
      {r.adicionais.length ? <><h3 className="rp3-sec">{t('Custos adicionais')}</h3>
        <P n="3.3">{r.adicionais.map(a => a.rotulo + ' (' + (a.valor === null ? t('falta valor') : f(a.valor)) + (a.base.length ? '; ' + a.base.join(', ') : '') + ')').join('; ')}.</P></> : null}
    </Capitulo3>
    <Capitulo3 n={caps[3][0]} titulo={caps[3][1]} pag={8}>
      <h3 className="rp3-sec">{r.porTipo ? t('Custo por tipo') : t('Custo por fase')}</h3>
      <P n="4.1">{t('O custo total do plano é {v} em {n} meses.', { v: F(r.d.total), n: r.meses })} {t('{p} do custo é operação e custo de utilidades.', { p: pct(r.d.recorrentePct) })}</P>
      <p className="rp3-tab">{t('Figura {n}', { n: '4.A' })} {r.porTipo ? t('Custo por tipo, {m}', { m: r.moeda }) : t('Custo por fase, {m}', { m: r.moeda })}</p>
      <ul className="rp3-barras">{r.periodos.map(p => <li key={p.rotulo}><span>{p.rotulo} · {p.sub}</span><Barra v={p.valor} max={Math.max(...r.periodos.map(x => x.valor), 1)} forte /><span>{f(p.valor)}</span></li>)}</ul>
      <p className="rp3-tab">{t('Tabela {n}', { n: '4.A' })} {t('Custo econômico e orçamento')}</p><TabelaCusto r={r} F={F} f={f} />
      <P n="4.2">{notaOrcamento(r, f)}</P>
      <h3 className="rp3-sec">{t('Custo por categoria')}</h3>
      <p className="rp3-tab">{t('Tabela {n}', { n: '4.B' })} {t('Custo por categoria')}</p>
      <table className="rp-tabela rp-tabela--num rp3-t"><thead><tr><th scope="col">{t('Categoria')}</th><th scope="col">{t('Total')}</th><th scope="col">{t('Parte')}</th></tr></thead>
        <tbody>{topCategorias(r, 7).map(c => <tr key={c.frente + c.n}><th scope="row">{c.n ? c.n + ' ' : ''}{c.nome}</th><td>{F(c.total)}</td><td>{pct(c.pct)}</td></tr>)}</tbody></table>
      <h3 className="rp3-sec">{t('Premissas e sensibilidade')}</h3>
      <P n="4.3">{r.d.premissas.map(p => p.rotulo + ': ' + p.hoje).join('. ')}.</P>
      <P n="4.4">{r.d.tornado.map(x => x.rotulo + ': ' + (x.alto > 0 ? '±' + f(x.alto) : '−' + f(Math.abs(x.baixo)))).join('; ')}.</P>
    </Capitulo3>
    <Capitulo3 n={caps[4][0]} titulo={caps[4][1]} pag={9}>
      <h3 className="rp3-sec">{t('Plano de entrega')}</h3>
      <P n="5.1">{t('Avance em etapas e só passe à próxima quando a anterior mostrar resultado.')}</P>
      <p className="rp3-tab">{t('Tabela {n}', { n: '5.A' })} {t('Etapas e pontos de decisão')}</p>
      <table className="rp-tabela rp3-t"><thead><tr><th scope="col">{t('Etapa')}</th><th scope="col">{t('Escopo')}</th><th scope="col">{t('Condição para continuar')}</th></tr></thead>
        <tbody>{etp.map(e => <tr key={e.rotulo}><th scope="row">{e.rotulo}</th><td>{e.sub}</td><td>{e.portao || '—'}</td></tr>)}</tbody></table>
      <h3 className="rp3-sec">{t('Gestão de riscos')}</h3>
      {r.riscos.map((g, i) => <P key={i} n={'5.' + (i + 2)}>{g.titulo ? <b>{g.titulo}. </b> : null}{g.itens.join(' ')}</P>)}
      <h3 className="rp3-sec">{t('Acompanhamento')}</h3>
      <P n={'5.' + (r.riscos.length + 2)}>{r.d.acoes.filter(a => a.efeito === 'revisoes' || a.efeito === 'mensal').map(a => a.quando + ': ' + a.texto.charAt(0).toLocaleLowerCase() + a.texto.slice(1)).join('. ')}.</P>
    </Capitulo3>
    <Capitulo3 n={caps[5][0]} titulo={caps[5][1]} pag={10}>
      <P n="A.1">{t('O plano traz {n} ações, {k} delas de alta prioridade, na ordem em que são necessárias.', { n: r.d.acoes.length, k: r.d.acoes.filter(a => a.alta).length })}</P>
      {r.gruposAcoes.map(g => <div key={g.quando}><h3 className="rp3-sec">{g.quando}</h3><ul className="rp3-lista">{g.acoes.map(a => <li key={a.texto}>{a.texto}.{a.alta ? ' (' + t('alta prioridade') + ')' : ''}</li>)}</ul></div>)}
    </Capitulo3>
  </div>;
}

/** A página do relatório: barra de ações (voltar, versões, baixar PDF) e as páginas A4. */
export function PaginaRelatorio({ versao }: { versao: VersaoRelatorio }) {
  const s = useCaso();
  const r = useMemo(() => relatorioDe(s as any, leadDe(s), m => (v: number) => moedaCurta(v, m)), [s]);
  const fz = (v: number) => moedaCurta(v, r.moeda), Fz = (v: number) => formatarMoedaEst(v, r.moeda);
  const tela = useRef<HTMLDivElement>(null);
  const [gerando, setGerando] = useState<[number, number] | null>(null);
  // v022.1: "Baixar PDF" grava o arquivo direto, sem a janela de impressão (que não funcionava para todos)
  const baixar = async () => {
    if (!tela.current || gerando) return;
    setGerando([0, tela.current.querySelectorAll('.rp-pagina').length]);
    try { await baixarRelatorioPdf(tela.current, 'AI-in-Education-procurement-plan-model-' + versao.slice(1) + '.pdf', (n, total) => setGerando([n, total])); }
    catch { window.print(); }
    finally { setGerando(null); }
  };
  return <div className="rp-tela" ref={tela}>
    <div className="rp-barra-acoes" role="toolbar" aria-label={t('Relatório')}>
      <a href={href.plano()}><span aria-hidden="true">←</span> {t('Voltar ao plano')}</a>
      <span className="rp-versoes">{(['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7'] as VersaoRelatorio[]).map(v => <a key={v} href={href.plano(('relatorio-' + v) as any)} aria-current={v === versao ? 'page' : undefined}>{t('Modelo {n}', { n: v.slice(1) })}</a>)}</span>
      <button type="button" onClick={baixar} disabled={!!gerando} aria-live="polite">{gerando ? t('Gerando o PDF… {n} de {t}', { n: gerando[0], t: gerando[1] }) : t('Baixar PDF')}</button>
    </div>
    {versao === 'v1' ? <V1 r={r} f={fz} F={Fz} /> : versao === 'v2' ? <V2 r={r} f={fz} F={Fz} /> : versao === 'v3' ? <V3 r={r} f={fz} F={Fz} /> : versao === 'v4' ? <V4 r={r} f={fz} F={Fz} /> : <VCamadas r={r} f={fz} F={Fz} modo={versao === 'v5' ? 'desafio' : 'categoria'} />}
  </div>;
}
