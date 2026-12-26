// v022.1: relatório do plano em páginas A4, nos três modelos da página "Summary - PDF" do Figma, para o Emanuel
// escolher um: v1 (caso de negócio, capa azul e faixas), v2 (resumo para decisão, com índice lateral) e v3 (caso de
// negócio no formato do Tesouro, parágrafos numerados). "Baixar PDF" grava o arquivo PDF direto (relatorioPdf.ts).
// Os dados vêm de percurso/relatorio.ts.
import { useMemo, useState, useEffect, useRef, type ReactNode } from 'react';
import { baixarRelatorioPdf } from './relatorioPdf';
import { useCaso } from '../store';
import { t } from '../percurso/textos';
import { href } from '../percurso/rota';
import { TESTE } from '../percurso/canal';
import { relatorioDe, type Relatorio } from '../percurso/relatorio';
import { formatarMoedaEst } from '../percurso/estimativasOrcamento';
import { LOC } from '../domain';
import { moedaCurta } from './CartaoCusto';
import { leadDe } from './Summary';
import { LOGOS_INICIO } from './logos';
import './relatorio.css';

export type VersaoRelatorio = 'v1' | 'v2' | 'v3' | 'v4';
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
  { v: pct(r.d.recorrentePct), r: t('É operação e custo de utilidades, que se repetem') },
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
              <tr><th scope="row">{t('Parte que se repete')}</th><td>{pct(r.d.recorrentePct)}</td></tr>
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
          {r.d.maior?.estimado ? <aside className="rp-chamada"><p className="rp-chamada-tit">{t('Preço de referência não é cotação')}</p>{t('{x} usa um preço de referência, igual para todos os países. Peça uma cotação real antes de contratar.', { x: r.d.maior.nome })}</aside> : null}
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
        <p className="rp1-frase">{t('{p} do custo de {v} é operação e custo de utilidades, que se repetem todo mês.', { p: pct(r.d.recorrentePct), v: F(r.d.total) })}</p>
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
    <Pagina2 r={r} n={2} kicker={t('O dinheiro')} titulo={t('{p} do custo se repete todo mês.', { p: pct(r.d.recorrentePct) })} lead={t('São {v} por mês em operação e custo de utilidades, durante os {n} meses do plano.', { v: f(r.d.mensal), n: r.meses })}>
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
      {r.d.maior?.estimado ? <p className="rp-chamada"><b>{t('Preço de referência não é cotação.')}</b> {t('{x} usa um preço de referência, igual para todos os países. Peça uma cotação real antes de contratar.', { x: r.d.maior.nome })}</p> : null}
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
        <tr><th scope="row">{t('Parte que se repete')}</th><td>{pct(r.d.recorrentePct)}</td></tr>
        {r.d.maior ? <tr><th scope="row">{t('Parte do maior item')}</th><td>{pct(r.d.maior.pct)}</td></tr> : null}</tbody></table>
      <P n="2.3">{t('Antes da aprovação, os preços de referência devem ser trocados por cotações, para que as opções possam ser comparadas em bases iguais.')}</P>
    </Capitulo3>
    <Capitulo3 n={caps[2][0]} titulo={caps[2][1]} pag={7}>
      <h3 className="rp3-sec">{t('Estratégia de contratação')}</h3>
      <P n="3.1">{t('Rota considerada: {r}.', { r: r.d.taxa.rota || t('A decidir') })} {r.d.taxa.valor > 0 ? t('A taxa administrativa é de {p}% ({v}).', { p: r.d.taxa.pct, v: f(r.d.taxa.valor) }) : ''} {r.d.taxa.decidida ? '' : t('A rota ainda precisa ser decidida.')}</P>
      {r.d.maior?.estimado ? <P n="3.2">{t('{x} usa um preço de referência, igual para todos os países. Peça uma cotação real antes de contratar.', { x: r.d.maior.nome })}</P> : null}
      <h3 className="rp3-sec">{t('O que precisa estar pronto antes do contrato')}</h3>
      <p className="rp3-tab">{t('Tabela {n}', { n: '3.A' })} {t('Condições')}</p><Condicoes r={r} f={f} classe="rp3-t" />
      {r.adicionais.length ? <><h3 className="rp3-sec">{t('Custos adicionais')}</h3>
        <P n="3.3">{r.adicionais.map(a => a.rotulo + ' (' + (a.valor === null ? t('falta valor') : f(a.valor)) + (a.base.length ? '; ' + a.base.join(', ') : '') + ')').join('; ')}.</P></> : null}
    </Capitulo3>
    <Capitulo3 n={caps[3][0]} titulo={caps[3][1]} pag={8}>
      <h3 className="rp3-sec">{r.porTipo ? t('Custo por tipo') : t('Custo por fase')}</h3>
      <P n="4.1">{t('O custo total do plano é {v} em {n} meses.', { v: F(r.d.total), n: r.meses })} {t('{p} do custo se repete todo mês.', { p: pct(r.d.recorrentePct) })}</P>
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


