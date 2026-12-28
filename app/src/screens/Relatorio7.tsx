// v022.1 · Modelo 7: relatório de governança de IA em três camadas (especificação v1.0). A tela e os PDFs desenham o
// mesmo documento (percurso/m7/modelo.ts), gerado do mesmo PlanInput e do mesmo Resultado do motor.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useCaso, ouvirSalvamento, lerSituacaoSalvo, type SituacaoSalvo } from '../store';
import { t } from '../percurso/textos';
import { href } from '../percurso/rota';
import { LOC } from '../domain';
import { formatarMoedaEst } from '../percurso/estimativasOrcamento';
import { planInputDe, lerRel7, rel7Incompativel, type Rel7 } from '../percurso/m7/deEstado';
import { calcular } from '../percurso/m7/motor';
import { modeloDe, type Bloco, type Grafico, type ReportModel, type Camada, type Fmt } from '../percurso/m7/modelo';
import { SCHEMA_M7, type PlanInput } from '../percurso/m7/tipos';
import { dadosCaso } from '../export/json';
import { LOGOS_INICIO } from './logos';
import type { QualPdf } from './relatorio7Pdf';
import { dataExibicao } from '../percurso/m7/deEstado';
import './relatorio.css';
import './relatorio7.css';

export function fmtM7(moeda: string): Fmt {
  const nf = (() => { try { return new Intl.NumberFormat(String(LOC()), { maximumFractionDigits: 3 }); } catch { return null; } })();
  const data = (() => { try { return new Intl.DateTimeFormat(String(LOC()), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); } catch { return new Date().toISOString().slice(0, 10); } })();
  return { m: (v: number) => formatarMoedaEst(v / 100, moeda), n: (v: number) => (nf ? nf.format(v) : String(v)), data };
}

/** O relatório do caso: o cenário congelado (importado) ou o atual. */
export function useModelo7(): { m: ReportModel; congelado: boolean; atual: number | null } {
  const s = useCaso();
  return useMemo(() => {
    const rel = lerRel7(s as any), atual = planInputDe(s as any);
    const inp = rel.congelado && rel.congelado.schemaVersion === SCHEMA_M7 ? rel.congelado : atual;
    const res = calcular(inp);
    const m = modeloDe(inp, res, fmtM7(inp.currency.code));
    return { m, congelado: inp !== atual, atual: inp !== atual ? calcular(atual).totais.econ : null };
  }, [s]);
}

