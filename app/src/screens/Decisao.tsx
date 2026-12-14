// v022.1: resumo para quem decide (Storytelling with Data), a página do plano (#/plano) da governança, de Educando
// sobre a IA e das duas juntas. Cinco partes, cada uma com uma frase-conclusão, um só gráfico e um só destaque:
// a decisão, onde vai o dinheiro, quanto pode variar, condições antes de contratar e o que fazer, em ordem.
// Os números vêm de percurso/decisao.ts; o resumo técnico de antes (tabelas por categoria) fica no detalhamento.
import { useCaso, type CasoStore } from '../store';
import { t } from '../percurso/textos';
import { href } from '../percurso/rota';
import { decisaoDe, efeitoDaAcao, frentesDecisao, noMeio, type Decisao } from '../percurso/decisao';
import { moedaCurta } from './CartaoCusto';
import { SummaryPlano, Voltar } from './Summary';
import './decisao.css';

const pct = (x: number) => Math.round(x * 100) + '%';

function Secao({ id, kicker, titulo, lead, children }: { id: string; kicker: string; titulo: string; lead?: string; children: React.ReactNode }) {
  return <section className="dc-secao" aria-labelledby={'dc-' + id}>
    <p className="dc-kicker">{kicker}</p>
    <h2 className="dc-titulo" id={'dc-' + id}>{titulo}</h2>
    {lead ? <p className="dc-lead">{lead}</p> : null}
    {children}
  </section>;
}
const TituloGrafico = ({ titulo, unidade }: { titulo: string; unidade: string }) => <p className="dc-graf-tit">{titulo}<span>{unidade}</span></p>;

/** Barra de parte e todo: o maior item contra o resto. */
function ParteTodo({ d, f, rotuloResto }: { d: Decisao; f: (v: number) => string; rotuloResto: string }) {
  if (!d.maior) return null;
  const p = Math.max(0.02, Math.min(0.98, d.maior.pct));
  return <div className="dc-pt">
    <div className="dc-pt-barra" role="img" aria-label={t('{x}: {v} ({p}); {r}: {w} ({q})', { x: d.maior.nome, v: f(d.maior.valor), p: pct(d.maior.pct), r: rotuloResto, w: f(d.total - d.maior.valor), q: pct(1 - d.maior.pct) })}>
      <span className="dc-pt-maior" style={{ inlineSize: p * 100 + '%' }} /><span className="dc-pt-resto" style={{ inlineSize: (1 - p) * 100 + '%' }} />
    </div>
    <div className="dc-pt-leg" aria-hidden="true"><b>{d.maior.nome} · {f(d.maior.valor)} · {pct(d.maior.pct)}</b><span>{rotuloResto} · {f(d.total - d.maior.valor)} · {pct(1 - d.maior.pct)}</span></div>
  </div>;
}

function Decidir({ d, f }: { d: Decisao; f: (v: number) => string }) {
  const m = d.maior;
  const titulo = !m ? t('O plano custa {v} em {n} meses.', { v: f(d.total), n: d.meses })
    : m.estimado && m.pct >= 0.5 ? t('Aprove {v} para {n} meses só depois de uma cotação real de {x}, que é {p} do custo.', { v: f(d.total), n: d.meses, x: noMeio(m.nome), p: pct(m.pct) })
      : m.estimado ? t('O plano custa {v} em {n} meses. Antes de aprovar, confirme os preços de referência, a começar por {x} ({p} do custo).', { v: f(d.total), n: d.meses, x: noMeio(m.nome), p: pct(m.pct) })
        : t('O plano custa {v} em {n} meses; {x} é {p} do custo.', { v: f(d.total), n: d.meses, x: m.nome, p: pct(m.pct) });
  const antes = d.acoes.filter(a => a.alta).slice(0, 3);
  return <Secao id="decisao" kicker={t('A decisão')} titulo={titulo}>
    <p className="dc-numero">{f(d.total)}</p>
    <p className="dc-numero-nota">{d.existentes > 0
      ? t('Custo total do plano em {n} meses. O orçamento a pedir é {b}: {e} são de pessoal que a rede já paga.', { n: d.meses, b: f(d.total - d.existentes), e: f(d.existentes) })
      : t('Custo total do plano em {n} meses. Também é o orçamento a pedir.', { n: d.meses })}</p>
    <TituloGrafico titulo={t('Quanto pesa o maior item')} unidade={t('{m}, {n} meses', { m: d.moeda, n: d.meses })} />
    <ParteTodo d={d} f={f} rotuloResto={t('Todo o resto')} />
    <h3 className="dc-sub">{t('Decisões para você')}</h3>
    <ol className="dc-decisoes">{antes.map(a => <li key={a.texto}><b>{a.texto}</b><span>{efeitoDaAcao(d, a, f)}</span></li>)}</ol>
  </Secao>;
}