/* =============================== v4 · leitor de páginas em pares (Summary v8 do Figma) =============================== */
interface Spread4 { titulo: string; paginas: ReactNode[] | null; capa?: boolean }
const nomeFr = (r: Relatorio, x: 'governanca' | 'letramento') => x === 'governanca' ? t('Governança da IA na educação') : t('Educando sobre a IA');

function Pagina4({ r, sec, kicker, titulo, n, N, children }: { r: Relatorio; sec: string; kicker: string; titulo: string; n: number; N: number; children: ReactNode }) {
  return <section className="rp-pagina rp4-pagina">
    <header className="rp4-cab"><span>{t('Plano de compra')} · {r.titulo}</span><span>{[r.local, hoje()].filter(Boolean).join(' · ')}</span></header>
    <p className="rp4-kicker rp-mono">{sec} · {kicker}</p>
    <h2 className="rp4-tit">{titulo}</h2>
    {children}
    <footer className="rp4-rodape"><span>AI in Education Procurement Tool · {t('versão')} {VERSAO} · {t('Valores ilustrativos em {m}', { m: r.moeda })}</span><span>{t('Página {n} de {t}', { n, t: N })}</span></footer>
  </section>;
}

function CapaV4({ r, f, guia, retrato }: { r: Relatorio; f: F; guia: { p: string; s: string; d: string }[]; retrato?: boolean }) {
  const desafiosTotal = r.frentes.length * 3;
  const comValor = r.categorias.reduce((n, c) => n + c.opcoes.filter(o => o.status !== 'falta').length, 0);
  return <section className={'rp-pagina rp4-capa' + (retrato ? ' rp4-capa--retrato' : '')}>
    <div className="rp4-capa-topo"><Logos /><span className="rp-mono">{t('Sumário executivo')} · {hoje()}</span></div>
    <p className="rp-mono rp4-capa-kicker">{t('Resumo do plano')}</p>
    <h1>{r.titulo}</h1>
    <p className="rp4-capa-sub">{r.local || t('País a definir')}</p>
    <div className="rp4-capa-pe">
      <dl className="rp4-metricas">
        <div><dt>{t('Custo conhecido, {n} meses', { n: r.meses })}</dt><dd className="rp4-grande">{f(r.d.total)}</dd></div>
        <div><dt>{t('Prioridade')}</dt><dd>{r.frentes.map(x => nomeFr(r, x)).join(' · ')}</dd></div>
        <div><dt>{t('Desafios')}</dt><dd>{t('{a} de {b}', { a: r.desafios.length, b: desafiosTotal })}</dd></div>
        <div><dt>{t('Áreas com custo')}</dt><dd>{r.categorias.length}{r.d.faltam ? ' · ' + (r.d.faltam === 1 ? t('1 item sem valor') : t('{n} itens sem valor', { n: r.d.faltam })) : ''} <span className="rp-sub">{t('{n} opções com valor', { n: comValor })}</span></dd></div>
      </dl>
      <div className="rp4-guia"><p className="rp4-guia-tit">{t('Como este resumo está organizado')}</p>
        <table><tbody>{guia.map(g => <tr key={g.s}><td className="rp-mono">{g.p}</td><td><b>{g.s}</b></td><td>{g.d}</td></tr>)}</tbody></table></div>
    </div>
  </section>;
}

