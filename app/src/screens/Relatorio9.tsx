// v022.2.2 (Modelo 9): relatório dinâmico. Fatos → regras → montagem → paginação → desenho. Nesta etapa só os
// capítulos de desafio com conteúdo (Letramento em IA para professores). As alturas são medidas numa folha invisível,
// com as fontes carregadas; o PDF sai pela impressão do navegador (folhas A4, @page sem margem).
import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useCaso } from '../store/caso';
import { t } from '../percurso/textos';
import { LOC, getLang, setLang } from '../domain';
import { href } from '../percurso/rota';
import { fatos } from '../percurso/relatorio9/fatos';
import { regras } from '../percurso/relatorio9/regras';
import { montar, type Fmt } from '../percurso/relatorio9/montar';
import { paginar, type Medidas, type Folha } from '../percurso/relatorio9/paginar';
import type { Bloco, CapituloModelo, SecaoModelo } from '../percurso/relatorio9/tipos';
import { ROT } from '../percurso/relatorio9/conteudo/rotulos';
import { LOGOS_INICIO } from './logos';
import './relatorio.css';
import './relatorio9.css';

const MM = 96 / 25.4;
export function fmtRelatorio9(moeda: string): Fmt {
  const L = String(LOC());
  const nf = (o: Intl.NumberFormatOptions) => { try { return new Intl.NumberFormat(L, o); } catch { return new Intl.NumberFormat('en', o); } };
  const m = nf({ style: 'currency', currency: moeda }), mc = nf({ style: 'currency', currency: moeda, notation: 'compact', maximumFractionDigits: 1 });
  const m0 = nf({ style: 'currency', currency: moeda, maximumFractionDigits: 0 }), ml = nf({ style: 'currency', currency: moeda, notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 });
  const n = nf({ maximumFractionDigits: 2 }), nc = nf({ notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 }), p = nf({ style: 'percent', maximumFractionDigits: 0 });
  return { m0: v => m0.format(v), ml: v => ml.format(v), m: v => m.format(v), mc: v => mc.format(v), n: v => n.format(v), nc: v => nc.format(v), pct: v => p.format(v / 100) };
}