// ---------------------------------------------------------------- gráficos (SVG simples, legíveis em 390 px)
function GraficoV({ gr }: { gr: Grafico }) {
  if (gr.g === 'caminho') return <ol className="m7-caminho">{gr.passos.map((p, i) => <li key={i}><span>{p.rotulo}</span><b>{p.nome}</b></li>)}</ol>;
  if (gr.g === 'barras') {
    const max = Math.max(1, ...gr.itens.map(x => x.valor));
    return <div className="m7-barras">{gr.itens.map((x, i) => <div key={i} className="m7-barra"><span className="m7-barra-rot">{x.rotulo}</span>
      <span className="m7-barra-trilho" aria-hidden="true"><span className={x.forte ? 'forte' : ''} style={{ inlineSize: Math.max(1, x.valor / max * 100) + '%' }} /></span><b>{x.txt}</b></div>)}</div>;
  }
  if (gr.g === 'colunas') {
    const max = Math.max(1, ...gr.itens.map(x => x.valor));
    return <div className="m7-colunas">{gr.itens.map((x, i) => <div key={i} className="m7-coluna"><b>{x.txt}</b><span className="m7-coluna-trilho" aria-hidden="true"><span style={{ blockSize: Math.max(2, x.valor / max * 100) + '%' }} /></span><span>{x.rotulo}</span>{x.sub ? <small>{x.sub}</small> : null}</div>)}</div>;
  }
  if (gr.g === 'pilha') {
    const tot = Math.max(1, gr.partes.reduce((n, p) => n + p.valor, 0));
    return <div className="m7-pilha"><div className="m7-pilha-barra" aria-hidden="true">{gr.partes.map((p, i) => <span key={i} className={'c' + i} style={{ inlineSize: p.valor / tot * 100 + '%' }} />)}</div>
      <ul>{gr.partes.map((p, i) => <li key={i}><i className={'c' + i} />{p.rotulo}: <b>{p.txt}</b> ({Math.round(p.valor / tot * 100)}%)</li>)}</ul></div>;
  }
  if (gr.g === 'mensal') {
    const max = Math.max(1, ...gr.valores), W = 600, H = 120, w = W / gr.valores.length;
    return <figure className="m7-mensal"><svg viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-label={t('Custo por mês')} preserveAspectRatio="none">
      {gr.valores.map((v, i) => <rect key={i} x={i * w + 1} y={H - v / max * H} width={Math.max(1, w - 2)} height={v / max * H} />)}
      {gr.valores.map((_, i) => (i === 0 || (i + 1) % 6 === 0) ? <text key={'t' + i} x={i * w + w / 2} y={H + 14} textAnchor="middle">{i + 1}</text> : null)}
    </svg><figcaption>{t('Máximo: {v} por mês', { v: gr.txtMax })}{gr.rotulo ? ' · ' + gr.rotulo : ''}</figcaption></figure>;
  }
  // gantt
  const M = gr.meses;
  return <div className="m7-gantt" role="table" aria-label={t('Cronograma')}>
    <div className="m7-gantt-eixo" aria-hidden="true">{Array.from({ length: M }, (_, i) => <span key={i}>{i === 0 || (i + 1) % 6 === 0 ? i + 1 : ''}</span>)}</div>
    {gr.linhas.map((l, i) => <div key={i} className={'m7-gantt-linha ' + l.tipo} role="row"><span className="m7-gantt-rot" role="cell">{l.rotulo}</span>
      <span className="m7-gantt-trilho" role="cell">{l.marcas ? l.marcas.map(mm => <span key={mm} style={{ insetInlineStart: (mm - 1) / M * 100 + '%', inlineSize: Math.max(0.8, 100 / M) + '%' }} title={t('mês {m}', { m: mm })} />) : <span className={l.pendente ? 'pend' : ''} style={{ insetInlineStart: (l.de - 1) / M * 100 + '%', inlineSize: Math.max(0.8, (l.ate - l.de + 1) / M * 100) + '%' }} title={t('meses {a} a {b}', { a: l.de, b: l.ate })}>{l.txt || ''}</span>}</span></div>)}
  </div>;
}

function BlocoV({ b }: { b: Bloco }): JSX.Element | null {
  switch (b.k) {
    case 'p': return <p className={(b.forte ? 'm7-forte ' : '') + (b.nota ? 'm7-nota' : '')}>{b.txt}</p>;
    case 'lista': return <ul className="m7-lista">{b.itens.map((x, i) => <li key={i}>{x.txt}{x.chip ? <span className={'m7-chip ' + (x.chipTipo || 'info')}>{x.chip}</span> : null}</li>)}</ul>;
    case 'kv': return <dl className="m7-kv">{b.itens.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
    case 'numeros': return <div className="m7-numeros">{b.itens.map((x, i) => <div key={i}><span>{x.rotulo}</span><b>{x.valor}</b>{x.sub ? <small>{x.sub}</small> : null}</div>)}</div>;
    case 'aviso': return <p className={'m7-aviso ' + (b.tipo || 'info')} role="note">{b.txt}</p>;
    case 'links': return <p className="m7-links">{b.itens.map((x, i) => <a key={i} href={x.href}>{x.txt} <span aria-hidden="true">→</span></a>)}</p>;
    case 'grafico': return <figure className="m7-grafico">{b.titulo ? <figcaption className="m7-grafico-tit">{b.titulo}</figcaption> : null}<GraficoV gr={b.gr} /></figure>;
    case 'duas': return <div className="m7-duas"><div>{b.esq.map((x, i) => <BlocoV key={i} b={x} />)}</div><div>{b.dir.map((x, i) => <BlocoV key={i} b={x} />)}</div></div>;
    case 'tabela': return <div className="m7-tabela-caixa" tabIndex={0} role="region" aria-label={b.titulo || t('Tabela')}>
      {b.titulo ? <p className="m7-tabela-tit">{b.titulo}</p> : null}
      <table className="m7-tabela"><thead><tr>{b.cab.map((c, i) => <th key={i} scope="col" className={b.alinhar?.[i] === 'r' ? 'r' : ''}>{c}</th>)}</tr></thead>
        <tbody>{b.linhas.map((l, i) => <tr key={i}>{l.map((c, j) => j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j} className={b.alinhar?.[j] === 'r' ? 'r' : ''}>{c}</td>)}</tr>)}</tbody>
        {b.total ? <tfoot><tr>{b.total.map((c, j) => j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j} className={b.alinhar?.[j] === 'r' ? 'r' : ''}>{c}</td>)}</tr></tfoot> : null}</table></div>;
  }
}