function montarV4(r: Relatorio, f: F, F: F) {
  // descritores das páginas (sem número), depois numerados
  type Pg = { sec: string; kicker: string; titulo: string; corpo: ReactNode };
  const grupos: { titulo: string; paginas: Pg[] }[] = [];
  const exist = r.d.existentes;
  const maxD = Math.max(...r.desafios.map(d => d.total), 1);
  grupos.push({ titulo: t('Visão geral'), paginas: [
    { sec: '1', kicker: t('A resposta'), titulo: r.manchete, corpo: <>
      <div className="rp4-kpis">{kpis(r, f).map((k, i) => <div key={k.r} className={i === 1 ? 'is-forte' : undefined}><b>{k.v}</b><span>{k.r}</span></div>)}</div>
      {r.d.maior ? <><p className="rp4-rot">{t('O que o plano paga')}</p>
        <div className="rp4-pt"><span style={{ inlineSize: Math.max(2, r.d.maior.pct * 100) + '%' }} /><span /></div>
        <p className="rp4-pt-leg"><b>{pct(r.d.maior.pct)} {r.d.maior.nome} · {f(r.d.maior.valor)}</b><span>{pct(1 - r.d.maior.pct)} {t('todo o resto')} · {f(r.d.total - r.d.maior.valor)}</span></p></> : null}
      <p className="rp4-rot">{t('O que isso diz')}</p>
      <ol className="rp-achados">{r.achados.map((a, i) => <li key={i}><span className="rp-n">{i + 1}</span><span><b>{a.forte}</b> {a.texto}</span></li>)}</ol>
      <div className="rp4-caixa"><p className="rp4-rot">{t('Antes de começar')}</p><ol>{r.decisoes.map(x => <li key={x.texto}><b>{x.texto}.</b> {x.efeito}</li>)}</ol>
        <p className="rp-nota">{t('Todas as {n} ações, na ordem em que são necessárias, estão nas últimas páginas.', { n: r.d.acoes.length })}</p></div>
    </> },
    { sec: '1', kicker: r.porTipo ? t('Custo por tipo') : t('Custo no tempo'), titulo: r.porTipo ? t('{p} do custo se repete todo mês.', { p: pct(r.d.recorrentePct) }) : t('A última fase concentra {p} do custo.', { p: pct((r.periodos[r.periodos.length - 1]?.valor || 0) / (r.d.total || 1)) }), corpo: <>
      <p className="rp4-rot">{r.porTipo ? t('Custo por tipo, {m}', { m: r.moeda }) : t('Custo por fase, {m}', { m: r.moeda })}</p>
      <Colunas r={r} f={f} />
      <p className="rp4-rot">{t('Duas formas de contar o mesmo plano')}</p>
      <table className="rp-tabela"><thead><tr><th scope="col">{t('Conta')}</th><th scope="col">{t('O que inclui')}</th><th scope="col" className="rp-num">{t('Valor')}</th></tr></thead><tbody>
        <tr><th scope="row"><b>{t('Custo econômico')}</b></th><td>{t('Tudo o que o plano usa, inclusive o tempo de servidores que a rede já paga.')}</td><td className="rp-num"><b>{f(r.d.total)}</b></td></tr>
        <tr><th scope="row"><b>{t('Orçamento a pedir')}</b></th><td>{t('Só o dinheiro novo a reservar.')}</td><td className="rp-num"><b>{f(r.d.total - exist)}</b></td></tr>
        <tr><th scope="row">{t('Diferença')}</th><td>{exist > 0 ? t('Tempo de servidores já pagos: um custo real, mas não um gasto novo.') : t('Nenhuma: todo o custo é gasto novo.')}</td><td className="rp-num">{f(exist)}</td></tr>
      </tbody></table>
      <p className="rp4-rot">{t('Para onde vai o custo, por desafio')}</p>
      <ul className="rp4-barras">{r.desafios.map(d => <li key={d.frente + d.nome}><span>{(r.frentes.length > 1 ? d.nomeFrente + ' · ' : '') + d.nome}</span><Barra v={d.total} max={maxD} forte={d.total === maxD} /><span>{f(d.total)} · {pct(d.pct)}</span></li>)}</ul>
    </> },
  ] });
  grupos.push({ titulo: t('O que pode mudar e o que precisa estar pronto'), paginas: [
    { sec: '2', kicker: t('O que pode mudar'), titulo: r.d.premissas.length === 1 ? t('Uma premissa precisa ser confirmada antes de aprovar.') : t('{n} premissas precisam ser confirmadas antes de aprovar.', { n: r.d.premissas.length }), corpo: <>
      <p className="rp4-rot">{t('O que mais muda o total')}</p><p className="rp-nota">{t('Cada premissa mudada, as demais fixas')}</p><Tornado r={r} f={f} />
      <p className="rp4-rot">{t('O que confirmar')}</p><Premissas r={r} />
    </> },
    { sec: '2', kicker: t('Antes do contrato'), titulo: r.d.condicoes.length === 1 ? t('Uma condição precisa estar pronta antes de qualquer contrato.') : t('{n} condições precisam estar prontas antes de qualquer contrato.', { n: r.d.condicoes.length }), corpo: <>
      <Condicoes r={r} f={f} />
      <dl className="rp-pares rp-pares--linha">
        <div><dt>{t('Rota')}</dt><dd>{r.d.taxa.rota || t('A decidir')}</dd></div>
        <div><dt>{t('Taxa administrativa')}</dt><dd>{r.d.taxa.valor > 0 ? t('{p}% · {v}', { p: r.d.taxa.pct, v: f(r.d.taxa.valor) }) : t('Não se aplica')}</dd></div>
      </dl>
      {r.adicionais.length ? <><p className="rp4-rot">{t('Custos adicionais')}</p><Adicionais r={r} f={f} /></> : null}
    </> },
  ] });
  r.frentes.forEach((fr, i) => {
    const ds = r.desafios.filter(d => d.frente === fr), tot = ds.reduce((n, d) => n + d.total, 0), cats = r.categorias.filter(c => c.frente === fr);
    const maxC = Math.max(...cats.map(c => c.total), 1);
    grupos.push({ titulo: t('Prioridade {n} · {p}', { n: i + 1, p: nomeFr(r, fr) }), paginas: [
      { sec: String(3 + i), kicker: t('Prioridade {n}', { n: i + 1 }), titulo: t('{p}: {n} desafios, {v} no total.', { p: nomeFr(r, fr), n: ds.length, v: f(tot) }), corpo: <>
        <p className="rp4-rot">{t('Os desafios lado a lado')}</p>
        <div className="rp4-desafios">{ds.map(d => <div key={d.nome}><p className="rp4-des-tit">{d.nome}</p><b>{f(d.total)}</b><span>{pct(d.pct)} {t('do plano')}</span>
          <ul>{d.categorias.map(c => <li key={c.n}>{c.n} {c.nome}<span>{f(c.total)}</span></li>)}</ul></div>)}</div>
      </> },
      { sec: String(3 + i), kicker: t('Prioridade {n}', { n: i + 1 }), titulo: t('Custo por área'), corpo: <>
        <ul className="rp4-barras rp4-barras--cats">{cats.slice().sort((a, b) => b.total - a.total).map(c => <li key={c.n}><span>{c.n} {c.nome}</span><Barra v={c.total} max={maxC} forte={c.total === maxC} /><span>{f(c.total)} · {pct(c.pct)}</span></li>)}</ul>
        <p className="rp-nota">{t('As próximas páginas mostram, área por área, o que você escolheu e o que fazer em seguida.')}</p>
      </> },
    ] });
  });
  // uma página por área (categoria), duas por par
  const paginasArea: Pg[] = r.categorias.map(c => {
    const ref = c.opcoes.filter(o => o.status === 'referencia').map(o => o.nome), falta = c.opcoes.filter(o => o.status === 'falta').map(o => o.nome);
    const maxO = Math.max(...c.opcoes.map(o => o.total || 0), 1);
    return { sec: c.n, kicker: (r.frentes.length > 1 ? nomeFr(r, c.frente) + ' · ' : '') + c.desafio, titulo: t('{x} custa {v}, {p} do plano.', { x: c.nome, v: f(c.total), p: pct(c.pct) }), corpo: <>
      <p className="rp4-rot">{t('O que você escolheu')}</p>
      <table className="rp-tabela rp-tabela--num"><thead><tr><th scope="col">{t('Opção')}</th><th scope="col">CapEx</th><th scope="col">OpEx</th><th scope="col">{t('Utilidades')}</th><th scope="col">{t('Total')}</th></tr></thead>
        <tbody>{c.opcoes.map(o => <tr key={o.nome}><th scope="row">{o.nome}{o.status === 'referencia' ? <span className="rp-sub">{t('preço de referência')}</span> : o.status === 'falta' ? <span className="rp-sub">{t('falta valor')}</span> : null}</th>
          <td>{o.total === null ? '—' : f(o.k)}</td><td>{o.total === null ? '—' : f(o.x)}</td><td>{o.total === null ? '—' : f(o.u)}</td><td><b>{o.total === null ? '—' : f(o.total)}</b></td></tr>)}
          <tr className="rp-linha-total"><th scope="row">{t('Total da área')}</th><td>{f(c.k)}</td><td>{f(c.x)}</td><td>{f(c.u)}</td><td>{f(c.total)}</td></tr></tbody></table>
      <ul className="rp4-barras">{c.opcoes.filter(o => o.total).sort((a, b) => (b.total || 0) - (a.total || 0)).map((o, k) => <li key={o.nome}><span>{o.nome}</span><Barra v={o.total || 0} max={maxO} forte={k === 0} /><span>{f(o.total || 0)}</span></li>)}</ul>
      <p className="rp4-rot">{t('O que fazer em seguida')}</p>
      <ul className="rp-lista">
        {ref.length ? <li>{t('Peça cotações para as opções com preço de referência: {x}.', { x: ref.join('; ') })}</li> : null}
        {falta.length ? <li>{t('Informe o valor de: {x}.', { x: falta.join('; ') })}</li> : null}
        {!ref.length && !falta.length ? <li>{t('Os valores desta área foram informados no caso.')}</li> : null}
      </ul>
    </> };
  });
  for (let i = 0; i < paginasArea.length; i += 2) grupos.push({ titulo: paginasArea.slice(i, i + 2).map(p => p.sec + ' ' + (r.categorias.find(c => c.n === p.sec)?.nome || '')).join(' · '), paginas: paginasArea.slice(i, i + 2) });
  grupos.push({ titulo: t('Ações e riscos'), paginas: [
    { sec: '', kicker: t('Checklist'), titulo: t('Todas as {n} ações, na ordem em que você precisa delas.', { n: r.d.acoes.length }), corpo: <Checklist r={r} alta={t('ALTA')} /> },
    { sec: '', kicker: t('Riscos'), titulo: t('Riscos e condições'), corpo: <Riscos r={r} /> },
  ] });
  return grupos;
}