const hoje = () => { try { return new Intl.DateTimeFormat(String(LOC()), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); } catch { return new Date().toISOString().slice(0, 10); } };
/** lista em frase, no idioma da tela (capítulos do sumário) */
const lista = (l: string[]) => { if (l.length < 2) return l.join(''); try { return new Intl.ListFormat(String(LOC()), { style: 'long', type: 'conjunction' }).format(l.map((x, i) => (i ? x.charAt(0).toLocaleLowerCase() + x.slice(1) : x))); } catch { return l.join(', '); } };
function Sup({ refs }: { refs?: number[] }) { return refs && refs.length ? <sup>[{refs.join(', ')}]</sup> : null; }
/** um bloco do modelo; `linhas` recorta uma tabela que continua em outra folha */
function B({ b, linhas, pag }: { b: Bloco; linhas?: [number, number]; pag?: (cap: string, secao: string) => number | null }) {
  switch (b.k) {
    case 'p': return <p>{b.txt}<Sup refs={b.refs} /></p>;
    case 'nota': return <p className="nt">{b.txt}</p>;
    case 'rotulo': return <p className="rp-rotulo">{b.txt}</p>;
    case 'rascunho': return <p className="rp9-rascunho">{b.txt}</p>;
    case 'dec': return <div className={'dec' + (b.aviso ? ' is-aviso' : '')}><p>{b.titulo ? <b>{b.titulo} </b> : null}{b.txt}<Sup refs={b.refs} /></p></div>;
    case 'q5': return <dl className="q5">{b.itens.map((x, i) => <div key={i} style={{ display: 'contents' }}><dt>{x.p}{x.en !== x.p ? <small>{x.en}</small> : null}</dt><dd>{x.txt}<Sup refs={x.refs} /></dd></div>)}</dl>;
    case 'lista': return <ul className="rp-lista rp8-lista">{b.itens.map((x, i) => <li key={i}>{x}</li>)}</ul>;
    case 'antesDepois': return <div className="rp8-duas"><div><h4>{t(ROT.antes)}</h4><p>{b.antes}</p></div><div><h4>{t(ROT.depois)}</h4><p>{b.depois}</p></div></div>;
    case 'cartoes': return <div className="flx az">{b.itens.map((x, i) => <div key={i}><b>{x.titulo}</b>{x.txt}</div>)}</div>;
    case 'passos': return <ol className="passos">{b.itens.map((x, i) => <li key={i}><div><b>{x.acao}</b> {x.detalhe} <i>{[x.responsavel, x.produto].filter(Boolean).join(' ')}</i></div></li>)}</ol>;
    case 'barras': { const mx = b.max || Math.max(...b.itens.map(x => x.valor), 1);
      return <div>{b.itens.map((x, i) => <div key={i} className={'barra' + (x.forte ? ' a' : '')}><span>{x.rotulo}</span><i><b style={{ width: Math.max(0.5, x.valor / mx * 100).toFixed(1) + '%' }} /></i><span>{x.txt}</span></div>)}</div>; }
    case 'k4': return <div className="k4">{b.itens.map((x, i) => <div key={i} className={x.falta ? 'f' : ''}><b>{x.valor}</b><span>{x.txt}<Sup refs={x.refs} /></span></div>)}</div>;
    case 'ficha': return <div className="fic"><h4>{b.titulo}</h4><dl>{b.itens.map((x, i) => <div key={i} style={{ display: 'contents' }}><dt>{x.rot}</dt><dd className={x.largo ? 'w' : undefined}>{x.txt}</dd></div>)}</dl></div>;
    case 'alertas': return <div className="dec is-aviso rp9-alertas"><p><b>{b.titulo}</b></p><ul>{b.itens.map((x, i) => { const n = pag?.(x.cap, x.secao); return <li key={i}>{x.txt}{n ? ' ' + t('(página {n})', { n: String(n).padStart(2, '0') }) : ''}</li>; })}</ul></div>;
    case 'setas': return <div className="seta" aria-hidden="true">{b.itens.map((x, i) => <span key={i}><i>↓</i>{x}</span>)}</div>;
    case 'opcoes': return <div className="rp8-opcoes">{b.itens.map((x, i) => <div key={i}><h4>{x.titulo}</h4><b>{x.valor}</b><p className="nt">{x.txt}</p></div>)}</div>;
    case 'gantt': { const M = b.meses || 1, eixo = [...new Set([1, 6, 12, 18, 24, M].filter(x => x <= M))];
      return <div className="rp8-gantt">{b.linhas.map((x, i) => <div key={i} className={x.forte ? 'is-forte' : ''}><span>{x.rotulo}</span><i><b style={{ insetInlineStart: (x.de - 1) / M * 100 + '%', inlineSize: (x.ate - x.de + 1) / M * 100 + '%' }} />{x.depois ? <b className="is-depois" style={{ insetInlineStart: (x.depois.de - 1) / M * 100 + '%', inlineSize: (x.depois.ate - x.depois.de + 1) / M * 100 + '%' }} /> : null}{x.marco ? <em style={{ insetInlineStart: x.ate / M * 100 + '%' }}>{x.marco}</em> : null}</i></div>)}
        <div className="rp8-eixo"><span>{t(ROT.mes)}</span><i>{eixo.map(m => <small key={m} style={{ insetInlineStart: (m - 0.5) / M * 100 + '%' }}>{m}</small>)}</i></div></div>; }
    case 'tornado': { const neg = Math.max(0, ...b.itens.map(x => -x.delta)), pos = Math.max(0, ...b.itens.map(x => x.delta)), A = neg + pos || 1, z = neg / A * 100;
      return <ul className="rp8-torn">{b.itens.map((x, i) => <li key={i} className={(x.forte ? 'is-forte' : '') + (x.incerteza ? ' is-incerteza' : '')}><span>{x.rotulo}</span><i><em style={{ insetInlineStart: z + '%' }} /><b style={{ insetInlineStart: (x.delta < 0 ? z + x.delta / A * 100 : z) + '%', inlineSize: Math.abs(x.delta) / A * 100 + '%' }} /></i><span>{x.txt}</span></li>)}</ul>; }
    case 'tabela': { const [a, z] = linhas || [0, b.linhas.length], ult = z >= b.linhas.length;
      return <table className={'rp-tabela' + (b.num ? ' num' : '')}>{b.larg ? <colgroup>{b.larg.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup> : null}
        <thead><tr>{b.cab.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
        <tbody>{b.linhas.slice(a, z).map((l, i) => <tr key={i}>{l.map((c, j) => j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}{j === 1 ? <Sup refs={b.refs?.[a + i]} /> : null}</td>)}</tr>)}
          {b.total && ult ? <tr className="rp-linha-total">{b.total.map((c, j) => j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>)}</tr> : null}</tbody></table>; }
  }
}
const Titulo = ({ s }: { s: SecaoModelo }) => <h3 className="rp8-sec"><span>{s.n}</span>{s.titulo}</h3>;
function Cabecalho({ c, abre, chamada, continua }: { c: CapituloModelo; abre: boolean; chamada: string; continua?: boolean }) {
  if (abre && c.simples) return <header className="rp1-faixa"><span className="rp-deco" /><div><p className="rp-mono">{c.kicker}</p><h2>{c.titulo}</h2></div></header>;
  if (c.simples) return <header className="rp1-faixa"><span className="rp-deco" /><div><p className="rp-mono">{c.kicker}</p><h2>{chamada}{continua ? ' ' + t(ROT.continuacao) : ''}</h2></div></header>;
  return abre
    ? <header className="rp1-faixa rp8-abre"><span className="rp-deco" /><span className="rp8-num">{c.n}</span><div><p className="rp-mono">{c.kicker}</p><h2>{c.titulo}</h2><ul>{c.perguntas.map((p, i) => <li key={i}>{p}</li>)}</ul></div></header>
    : <header className="rp1-faixa"><span className="rp-deco" /><div><p className="rp-mono">{t(ROT.capituloNome, { n: String(c.n), nome: c.titulo })}</p><h2>{chamada}{continua ? ' ' + t(ROT.continuacao) : ''}</h2></div></header>;
}

/** P4.5/P4.6: o relatório sai num só idioma. Português e inglês têm o texto completo; nos demais, sai em inglês, com aviso. */
export const IDIOMAS_RELATORIO9 = ['pt', 'en'];
export const idiomaRelatorio9 = (lang: string) => (IDIOMAS_RELATORIO9.includes(lang) ? lang : 'en');

export function PaginaRelatorio9() {
  const s = useCaso();
  const lang = String(s.lang || 'pt');
  // barra e aviso no idioma da pessoa; o documento inteiro no idioma do relatório (ver o fim desta função)
  const anterior = getLang(), lingua = idiomaRelatorio9(lang);
  const aviso = t('Relatório dinâmico em rascunho: os textos ainda serão revisados antes de uso oficial.') + (lingua !== lang ? ' ' + t('O relatório está em inglês até a tradução ser revisada.') : '');
  const rotBarra = { voltar: t('Voltar ao plano'), rel: t('Relatório'), sobre: t('Sobre o seu plano'), imprimir: t('Imprimir ou salvar em PDF'), modelo: (n: string) => t('Modelo {n}', { n }) };
  setLang(lingua);
  try {
  const est = s.estado();
  const { modelo, abas, capa } = useMemo(() => {
    const f = fatos(est as any);
    const r = regras({ desafios: f.desafios, opcoes: f.opcoes.map(o => o.id), jaExiste: f.respostas.jaExiste || [], fases: f.fases.map(x => ({ id: x.id, meses: x.meses })) });
    const F = fmtRelatorio9(f.moeda);
    const modelo = f.desafios.length ? montar(f, r, { F }) : { titulo: '', pais: f.pais.nome, capitulos: [], fontes: [], avisos: [] };
    // as fontes citadas fecham os anexos
    const ult = modelo.capitulos[modelo.capitulos.length - 1];
    if (ult && modelo.fontes.length) ult.secoes.push({ id: 'fontes', n: ult.id === 'anexos' ? 'A.' + (ult.secoes.length + 1) : '', titulo: t('Fontes'), chamada: t('Fontes'), blocos: [{ k: 'lista', itens: modelo.fontes.map(x => '[' + x.n + '] ' + x.titulo + ' ' + x.url) }] });
    const abas = r.capitulos.map((c, i) => (c === 'resumo' ? 'S' : c === 'anexos' ? 'A' : String(i)));
    const capa = { meses: Math.max(f.mesesGov, f.mesesLit), desafios: f.desafios.length, gov: f.desafios.some(d => d.startsWith('G')), lit: f.desafios.some(d => d.startsWith('A')) };
    return { modelo, abas, capa };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(est.ctx), JSON.stringify((est.caso as any)?.rel9), lang]);
  const medir = useRef<HTMLDivElement>(null);
  const [medidas, setMedidas] = useState<Record<string, Medidas> | null>(null);
  useLayoutEffect(() => {
    let vivo = true; setMedidas(null);
    const calcular = () => {
      const raiz = medir.current; if (!raiz || !vivo) return;
      const h = (el: Element | null) => (el ? el.getBoundingClientRect().height : 0);
      const out: Record<string, Medidas> = {};
      for (const c of modelo.capitulos) {
        const ca = raiz.querySelector(`[data-cap="${c.id}"]`)!;
        const abre = h(ca.querySelector('.rp9-cab-abre > header')), normal = Math.max(...[...ca.querySelectorAll('.rp9-cab-normal')].map(x => h(x)), 0);
        const util = (cab: number) => 297 * MM - cab - (7 + 16 + 6) * MM - 8; // 8 px de folga: arredondamentos da medição
        const m: Medidas = { abre: util(abre), normal: util(normal), titulo: {}, blocos: {}, tabelas: {} };
        for (const sc of c.secoes) {
          // na folha, o título que vem depois de outro bloco ganha margem superior (6 mm, que absorve os ~2,5 mm do bloco anterior)
          m.titulo[sc.id] = h(ca.querySelector(`[data-t="${sc.id}"]`)) + 3.5 * MM;
          m.blocos[sc.id] = sc.blocos.map((b, i) => {
            const el = ca.querySelector(`[data-b="${sc.id}:${i}"]`), alt = h(el);
            if (b.k === 'tabela' && el) { const th = h(el.querySelector('thead')), ls = [...el.querySelectorAll('tbody tr:not(.rp-linha-total)')].map(x => h(x)), tot = h(el.querySelector('.rp-linha-total'));
              m.tabelas[sc.id + ':' + i] = { cab: th, linhas: ls, resto: Math.max(0, alt - th - ls.reduce((a, x) => a + x, 0)) + tot * 0 }; }
            return alt;
          });
        }
        out[c.id] = m;
      }
      setMedidas(out);
    };
    (document as any).fonts?.ready ? (document as any).fonts.ready.then(calcular) : calcular();
    return () => { vivo = false; };
  }, [modelo]);
  const folhas: { c: CapituloModelo; f: Folha }[] = useMemo(() => (medidas ? modelo.capitulos.flatMap(c => paginar(c, medidas[c.id]).map(f => ({ c, f }))) : []), [medidas, modelo]);
  const secao = (c: CapituloModelo, id: string) => c.secoes.find(x => x.id === id)!;
  /** página (contando capa e sumário) em que uma seção começa */
  const pagina = (cap: string, sec: string) => { const k = folhas.findIndex(x => x.c.id === cap && x.f.itens.some(it => it.secao === sec)); return k < 0 ? null : k + 3; };
  const titulo = t('Plano de IA na educação');
  return <div className="rp-tela">
    <div className="rp-barra-acoes" role="toolbar" aria-label={rotBarra.rel}>
      <a href={href.plano()}><span aria-hidden="true">←</span> {rotBarra.voltar}</a>
      <span className="rp-versoes">{(['v1', 'v2', 'v3', 'v4', 'v7', 'v9'] as const).map(v => <a key={v} href={href.plano(('relatorio-' + v) as any)} aria-current={v === 'v9' ? 'page' : undefined}>{rotBarra.modelo(v.slice(1))}</a>)}</span>
      <a href={href.plano('sobre-v9')}>{rotBarra.sobre}</a>
      <button type="button" onClick={() => window.print()} disabled={!medidas}>{rotBarra.imprimir}</button>
    </div>
    <p className="rp9-avisos">{aviso}</p>
    {!modelo.capitulos.length ? <p className="rp-dica">{t('Escolha ao menos um desafio no plano para ver o relatório.')}</p> : null}
    <div className="rp-doc rp-v1 rp-v8">
      {!medidas ? <div className="rp9-medir" ref={medir} aria-hidden="true">{modelo.capitulos.map(c => <div key={c.id} data-cap={c.id}>
        <section className="rp-pagina"><div className="rp9-cab-abre">{Cabecalho({ c, abre: true, chamada: "" })}</div>{c.secoes.map(sc => <div key={sc.id} className="rp9-cab-normal">{Cabecalho({ c, abre: false, chamada: sc.chamada })}</div>)}
          <div className="rp1-corpo">{c.secoes.map(sc => <div key={sc.id}>{sc.id !== 'abertura' ? <div className="rp9-m" data-t={sc.id}><Titulo s={sc} /></div> : null}
            {sc.blocos.map((b, i) => <div key={i} className="rp9-m" data-b={sc.id + ':' + i}>{B({ b })}</div>)}</div>)}</div></section></div>)}</div> : null}
      {folhas.length ? <section className="rp-pagina rp1-capa" data-capa="">
        <div className="rp1-capa-topo"><span className="rp-logos rp-logos--caixa">{LOGOS_INICIO.map(l => <img key={l.alt} src={l.src} alt={l.alt} width={l.largura} height={l.altura} />)}</span><span className="rp-mono">{hoje()}</span></div>
        <div className="rp1-capa-meio"><p className="rp-mono rp-kicker">{t(ROT.rodape)}</p><h1>{titulo}</h1>{modelo.pais ? <p className="rp1-capa-sub">{modelo.pais}</p> : null}</div>
        <span className="rp-deco rp-deco--capa" aria-hidden="true" />
        <ul className="rp8-capa-dim">{capa.gov ? <li>{t('Governança da IA na educação')}</li> : null}{capa.lit ? <li>{t('Educação sobre IA')}</li> : null}</ul>
        <div className="rp1-capa-pe"><b>AI in Education Procurement Tool</b><span className="rp-mono">{t('{m} meses · {n} desafios', { m: String(capa.meses), n: String(capa.desafios) })}</span></div>
      </section> : null}
      {folhas.length ? <section className="rp-pagina rp1-sumario" data-sumario="">
        <span className="rp-deco rp-deco--sumario" aria-hidden="true" />
        <h2 className="rp1-sumario-tit">{t('Sumário')}</h2>
        <ol className="rp1-indice">{modelo.capitulos.map(c => { const k = folhas.findIndex(x => x.c === c), secs = c.secoes.filter(x => x.id !== 'abertura' && x.titulo).map(x => x.titulo);
          return <li key={c.id} className={c.id === 'resumo' ? 'is-forte' : undefined}><span><b>{c.n !== null ? c.n + ' ' : ''}{c.titulo && c.id !== 'resumo' ? c.titulo : c.kicker}</b><small>{lista(secs.slice(0, 5))}</small></span><span className="rp-mono">{String(k + 3).padStart(2, '0')}</span></li>; })}</ol>
        <p className="rp-nota rp8-aviso">{t('Documento gerado pela ferramenta, com valores sugeridos. Não é um documento oficial do governo nem da UNESCO.')}</p>
      </section> : null}
      {folhas.map(({ c, f }, k) => <section key={k} className="rp-pagina" data-folha={k + 1}>
        {Cabecalho({ c, abre: f.abre, chamada: f.chamada, continua: f.continua })}
        <nav className="rp8-guia" aria-hidden="true">{abas.map(a => <span key={a} className={a === (c.id === 'resumo' ? 'S' : c.id === 'anexos' ? 'A' : String(c.n)) ? 'is-on' : ''}>{a}</span>)}</nav>
        <div className="rp1-corpo">{f.itens.map((it, i) => { const sc = secao(c, it.secao);
          return <Fragment key={i}>{it.bloco === 'titulo' ? Titulo({ s: sc }) : B({ b: sc.blocos[it.bloco], linhas: it.linhas, pag: pagina })}</Fragment>; })}
        </div>
        <footer className="rp1-rodape"><span className="rp-mono">{String(k + 3).padStart(2, '0')}</span> / <b>{titulo}{modelo.pais ? ' · ' + modelo.pais : ''}</b> | {t(ROT.rodape)}</footer>
      </section>)}
    </div>
  </div>;
  } finally { setLang(anterior); }
}