function Onde({ d, f }: { d: Decisao; f: (v: number) => string }) {
  const m = d.maior, resto = m ? d.total - m.valor : 0;
  const vezes = m && resto > 0 ? m.valor / resto : 0;
  const titulo = m && vezes >= 1.5 ? t('{x} custa {k} vezes o resto do plano junto.', { x: m.nome, k: new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(vezes) })
    : t('As três maiores partes somam {p} do custo.', { p: pct(d.partes.slice(0, 3).reduce((n, p) => n + p.valor, 0) / (d.total || 1)) });
  const partes = d.partes.length > 8 ? [...d.partes.slice(0, 7), { rotulo: t('Demais partes'), valor: d.partes.slice(7).reduce((n, p) => n + p.valor, 0) }] : d.partes;
  const max = Math.max(...partes.map(p => p.valor), 1);
  return <Secao id="onde" kicker={t('Onde vai o dinheiro')} titulo={titulo}>
    <TituloGrafico titulo={t('Custo por parte do plano')} unidade={t('{m}, {n} meses', { m: d.moeda, n: d.meses })} />
    <ul className="dc-barras">{partes.map(p => <li key={p.rotulo} className={p.destaque ? 'is-destaque' : undefined}>
      <span className="dc-barras-rot">{p.rotulo}</span>
      <span className="dc-barras-trilho"><span style={{ inlineSize: Math.max(0.4, p.valor / max * 100) + '%' }} /></span>
      <span className="dc-barras-val">{f(p.valor)}</span>
    </li>)}</ul>
    <h3 className="dc-sub">{t('O que o dinheiro paga')}</h3>
    <ul className="dc-kpis">
      <li><b>{pct(d.recorrentePct)}</b><span>{t('é operação e custo de utilidades, que se repetem todo mês')}</span></li>
      <li><b>{f(d.mensal)}</b><span>{t('por mês, durante os {n} meses do plano', { n: d.meses })}</span></li>
      {m && m.mensal > 0 ? <li className="is-destaque"><b>{f(m.mensal)}</b><span>{t('por mês só para {x}', { x: noMeio(m.nome) })}</span></li> : null}
    </ul>
    {d.recorrentePct >= 0.5 ? <p className="dc-frase">{t('Trate o plano como um serviço contínuo: decida antes do mês {n} o que continua e quanto vai custar.', { n: d.meses })}</p> : null}
  </Secao>;
}

function Variar({ d, f }: { d: Decisao; f: (v: number) => string }) {
  if (!d.tornado.length) return null;
  const top = d.tornado[0], amp = Math.max(...d.tornado.map(r => Math.max(Math.abs(r.baixo), Math.abs(r.alto))), 1);
  const ampTop = Math.max(Math.abs(top.baixo), top.alto);
  const titulo = top.id === 'maior' && d.maior ? t('O preço de {x} pode mudar o total em até {v} para cada lado.', { x: noMeio(d.maior.nome), v: f(ampTop) })
    : top.id === 'taxa' ? t('A rota de contratação pode reduzir o total em até {v}.', { v: f(Math.abs(top.baixo)) })
      : t('Os salários podem mudar o total em até {v} para cada lado.', { v: f(ampTop) });
  const w = (v: number) => Math.abs(v) / amp * 50 + '%';
  return <Secao id="variar" kicker={t('Quanto pode variar')} titulo={titulo}>
    <TituloGrafico titulo={t('Mudança no total se uma premissa muda')} unidade={t('{m}, em torno do total de {v}', { m: d.moeda, v: f(d.total) })} />
    <ul className="dc-tornado">{d.tornado.map(r => <li key={r.id} className={r.destaque ? 'is-destaque' : undefined}>
      <span className="dc-tornado-rot">{r.rotulo}</span>
      <span className="dc-tornado-area" role="img" aria-label={t('{r}: {a} a {b}', { r: r.rotulo, a: f(r.baixo), b: f(r.alto) })}>
        <span className="dc-tornado-eixo" />
        {r.baixo < 0 ? <span className="dc-tornado-neg" style={{ inlineSize: w(r.baixo) }} /> : null}
        {r.alto > 0 ? <span className="dc-tornado-pos" style={{ inlineSize: w(r.alto) }} /> : null}
      </span>
      <span className="dc-tornado-val">{r.alto > 0 ? '−' + f(Math.abs(r.baixo)) + ' / +' + f(r.alto) : '−' + f(Math.abs(r.baixo))}</span>
    </li>)}</ul>
    <p className="dc-tornado-eixos" aria-hidden="true"><span /><span className="dc-tornado-escala"><span>{f(d.total + top.baixo)}</span><b>{f(d.total)}</b><span>{f(d.total + top.alto)}</span></span><span /></p>
    <p className="dc-nota">{t('Cada barra recalcula o plano com uma premissa mudada e as demais fixas. Viagens, overhead e taxa acompanham a base sobre a qual incidem.')}</p>
    {d.premissas.length ? <>
      <h3 className="dc-sub">{t('O que confirmar, do maior efeito para o menor')}</h3>
      <div className="dc-tabela-caixa"><table className="dc-tabela"><thead><tr><th scope="col">{t('Premissa')}</th><th scope="col">{t('Hoje')}</th><th scope="col">{t('Situação')}</th></tr></thead>
        <tbody>{d.premissas.map(p => <tr key={p.rotulo}><th scope="row">{p.rotulo}</th><td>{p.hoje}</td><td className={p.alerta ? 'dc-alerta' : undefined}>{p.status}</td></tr>)}</tbody></table></div>
    </> : null}
  </Secao>;
}