function V4({ r, f, F }: { r: Relatorio; f: F; F: F }) {
  const grupos = useMemo(() => montarV4(r, f, F), [r]);
  const N = 2 + grupos.reduce((n, g) => n + g.paginas.length, 0);
  let n = 2;
  const spreads: Spread4[] = [{ titulo: t('Capa'), paginas: null, capa: true }];
  const faixa: string[] = ['1–2'];
  const render: ReactNode[][] = [[]];
  for (const g of grupos) {
    const ini = n + 1;
    const pgs = g.paginas.map(p => { n++; return <Pagina4 key={n} r={r} sec={p.sec} kicker={p.kicker} titulo={p.titulo} n={n} N={N}>{p.corpo}</Pagina4>; });
    spreads.push({ titulo: g.titulo, paginas: pgs }); render.push(pgs); faixa.push(pgs.length > 1 ? ini + '–' + n : String(ini));
  }
  const pagDe = (titulo: string) => faixa[spreads.findIndex(s => s.titulo === titulo)];
  const guia = [
    { p: pagDe(t('Visão geral')), s: t('Visão geral'), d: t('o total e o que o move') },
    ...r.frentes.map((fr, i) => ({ p: pagDe(t('Prioridade {n} · {p}', { n: i + 1, p: nomeFr(r, fr) })), s: t('Prioridade {n}', { n: i + 1 }), d: t('os desafios lado a lado') })),
    { p: (faixa[3 + r.frentes.length] || '').split('–')[0] + '–' + (N - 2), s: t('Uma página por área'), d: t('o que você escolheu e o que fazer em seguida') },
    { p: (N - 1) + '–' + N, s: t('Ações e riscos'), d: t('tudo o que fazer, em ordem') },
  ];
  const [i, setI] = useState(0), [todos, setTodos] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') setI(x => Math.min(spreads.length - 1, x + 1)); if (e.key === 'ArrowLeft') setI(x => Math.max(0, x - 1)); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [spreads.length]);
  const capa = (retrato?: boolean) => <CapaV4 r={r} f={f} guia={guia} retrato={retrato} />;
  const conteudo = (k: number) => spreads[k].capa ? capa() : <div className="rp4-par">{render[k]}</div>;
  const mostrar = todos ? spreads.map((_, k) => k) : spreads.map((_, k) => k).slice(0, 5);
  return <div className="rp-doc rp-v4">
    <div className="rp4-leitor">
      <button type="button" className="rp4-seta" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} aria-label={t('Par anterior')}>‹</button>
      <div className="rp4-palco" aria-live="polite"><div className="rp4-escala">{conteudo(i)}</div></div>
      <button type="button" className="rp4-seta" onClick={() => setI(Math.min(spreads.length - 1, i + 1))} disabled={i === spreads.length - 1} aria-label={t('Próximo par')}>›</button>
    </div>
    <ol className="rp4-miniaturas">{mostrar.map(k => <li key={k}><button type="button" aria-current={k === i ? 'true' : undefined} onClick={() => setI(k)}>
      <span className="rp4-mini-tit">{spreads[k].titulo}</span><span className="rp4-mini"><span className="rp4-mini-escala">{conteudo(k)}</span></span></button><span className="rp4-mini-pag">{faixa[k]}</span></li>)}
      {!todos && spreads.length > 5 ? <li><button type="button" className="rp4-mais" onClick={() => setTodos(true)}><span><b>{t('Mostrar mais')}</b><small>{faixa[5].split('–')[0]}–{N}</small></span><span aria-hidden="true">›</span></button></li> : null}
    </ol>
    <div className="rp4-impressao">{capa(true)}<section className="rp-pagina rp4-pagina rp4-notas"><div>
      <p className="rp3-notas-tit">AI in Education Procurement Tool</p>
      <p>{t('Este resumo foi preparado a partir do plano que a ferramenta gerou em {d}{l}. O plano completo continua sendo a referência para cada resposta e cálculo.', { d: hoje(), l: r.local ? ' (' + r.local + ')' : '' })}</p>
      <p>{t('Os valores são estimativas em {m}. Troque-os por cotações e dados locais antes da aprovação.', { m: r.moeda })}</p>
      <p>{t('Projeto ligado à Cátedra UNESCO UNITWIN de Inteligência Artificial Desplugada na Educação e ao IA.EDU. As designações empregadas e a apresentação do material nesta ferramenta não implicam a expressão de qualquer opinião da UNESCO.')}</p>
      <p className="rp3-versao">{t('Versão')} {VERSAO}</p></div></section>{render.flat()}</div>
  </div>;
}