export function CamadaV({ c, revisar = true }: { c: Camada; revisar?: boolean }) {
  return <section className="m7-camada" id={'m7-' + c.id} aria-labelledby={'m7-' + c.id + '-t'}>
    <header className="m7-camada-cab"><span className="m7-kicker">{t('Camada {n}', { n: c.n })}</span><h2 id={'m7-' + c.id + '-t'}>{c.titulo}</h2><p>{c.desc}</p></header>
    {c.secoes.map(s => <section key={s.id} id={'m7-' + s.id} className="m7-secao" aria-labelledby={'m7-' + s.id + '-t'}>
      <div className="m7-secao-cab">{s.kicker ? <span className="m7-kicker">{s.kicker}</span> : null}<h3 id={'m7-' + s.id + '-t'}>{s.titulo}</h3>
        {revisar && s.revisar ? <a className="m7-revisar" href={'#/m7/' + s.revisar + '/_/' + s.id}>{t('Revisar dados')}</a> : null}</div>
      {s.blocos.map((b, i) => <BlocoV key={i} b={b} />)}
    </section>)}
  </section>;
}

export function SalvoV() {
  const [st, set] = useState<SituacaoSalvo>(lerSituacaoSalvo());
  useEffect(() => ouvirSalvamento(set), []);
  if (st.ok === null) return null;
  const hora = (() => { try { return new Intl.DateTimeFormat(String(LOC()), { hour: '2-digit', minute: '2-digit' }).format(new Date(st.em)); } catch { return ''; } })();
  return <span className={'m7-salvo ' + (st.ok ? 'ok' : 'erro')} role="status" aria-live="polite">{st.ok ? t('Salvo neste navegador às {h}', { h: hora }) : t('Não foi possível salvar neste navegador. Exporte o caso em JSON para não perder os dados.')}</span>;
}