function Condicoes({ d, f }: { d: Decisao; f: (v: number) => string }) {
  if (!d.condicoes.length) return null;
  const n = d.condicoes.length;
  const c1 = d.condicoes.findIndex(c => c.protege !== null);
  return <Secao id="condicoes" kicker={t('Condições antes de contratar')}
    titulo={n === 1 ? t('Uma condição protege o plano. Ela precisa estar pronta antes de qualquer contrato.') : t('{n} condições protegem o plano. Todas precisam estar prontas antes de qualquer contrato.', { n })}>
    {d.maior && c1 >= 0 ? <>
      <TituloGrafico titulo={t('O que a condição {n} protege', { n: c1 + 1 })} unidade={t('{m}, {n} meses', { m: d.moeda, n: d.meses })} />
      <ParteTodo d={d} f={f} rotuloResto={t('Todo o resto')} />
    </> : null}
    <div className="dc-tabela-caixa"><table className="dc-tabela dc-tabela--cond"><thead><tr><th scope="col" className="dc-n"><span className="pc-sr">{t('Número')}</span></th><th scope="col">{t('Condição')}</th><th scope="col">{t('O que protege')}</th><th scope="col">{t('Quando')}</th></tr></thead>
      <tbody>{d.condicoes.map((c, i) => <tr key={c.titulo}><td className="dc-n">{i + 1}</td><th scope="row">{c.titulo}<span>{c.texto}</span></th>
        <td>{c.protege !== null ? t('{v} do plano', { v: f(c.protege) }) : t('O plano todo')}</td><td>{c.quando}</td></tr>)}</tbody></table></div>
  </Secao>;
}

function Acoes({ d, f }: { d: Decisao; f: (v: number) => string }) {
  const altas = d.acoes.filter(a => a.alta).length;
  return <Secao id="acoes" kicker={t('O que fazer, em ordem')}
    titulo={t('{n} ações. As {k} em azul decidem se o plano pode seguir.', { n: d.acoes.length, k: altas })}>
    <div className="dc-tabela-caixa"><table className="dc-tabela dc-tabela--acoes"><thead><tr><th scope="col" className="dc-n">#</th><th scope="col">{t('Ação')}</th><th scope="col">{t('Quando')}</th><th scope="col">{t('Por que importa')}</th></tr></thead>
      <tbody>{d.acoes.map((a, i) => <tr key={a.texto} className={a.alta ? 'is-alta' : undefined}><td className="dc-n">{i + 1}</td><th scope="row">{a.texto}</th><td>{a.quando}</td><td className="dc-efeito">{efeitoDaAcao(d, a, f)}</td></tr>)}</tbody></table></div>
    <p className="dc-nota">{t('O cálculo de cada valor, opção por opção, está no')} <a href={href.plano('detalhe')}>{t('Detalhamento completo')}</a>.</p>
  </Secao>;
}

export function ResumoDecisao({ s }: { s: CasoStore }) {
  const fs = frentesDecisao(s.ctx), d = decisaoDe(s as any, fs);
  const f = (v: number) => moedaCurta(v, d.moeda);
  // v022.1 (pedido do Emanuel): a página do plano abre com o Summary (CapEx, OpEx, custo de utilidades, total e categorias);
  // o resumo para quem decide vem logo abaixo, na mesma página
  return <div className="pl-junto">
    <SummaryPlano />
    <article className="dc dc--abaixo" aria-labelledby="dc-parte">
      <h2 id="dc-parte" className="dc-parte">{t('Resumo para quem decide')}</h2>
      <Decidir d={d} f={f} />
      <Onde d={d} f={f} />
      <Variar d={d} f={f} />
      <Condicoes d={d} f={f} />
      <Acoes d={d} f={f} />
      <Voltar />
    </article>
  </div>;
}

/** A página do plano no percurso da governança, de Educando sobre a IA e das duas juntas. */
export function PaginaDecisao() { const s = useCaso(); return <ResumoDecisao s={s} />; }