/** A página do relatório: barra de ações (voltar, versões, baixar PDF) e as páginas A4. */
export function PaginaRelatorio({ versao }: { versao: VersaoRelatorio }) {
  const s = useCaso();
  const r = useMemo(() => relatorioDe(s as any, leadDe(s), m => (v: number) => moedaCurta(v, m)), [s]);
  const fz = (v: number) => moedaCurta(v, r.moeda), Fz = (v: number) => formatarMoedaEst(v, r.moeda);
  const tela = useRef<HTMLDivElement>(null);
  const [gerando, setGerando] = useState<[number, number] | null>(null);
  // "Baixar PDF" grava o arquivo direto, sem a janela de impressão (que não funcionava para todos)
  const baixar = async () => {
    if (!tela.current || gerando) return;
    const base = tela.current.querySelector('.rp4-impressao') ?? tela.current;
    setGerando([0, base.querySelectorAll('.rp-pagina').length]);
    try { await baixarRelatorioPdf(tela.current, 'AI-in-Education-procurement-plan-model-' + versao.slice(1) + '.pdf', (n, total) => setGerando([n, total])); }
    catch { window.print(); }
    finally { setGerando(null); }
  };
  return <div className="rp-tela" ref={tela}>
    <div className="rp-barra-acoes" role="toolbar" aria-label={t('Relatório')}>
      <a href={href.plano()}><span aria-hidden="true">←</span> {t('Voltar ao plano')}</a>
      <span className="rp-versoes">{(['v1', 'v2', 'v3', 'v4'] as VersaoRelatorio[]).map(v => <a key={v} href={href.plano(('relatorio-' + v) as any)} aria-current={v === versao ? 'page' : undefined}>{t('Modelo {n}', { n: v.slice(1) })}</a>)}</span>
      <button type="button" onClick={baixar} disabled={!!gerando} aria-live="polite">{gerando ? t('Gerando o PDF… {n} de {t}', { n: gerando[0], t: gerando[1] }) : t('Baixar PDF')}</button>
    </div>
    {versao === 'v1' ? <V1 r={r} f={fz} F={Fz} /> : versao === 'v2' ? <V2 r={r} f={fz} F={Fz} /> : versao === 'v3' ? <V3 r={r} f={fz} F={Fz} /> : <V4 r={r} f={fz} F={Fz} />}
  </div>;
}