/** EXP-05: arquivo JSON do caso com o cenário congelado (PlanInput) e o caso completo da ferramenta. */
export function jsonM7(m: ReportModel, s: any): string {
  return JSON.stringify({ app: 'ai-education-procurement-tool', tipo: 'relatorio-governanca-m7', schemaVersion: SCHEMA_M7, versoes: m.input.versions, geradoEm: new Date().toISOString(),
    situacao: m.situacao, totais: { economicoMinor: m.res.totais.econ, recursoNovoMinor: m.res.totais.novo, moeda: m.input.currency.code },
    planInput: m.input, caso: dadosCaso(s) }, null, 2);
}
export function baixarTexto(nome: string, texto: string, tipo = 'application/json') {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
/** DAT-03: valida o arquivo antes de importar; nada do arquivo é executado. */
export function lerJsonM7(texto: string): { planInput: PlanInput; caso: any } {
  let o: any; try { o = JSON.parse(texto); } catch { throw new Error(t('O arquivo não é um JSON válido.')); }
  if (!o || typeof o !== 'object' || o.tipo !== 'relatorio-governanca-m7') throw new Error(t('O arquivo não é um caso do relatório de governança (Modelo 7).'));
  const v = String(o.schemaVersion || ''), [maj] = v.split('.').map(Number);
  if (!(maj >= 1)) throw new Error(t('Versão do arquivo não reconhecida.'));
  if (maj > 1) throw new Error(t('O arquivo foi gerado por uma versão mais nova ({v}); esta versão não o lê sem perder campos. O arquivo não foi alterado.', { v }));
  const p = o.planInput;
  const okP = p && typeof p === 'object' && Array.isArray(p.roles) && Array.isArray(p.additions) && Array.isArray(p.selections) && p.context && p.currency && typeof p.currency.code === 'string'
    && p.roles.every((r: any) => r && typeof r.id === 'string' && ['number', 'object', 'string'].includes(typeof r.monthlyMinor));
  if (!okP) throw new Error(t('O cenário do arquivo está incompleto ou tem tipos inválidos.'));
  return { planInput: p, caso: o.caso };
}

export function PaginaRelatorio7() {
  const s = useCaso();
  const { m, congelado, atual } = useModelo7();
  const [gerando, setGerando] = useState<string | null>(null);
  const [erro, setErro] = useState<string>('');
  const [modo, setModo] = useState<'continuo' | 'paginas'>('continuo');
  const [pdfUrl, setPdfUrl] = useState<string>('');
  const arq = useRef<HTMLInputElement>(null);
  const F = fmtM7(m.input.currency.code);
  const lang = String(s.lang || 'pt');
  const exportar = async (qual: QualPdf) => {
    if (gerando) return;
    setErro(''); setGerando(qual);
    try { const { baixarPdfM7 } = await import('./relatorio7Pdf'); await baixarPdfM7(m, qual, lang); }
    catch (e) { console.error(e); setErro(t('Não foi possível gerar o PDF ({x}). O plano continua salvo; tente de novo.', { x: String((e as Error)?.message || e).slice(0, 80) })); }
    finally { setGerando(null); }
  };
  // visualização por páginas: o próprio PDF integral, para a tela e o arquivo serem o mesmo documento (AJ-07)
  useEffect(() => {
    if (modo !== 'paginas') return; let vivo = true, url = '';
    import('./relatorio7Pdf').then(x => x.urlPdfM7(m, 'completo', lang)).then(u => { url = u; if (vivo) setPdfUrl(u); else URL.revokeObjectURL(u); }).catch(e => setErro(String(e)));
    return () => { vivo = false; if (url) URL.revokeObjectURL(url); setPdfUrl(''); };
  }, [modo, m, lang]);
  const importar = async (f: File | undefined) => {
    if (!f) return; setErro('');
    try {
      const { planInput, caso } = lerJsonM7(await f.text());
      if (caso) useCaso.getState().importar(caso);
      const rel: Rel7 = { ...lerRel7(useCaso.getState() as any), congelado: planInput };
      useCaso.getState().preencher([{ campo: 'rel7', valor: rel }]);
    } catch (e) { setErro(String((e as Error).message || e)); }
    if (arq.current) arq.current.value = '';
  };
  const atualizar = () => { const rel = lerRel7(s as any); useCaso.getState().preencher([{ campo: 'rel7', valor: { ...rel, congelado: null, revisao_plano: (rel.revisao_plano || 1) + 1 } }]); };
  useEffect(() => { let v: string | null = null; try { v = sessionStorage.getItem('m7-volta'); sessionStorage.removeItem('m7-volta'); } catch { /* sem armazenamento */ }
    if (v) setTimeout(() => { const el = document.getElementById('m7-' + v); el?.scrollIntoView(); const h = document.getElementById('m7-' + v + '-t') as HTMLElement | null; if (h) { h.tabIndex = -1; h.focus(); } }, 60); }, []);
  const sit = m.situacao, pend = m.res.issues.filter(i => i.severity !== 'aviso').length;
  const vazio = !m.input.selections.some(x => x.active && x.optionId !== '__comum');
  const govAtiva = (m.input as any).__govAtiva !== false;
  const irPara = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); const el = document.getElementById(id); el?.scrollIntoView(); const h = document.getElementById(id + '-t') as HTMLElement | null; if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
  const sumario = [
    ...m.camadas.map(c => ({ id: 'm7-' + c.id, n: String(c.n), tit: c.titulo, desc: c.desc, nivel: 0 })),
  ];
  return <div className="rp-tela m7-tela">
    <a className="m7-pular" href="#m7-conteudo" onClick={irPara('m7-conteudo')}>{t('Pular para o conteúdo')}</a>
    <div className="m7-barra2" role="toolbar" aria-label={t('Relatório')}>
      <a href={href.plano()}><span aria-hidden="true">←</span> {t('Voltar ao plano')}</a>
      <label className="m7-modelo">{t('Modelo')} <select value="v7" onChange={e => { window.location.hash = href.plano(('relatorio-' + e.target.value) as any); }}>
        {['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7'].map(v => <option key={v} value={v}>{t('Modelo {n}', { n: v.slice(1) })}</option>)}</select></label>
      {!vazio ? <details className="m7-menu"><summary>{gerando ? t('Gerando…') : t('Exportar')}</summary><div role="group" aria-label={t('Exportar')}>
        {([['completo', t('Relatório completo (PDF)')], ['sintese', t('Síntese para decisão (PDF)')], ['execucao', t('Execução e orçamento (PDF)')], ['memoria', t('Memória de cálculo (PDF)')]] as [QualPdf, string][]).map(([k, r]) =>
          <button key={k} type="button" onClick={() => exportar(k)} disabled={!!gerando} aria-busy={gerando === k}>{r}</button>)}
        <button type="button" onClick={() => baixarTexto(m.arquivo + '.json', jsonM7(m, s))}>{t('JSON do caso')}</button>
        <label className="m7-importar">{t('Importar JSON')}<input ref={arq} type="file" accept="application/json,.json" onChange={e => importar(e.target.files?.[0])} /></label>
      </div></details> : null}
      <a className="m7-nav-rev" href="#/m7/contexto">{t('Revisar dados')}</a>
      <SalvoV />
    </div>
    {!vazio ? <nav className="m7-nav" aria-label={t('Camadas do relatório')}>
      <a href="#m7-capa" onClick={irPara('m7-capa')}>{t('Capa e sumário')}</a>
      {m.camadas.map(c => <a key={c.id} href={'#m7-' + c.id} onClick={irPara('m7-' + c.id)}>{c.n}. {c.titulo}</a>)}
      <span className="m7-modo" role="group" aria-label={t('Visualização')}>
        <button type="button" aria-pressed={modo === 'continuo'} onClick={() => setModo('continuo')}>{t('Leitura contínua')}</button>
        <button type="button" aria-pressed={modo === 'paginas'} onClick={() => setModo('paginas')}>{t('Em páginas (PDF)')}</button></span>
    </nav> : null}
    {erro ? <p className="m7-aviso pend m7-largura" role="alert">{erro}</p> : null}
    {rel7Incompativel(s as any) ? <p className="m7-aviso pend m7-largura" role="alert">{t('Os dados complementares deste caso vieram de uma versão mais nova e foram preservados sem alteração; esta versão não os lê.')}</p> : null}
    {congelado ? <p className="m7-aviso info m7-largura" role="note"><b>{t('Cenário congelado')}</b> · {t('Cenário congelado do arquivo importado (gerado em {d}). Com as referências atuais, o total seria {v}.', { d: dataExibicao(m.input.geradoEm, m.input.fuso, true), v: atual === null ? '—' : F.m(atual) })} <button type="button" className="m7-link" onClick={atualizar}>{t('Atualizar para as referências atuais (nova revisão)')}</button></p> : null}
    {vazio ? <main className="m7-doc m7-vazio" id="m7-conteudo">
      {/* AJ-02 e AJ-14: sem escopo de governança, um estado vazio curto, nunca um plano de custo zero */}
      <h1 tabIndex={-1} id="m7-conteudo-t">{t('Relatório de governança de IA na educação')}</h1>
      <p>{govAtiva ? t('Nenhuma opção de governança está selecionada. Este relatório só existe depois que você escolhe ao menos uma opção.') : t('A prioridade “Governando a IA na educação” não está marcada neste caso. Este relatório trata só da governança; as respostas da governança que você já deu continuam guardadas.')}</p>
      <p className="m7-links">{govAtiva ? <a href="#/m7/opcoes">{t('Escolher as opções (etapa 3)')}</a> : <a href="#/m7/desafios">{t('Marcar a prioridade de governança (etapa 2)')}</a>} <a href={href.plano()}>{t('Voltar ao plano')}</a> <a href={href.plano('relatorio-v1' as any)}>{t('Ver os relatórios do plano atual (Modelos 1 a 6)')}</a></p>
    </main>
    : modo === 'paginas' ? <div className="m7-paginas">{pdfUrl ? <iframe title={t('Relatório completo em páginas (PDF)')} src={pdfUrl} /> : <p className="m7-nota">{t('Gerando…')}</p>}</div>
    : <article className="m7-doc m7-doc1" lang={lang} id="m7-conteudo">
      {/* AJ-07: capa e sumário no padrão do Modelo 1 */}
      <section className="m7-capa1" id="m7-capa" aria-labelledby="m7-capa-t">
        <div className="m7-capa1-topo"><span className="rp-logos rp-logos--caixa">{LOGOS_INICIO.map(l => <img key={l.alt} src={l.src} alt={l.alt} width={l.largura} height={l.altura} />)}</span><span className="rp-mono">{dataExibicao(m.input.geradoEm, m.input.fuso)}</span></div>
        <div className="m7-capa1-meio"><p className="rp-mono">{t('Relatório de governança de IA na educação')}</p><h1 id="m7-capa-t" tabIndex={-1}>{m.titulo}</h1>
          <p className="m7-capa1-sub">{[m.input.context.rede, m.input.context.paisNome, t('{n} meses', { n: m.res.horizonte }), m.input.planId].filter(Boolean).join(' · ')}</p>
          <p><span className={'m7-situacao ' + sit}>{m.situacaoRotulo}</span> {pend ? <a className="m7-capa1-pend" href="#/m7/revisao">{pend === 1 ? t('1 pendência') : t('{n} pendências', { n: pend })}</a> : null}</p></div>
        <span className="m7-capa1-deco" aria-hidden="true" />
        <div className="m7-capa1-pe"><b>AI in Education Procurement Tool</b><span className="rp-mono">{t('versão {v} · revisão do plano {r}', { v: m.input.versions.app, r: m.input.revision })}</span></div>
      </section>
      <section className="m7-sumario1" aria-labelledby="m7-sum-t">
        <h2 id="m7-sum-t">{t('Sumário')}</h2>
        <ol className="rp1-indice">{sumario.map((x, i) => <li key={x.id} className={i === 0 ? 'is-forte' : undefined}><a href={'#' + x.id} onClick={irPara(x.id)}><span><b>{x.n}. {x.tit}</b><small>{x.desc}</small></span></a></li>)}</ol>
        <dl className="m7-kv m7-ident">{m.identificacao.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p className="m7-nota">{t('Documento de planejamento: não registra aprovação orçamentária ou institucional, não é parecer jurídico nem promessa de conformidade.')}</p>
      </section>
      {m.camadas.map(c => <CamadaV key={c.id} c={c} />)}
    </article>}
    <p className="m7-nota m7-largura">{t('Links compartilháveis da ferramenta incorporam as respostas do caso: quem receber poderá ver esse conteúdo, inclusive nomes de áreas ou pessoas que você tenha informado.')}</p>
  </div>;
}

export const RotuloSit = ({ children }: { children: ReactNode }) => <span className="m7-situacao">{children}</span>;
