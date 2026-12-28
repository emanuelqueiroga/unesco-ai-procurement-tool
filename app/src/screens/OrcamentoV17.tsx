// Versão de teste v017: o orçamento em três passos, como na tabela de categorias de custo.
// 1) Categorias: a equipe marca as categorias de cada desafio. 2) Opções: em cada categoria, marca as opções
// (presencial, online…). 3) Valores: para cada opção marcada, quantidade × valor unitário (ou valor por fase).
// Nada vem marcado; só quantidades e valores unitários com referência aparecem sugeridos depois da escolha.
import { useId } from 'react';
import { useCaso, telasAtivas, type CasoStore } from '../store';
import { OptionCard, OptionCardGroup, Popover, TextField, Button } from '../ui';
import { CampoNumero } from '../percurso/CampoNumero';
import { LOC } from '../domain';
import { t } from '../percurso/textos';
import { href } from '../percurso/rota';
import { orcamentoV16, raizOrcamento, resumoFases, categoriasEscolhidas, categoriaObrigatoria, todosObrigatorios, semFases, DURACAO_GOV_PADRAO, type CategoriaV16 } from '../percurso/orcamentoV016';
import { TIPOS, ORDEM_TIPOS, NOME_PERFIL, chaveOpcao, ehParametro, PARAMETROS, type TipoCusto, type LinhaOpcao, type PapelExtra, type EntradaD2 } from '../percurso/custosV017';
import { alterarLit, lerLit, selecoesLit } from '../percurso/letramento';
import { ehSugerido } from '../percurso/padroesTeste';
import { formatarMoedaEst, type FrenteEstimativa } from '../percurso/estimativasOrcamento';
import { gravarOrc } from './OrcamentoV16';
import { CartaoComLista, DicaGov, type GrupoDica } from './InfoDica';
import { explicacaoGov } from '../percurso/explicacoesGov';
import { CATEGORIAS } from '../domain/catalogo_v016.js';
import { OPCOES_ESCALA_LIT } from '../percurso/letramentoV23';
import { ADICIONAIS, ID_ADICIONAIS, PERGUNTAS_ADICIONAIS, FORMACAO_AD, type SalvoAdicionais } from '../percurso/adicionaisGov';
import { FORMACAO_GOV } from '../percurso/formacaoGov';
import './moldura.css';

const telaFases = (f: FrenteEstimativa) => f === 'letramento' ? 'lit-fases' : 'ed-fases';
/** v022.1: link para a tela das fases no capítulo em que ela está no fluxo do caso. */
const hrefFases = (s: CasoStore, f: FrenteEstimativa) => { const id = telaFases(f), x = telasAtivas(s).find(q => q.id === id); return href.pergunta(x ? x.capitulo : 2, id); };
/** v022.1: governança e letramento têm explicações, "i" com listas e a mesma página de custos adicionais. */
const comExplicacao = (f: FrenteEstimativa) => f === 'governanca' || f === 'letramento';
const nomeCatPt = (f: FrenteEstimativa, id: string) => String(((CATEGORIAS as any)[f] as any[] || []).find(c => c.id === id)?.nome || '');
/** v018: o nome em português de uma categoria da governança (chave da explicação do "i"). */
const nomeGovPt = (id: string) => String(((CATEGORIAS as any).governanca as any[]).find(c => c.id === id)?.nome || '');
const nomeCat = (c: { n: string; nome: string }) => (c.n ? c.n + ' ' : '') + t(c.nome);
/** Item do orçamento: o nome já vem traduzido. */
const nomeItem = (c: { n: string; nome: string }) => (c.n ? c.n + ' ' : '') + c.nome;
/** Agrupa as categorias pelo desafio (na educação, um grupo só). */
function porGrupo<T extends { grupo: string }>(lista: T[]): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const c of lista) { const k = c.grupo || ''; m.set(k, [...(m.get(k) || []), c]); }
  return [...m.entries()];
}

/** Passo 1: categorias de custo de cada desafio escolhido. */
export function CategoriasV17({ s, frente, desafio }: { s: CasoStore; frente: FrenteEstimativa; desafio?: string }) {
  const o = orcamentoV16(s, frente), sel = categoriasEscolhidas(s, frente);
  const marcar = (id: string, on: boolean) => {
    if (categoriaObrigatoria(frente, id)) return;
    const atual = categoriasEscolhidas(useCaso.getState(), frente).filter(x => !categoriaObrigatoria(frente, x));
    gravarOrc(frente, 'moeda', o.moeda);
    gravarOrc(frente, 'categorias', on ? [...atual.filter(x => x !== id), id] : atual.filter(x => x !== id));
  };
  // v019: com `desafio`, só as categorias desse desafio (uma página por desafio), sem repetir o nome do desafio
  const disponiveis = desafio ? o.disponiveis.filter(c => c.desafio === desafio) : o.disponiveis;
  if (!disponiveis.length) return <p className="pc-nota">{t('Escolha pelo menos um desafio no Contexto para ver as categorias de custo.')}</p>;
  return <div className="pv-v17" id="categorias" tabIndex={-1}>
    {porGrupo(disponiveis).map(([grupo, cats]) => <section key={grupo} className="pv-v17-grupo">
      {grupo && !desafio ? <h2 className="pv-v17-desafio">{grupo}</h2> : null}
      <OptionCardGroup className="pc-lit-opcoes" label={grupo || t('Categorias de custo')} type="checkbox">
        {cats.map(c => { const gov = comExplicacao(frente), exp = gov ? explicacaoGov(c.nome) : undefined;
          // v022.1 (governança): a legenda é a explicação da categoria e o "i" lista as opções que vêm depois
          const cartao = <OptionCard key={c.id} name="categorias" value={c.id} type="checkbox" checked={sel.includes(c.id)} disabled={categoriaObrigatoria(frente, c.id)}
            label={exp ? <>{nomeCat(c)}<span className="pr-optioncard-desc">{t(exp)}</span></> : nomeCat(c)}
            subtext={!gov && c.opcoes.length ? t('{n} opções', { n: c.opcoes.length }) : undefined} onChange={(id, on) => marcar(id, on)} />;
          return gov ? <CartaoComLista key={c.id} nome={nomeCat(c)} grupos={[{ titulo: t('Opções'), itens: c.opcoes.map(r => t(r)) }]}>{cartao}</CartaoComLista> : cartao; })}
      </OptionCardGroup>
    </section>)}
  </div>;
}

/** Passo 2: opções de cada categoria escolhida. v018 (governança): com `cat`, só a categoria da página; a duração do
 *  plano e os custos adicionais ficam na última página (AdicionaisPaginaV18). */
export function OpcoesV17({ s, frente, cat }: { s: CasoStore; frente: FrenteEstimativa; cat?: string }) {
  const o = orcamentoV16(s, frente), fmt = (v: number) => formatarMoedaEst(v, o.moeda);
  const marcar = (c: CategoriaV16, r: string, on: boolean) => {
    const x = raizOrcamento(useCaso.getState(), frente).itens?.[c.id]?.opcoes, atual: string[] = Array.isArray(x) ? x : [];
    gravarOrc(frente, 'itens.' + c.id + '.opcoes', on ? [...atual.filter(v => v !== r), r] : atual.filter(v => v !== r));
  };
  if (!o.itens.length) return <p className="pc-nota">{t('Volte e escolha pelo menos uma categoria de custo.')}</p>;
  // v017: a tela Valores saiu; o que só existia nela (duração ou resumo das fases, total da categoria, valor das
  // categorias sem opções e custo por fase) fica aqui.
  const lista = cat ? o.itens.filter(i => i.id === cat) : o.itens;
  return <div className="pv-v17" id="opcoes" tabIndex={-1}>
    {cat ? null : semFases(frente) ? <div className="pv-v17-campos">{(() => { const campo = <CampoNumero label={t('Duração do plano (meses)')} value={raizOrcamento(s, frente).duracao ?? DURACAO_GOV_PADRAO} suggested={raizOrcamento(s, frente).duracao == null} onChange={v => gravarOrc(frente, 'duracao', v === '' ? undefined : v)} />;
      return frente === 'governanca' ? <div className="pc-dica-campo">{campo}<DicaGov chave="Duração do plano (meses)" inicio /></div> : campo; })()}</div>
      : <p className="pv-v17-fases-resumo">{resumoFases(s, frente)} · {o.moeda} · <a href={hrefFases(s, frente)}>{t('Alterar fases')}</a></p>}
    {porGrupo(lista).map(([grupo, itens]) => <section key={grupo} className="pv-v17-grupo">
      {grupo ? <h2 className="pv-v17-desafio">{grupo}</h2> : null}
      {itens.map(i => <div key={i.id} className="pv-v17-cat">
        <div className="pv-v17-cat-cab"><h3 className="pv-v17-cat-nome">{nomeItem(i)}{comExplicacao(frente) ? <DicaGov chave={nomeCatPt(frente, i.id)} nome={nomeItem(i)} inicio /> : null}</h3><span className="pv-v17-cat-total">{i.valor === null ? '—' : fmt(i.valor)}</span></div>
        {i.id === ID_ADICIONAIS ? <AdicionaisV18 s={s} frente={frente} linhas={i.linhas} moeda={o.moeda} />
        : todosObrigatorios(frente, i.id) ? i.opcoes.map(r => <CampoParametro key={r} s={s} rotulo={r} titulo />)
        : i.opcoes.length ? <OptionCardGroup className="pc-lit-opcoes" label={nomeItem(i)} type="checkbox">
          {(() => { const previa = comExplicacao(frente) ? previaGov(s, i, frente) : null; return i.opcoes.map(r => { const on = i.marcadas.includes(r), l = i.linhas.find(x => x.rotulo === r);
            const exp = previa ? explicacaoGov(r) : undefined;
            // v022.1 (governança): a legenda é a explicação da opção e o "i" lista a equipe e os campos que se abrem ao marcá-la
            const cartao = <OptionCard key={r} name={'op-' + i.id} value={r} type="checkbox" checked={on} label={exp ? <>{t(r)}<span className="pr-optioncard-desc">{t(exp)}</span></> : t(r)} onChange={(_v, v) => marcar(i, r, v)} />;
            return [previa ? <CartaoComLista key={r} nome={t(r)} grupos={gruposOpcaoGov(previa.get(r))}>{cartao}</CartaoComLista> : cartao,
              on ? <div key={r + '-abre'} className="pv-v17-abre">{ehParametro(frente, i.id, r) ? <CampoParametro s={s} rotulo={r} /> : l ? <LinhaValor s={s} frente={frente} cat={i.id} l={l} moeda={o.moeda} /> : null}</div> : null]; }); })()}
        </OptionCardGroup> : i.linhas.map(l => <LinhaValor key={l.chave} s={s} frente={frente} cat={i.id} l={l} moeda={o.moeda} />)}
      </div>)}
    </section>)}
    {!semFases(frente) && o.fases.length ? <div className="pv-por-fase" aria-label={t('Custo por fase')}>
      <h3 className="pv-rec-grupo">{t('Custo por fase')}</h3>
      {o.fases.map(f => <div key={f.id} className="pv-por-fase-linha"><span>{f.nome} · {t('{n} meses', { n: f.meses })}</span>
        <span className="pv-por-fase-num">{f.informado + f.estimado ? fmt(f.informado + f.estimado) : '—'}</span></div>)}
    </div> : null}
  </div>;
}

/** v018 (governança): última página do fluxo: a duração do plano (padrão de 12 meses) e os custos adicionais. */
export function AdicionaisPaginaV18({ s, frente = 'governanca' }: { s: CasoStore; frente?: FrenteEstimativa }) {
  const o = orcamentoV16(s, frente), i = o.itens.find(x => x.id === ID_ADICIONAIS);
  const fmt = (v: number) => formatarMoedaEst(v, o.moeda);
  return <div className="pv-v17" id="opcoes" tabIndex={-1}>
    {semFases(frente) ? <div className="pv-v17-campos"><div className="pc-dica-campo"><CampoNumero label={t('Duração do plano (meses)')} value={raizOrcamento(s, frente).duracao ?? DURACAO_GOV_PADRAO} suggested={raizOrcamento(s, frente).duracao == null}
      onChange={v => gravarOrc(frente, 'duracao', v === '' ? undefined : v)} /><DicaGov chave="Duração do plano (meses)" inicio /></div></div>
      : <p className="pv-v17-fases-resumo">{resumoFases(s, frente)} · {o.moeda} · <a href={hrefFases(s, frente)}>{t('Alterar fases')}</a></p>}
    {i ? <section className="pv-v17-grupo"><div className="pv-v17-cat">
      <div className="pv-v17-cat-cab"><h3 className="pv-v17-cat-nome">{nomeItem(i)}<DicaGov chave={nomeGovPt(i.id)} nome={nomeItem(i)} inicio /></h3><span className="pv-v17-cat-total">{i.valor === null ? '—' : fmt(i.valor)}</span></div>
      <AdicionaisV18 s={s} frente={frente} linhas={i.linhas} moeda={o.moeda} />
    </div></section> : <p className="pc-nota">{t('Volte e escolha pelo menos uma categoria de custo.')}</p>}
  </div>;
}

/** v022.1 (governança): as linhas de todas as opções da categoria, como ficariam se fossem marcadas (para o "i"). */
function previaGov(s: CasoStore, c: CategoriaV16, f: FrenteEstimativa = 'governanca'): Map<string, LinhaOpcao> {
  const raiz = raizOrcamento(s, f), itens = raiz.itens || {};
  const nova = { ...raiz, categorias: [c.id], itens: { ...itens, [c.id]: { ...(itens[c.id] || {}), opcoes: [...c.opcoes] } } };
  const sx: any = { ...s, ctx: f === 'letramento' ? { ...s.ctx, letramento: { ...(s.ctx.letramento || {}), orcamento: nova } } : { ...s.ctx, govOrcamento: nova } };
  const item = orcamentoV16(sx, f).itens.find(x => x.id === c.id);
  return new Map((item?.linhas || []).map(l => [l.rotulo, l]));
}

/** v022.1 (governança): o que se abre ao marcar a opção: os papéis da equipe de referência e os campos a preencher. */
function gruposOpcaoGov(l?: LinhaOpcao): GrupoDica[] {
  if (!l) return [];
  const def = TIPOS[l.tipo], papeis = (l.time || []).filter(p => !p.extra).map(p => t(p.papel));
  const campos = [
    ...(l.tipo === 'time' && !l.continua ? [t('Meses de trabalho')] : []),
    ...(l.entradas || []).map(e => e.rotulo),
    ...(l.tipo !== 'time' && def.qtd ? [t(def.qtd), ...(def.horas ? [t(def.horasRotulo || 'Horas por pessoa')] : []), ...(def.unit ? [t(def.unit)] : [])] : []),
  ];
  return [{ titulo: t('Equipe de referência'), itens: papeis }, { titulo: t('Campos a preencher'), itens: campos }].filter(g => g.itens.length);
}

function Selecao({ label, value, opcoes, onChange }: { label: string; value: string; opcoes: [string, string][]; onChange: (v: string) => void }) {
  const id = useId();
  return <div className="pcx-campo pv-v17-tipo"><label className="pcx-rotulo" htmlFor={id}>{label}</label>
    <select id={id} className="pcx-select" value={value} onChange={ev => onChange(ev.target.value)}>{opcoes.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>;
}

/** Uma opção marcada: como calcular, os campos do tipo e o resultado por fase. */
function LinhaValor({ s, frente, cat, l, moeda }: { s: CasoStore; frente: FrenteEstimativa; cat: string; l: LinhaOpcao; moeda: string }) {
  const caminho = 'itens.' + cat + '.custos.' + chaveOpcao(l.rotulo), def = TIPOS[l.tipo], fases = orcamentoV16(s, frente).fases;
  const atual = () => raizOrcamento(useCaso.getState(), frente).itens?.[cat]?.custos?.[chaveOpcao(l.rotulo)] || {};
  const gravar = (campo: string, v: unknown) => gravarOrc(frente, caminho, { ...atual(), [campo]: v === '' ? undefined : v });
  const nome = t(l.rotulo), fmt = (v: number) => formatarMoedaEst(v, moeda);
  return <div className={'pv-v17-linha pv-v17-linha--' + l.status} role="group" aria-label={nome}>
    <div className="pv-v17-linha-cab">
      <h4 className="pv-v17-op">{nome}</h4>
      <p className={'pv-v17-total' + (l.status === 'referencia' ? ' pc-rec-valor--est' : '')}>{l.total === null ? '—' : fmt(l.total)}</p>
    </div>
    {comExplicacao(frente) && l.capex != null && l.opex != null && l.total !== null ? <p className="pv-v17-capex">CapEx {fmt(l.capex)} · OpEx {fmt(l.opex)}{l.uso ? ' · ' + t(frente === 'letramento' ? 'Custo de utilidades' : 'Uso') + ' ' + fmt(l.uso) : ''}</p> : null}
    {l.entradas?.length ? <EntradasD2 entradas={l.entradas} moeda={moeda} atual={atual} gravar={gravar} /> : null}
    {comExplicacao(frente) ? null : <Selecao label={t('Como calcular')} value={l.tipo} opcoes={ORDEM_TIPOS.map(k => [k, t(k === 'fechado' && semFases(frente) ? 'Valor total' : TIPOS[k].rotulo)])}
      onChange={v => gravarOrc(frente, caminho, { ...atual(), tipo: v as TipoCusto, unit: undefined, horas: undefined, ...(v === 'fechado' ? {} : { fases: undefined }) })} />}
    {l.tipo === 'time' ? <EquipeV18 l={l} moeda={moeda} atual={atual} gravar={gravar} />
      : l.tipo === 'comp' ? null
      : l.tipo === 'fechado'
      ? <div className="pv-v17-campos">{fases.map(f => <CampoNumero key={f.id} label={semFases(frente) ? t('Valor total') + ' (' + moeda + ')' : f.nome} value={l.valoresFase[f.id] ?? ''} decimais
          onChange={v => gravarOrc(frente, caminho, { ...atual(), fases: { ...(atual().fases || {}), [f.id]: v === '' ? undefined : v } })} />)}</div>
      : <div className="pv-v17-campos">
          <CampoNumero label={t(def.qtd!)} value={l.qtd ?? ''} suggested={l.qtdSugerida} decimais={l.tipo === 'equipe'} onChange={v => gravar('qtd', v)} />
          {def.horas ? <CampoNumero label={t(def.horasRotulo || 'Horas por pessoa')} value={l.horas ?? ''} suggested={(l.esforcoC && !!l.horas) || !!l.horasSugerida} decimais onChange={v => gravar('horas', v)} /> : null}
          <CampoNumero label={t(def.unit!) + ' (' + moeda + ')'} value={l.unitDaReferencia ? '' : l.unit ?? ''} decimais placeholder={l.unitRef === null ? undefined : new Intl.NumberFormat(String(LOC()), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(l.unitRef)}
            hint={l.unitRef === null ? undefined : l.refPais ? t('Vazio = salário do país (ILOSTAT) com encargos ({v}).', { v: fmt(l.unitRef) }) : frente === 'governanca' ? t('Vazio = estimativa de referência ({v}).', { v: fmt(l.unitRef) }) : t('Vazio = referência genérica ({v}).', { v: fmt(l.unitRef) })} onChange={v => gravar('unit', v)} />
        </div>}
    {comExplicacao(frente) && l.conta && l.status !== 'falta' ? <ComoCalculado l={l} /> : null}
    {l.nota && l.status !== 'falta' ? <p className="pc-nota">{l.nota}</p> : null}
    {l.tipo === 'time' ? null
      : l.qtdSugerida ? <p className="pc-nota">{l.fonte === 'gov31' || l.fonte === 'plano' ? t('Quantidade sugerida pela ferramenta (estimativa de referência); altere se precisar.') : t('Quantidade sugerida a partir do Contexto; altere se precisar.')}</p> : null}
    {l.status === 'falta' ? <p className="pv-v17-falta">{t('Falta')}: {l.falta.join(', ')}</p>
      : semFases(frente) ? (l.status === 'referencia' && !l.refPais ? <p className="pv-v17-fases">{t('estimativa de referência, que pode variar conforme o contexto')}</p> : null)
      : <p className="pv-v17-fases">{fases.map(f => f.nome + ' ' + fmt(l.porFase[f.id] || 0)).join(' · ')}{l.status === 'referencia' ? ' · ' + (l.refPais ? t('salário do país (ILOSTAT)') : frente === 'letramento' ? t('estimativa de referência, que pode variar conforme o contexto') : t('referência genérica, igual para todos os países')) : ''}</p>}
  </div>;
}

/** v018 (governança): a equipe de referência da opção — meses (no trabalho pontual), resumo da equipe e, aberto sob
 *  pedido, pessoas e custo mensal de cada papel. Os detalhes de cada papel ficam em "Como foi calculado". */
function EquipeV18({ l, moeda, atual, gravar }: { l: LinhaOpcao; moeda: string; atual: () => any; gravar: (campo: string, v: unknown) => void }) {
  const n2 = (v: number) => new Intl.NumberFormat(String(LOC()), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  const gravarPapel = (papel: string, campo: 'qtd' | 'unit' | 'existente' | 'meses', v: number | '' | boolean) => { const ps = { ...(atual().papeis || {}) }; ps[papel] = { ...(ps[papel] || {}), [campo]: v === '' || v === false ? undefined : v };
    // v022.1 (Modelo 7, AJ-04): a caixa é a mesma informação da parcela coberta (100% ou 0%)
    if (campo === 'existente') ps[papel].coberto = v === true ? 100 : undefined;
    gravar('papeis', ps); };
  const salvo = atual(), time = l.time || [];
  return <>
    {l.continua ? null : <div className="pv-v17-campos"><CampoNumero label={t('Meses de trabalho')} value={l.horas ?? ''} suggested={!(salvo.horas > 0)} decimais onChange={v => gravar('horas', v)} /></div>}
    <p className="pc-nota">{t(l.continua ? 'Equipe de referência (grau C): {n} pessoas durante todo o plano.' : 'Equipe de referência (grau C): {n} pessoas.', { n: new Intl.NumberFormat(String(LOC())).format(l.qtd || 0) })} <a href={'#/esforcos/' + l.chave}>{t('De onde vem')}</a></p>
    <details className="pv-equipe">
      <summary>{t('Ajustar a equipe')}</summary>
      {time.filter(p => !p.extra).map(p => <div key={p.papel} className="pv-equipe-papel" role="group" aria-label={t(p.papel)}>
        <p className="pv-equipe-nome"><b>{t(p.papel)}</b> <span>{Math.round(p.dedicacao * 100)}% · {t(NOME_PERFIL[p.perfil])}{p.especialista ? ' · ' + t('prêmio de especialista') : ''}{p.prazo === 'plano' && !l.continua ? ' · ' + t('Durante todo o plano') : ''}</span></p>
        <div className="pv-v17-campos">
          <CampoNumero label={t('Pessoas')} value={p.qtdInformada ? p.qtd : ''} placeholder={String(p.qtdRef)} decimais onChange={v => gravarPapel(p.papel, 'qtd', v)} />
          {/* v022.1: meses de cada papel (o prazo próprio ou o da opção), na opção de trabalho pontual */}
          {l.continua || p.prazo === 'plano' ? null : <CampoNumero label={t('Meses')} value={p.mesesInformado ? p.meses ?? '' : ''} placeholder={p.mesesRef == null ? undefined : String(p.mesesRef)} decimais onChange={v => gravarPapel(p.papel, 'meses', v)} />}
          <CampoNumero label={t('Custo mensal por pessoa') + ' (' + moeda + ')'} value={p.daRef ? '' : p.unit ?? ''} placeholder={p.ref === null ? undefined : n2(p.ref)} decimais
            hint={p.ref === null ? undefined : p.salPais ? t(p.especialista ? 'Vazio = salário do país (ILOSTAT) com encargos e prêmio de especialista.' : 'Vazio = salário do país (ILOSTAT) com encargos.') : t('Vazio = mediana mundial do ILOSTAT.')} onChange={v => gravarPapel(p.papel, 'unit', v)} />
        </div>
        {p.coberto && p.coberto > 0 && p.coberto < 100 ? <p className="pc-nota">{t('Parcela já coberta por recursos existentes: {p}% (ajuste na etapa 6 do relatório de governança).', { p: p.coberto })} <a href="#/m7/recursos">{t('Abrir')}</a></p>
          : <label className="pv-equipe-existente"><input type="checkbox" checked={p.existente} onChange={e => gravarPapel(p.papel, 'existente', e.target.checked)} /> {t('Servidor que já existe (fora do desembolso novo)')}</label>}
        {p.dedInformada || (p.inicio && p.inicio > 1) ? <p className="pc-nota">{t('Dedicação {d}% e início no mês {m}, definidos na etapa 4 do relatório de governança.', { d: Math.round(p.dedicacao * 100), m: p.inicio || 1 })} <a href="#/m7/entregas">{t('Abrir')}</a></p> : null}
      </div>)}
      <PapeisExtra atual={atual} gravar={gravar} moeda={moeda} time={time} />
    </details>
  </>;
}

/** v018.1: papéis que a pessoa acrescenta à equipe (nome, perfil, pessoas, dedicação, prêmio e servidor existente). */
function PapeisExtra({ atual, gravar, moeda, time }: { atual: () => any; gravar: (campo: string, v: unknown) => void; moeda: string; time: LinhaOpcao['time'] }) {
  const lista: PapelExtra[] = Array.isArray(atual().papeisExtra) ? atual().papeisExtra : [];
  const salvar = (nova: PapelExtra[]) => gravar('papeisExtra', nova.length ? nova : undefined);
  const mudar = (id: string, campo: keyof PapelExtra, v: unknown) => salvar(lista.map(x => x.id === id ? { ...x, [campo]: v === '' || v === false ? undefined : v } : x));
  const adicionar = () => salvar([...lista, { id: 'p' + Date.now().toString(36), papel: '', perfil: 2, qtd: 1, dedicacao: 1 }]);
  const n2 = (v: number) => new Intl.NumberFormat(String(LOC()), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  return <div className="pv-equipe-extra">
    {lista.map(x => { const calc = time?.find(p => p.extra === x.id);
      return <div key={x.id} className="pv-equipe-papel" role="group" aria-label={x.papel || t('Novo papel')}>
        <TextField label={t('Papel')} value={x.papel || ''} onChange={v => mudar(x.id, 'papel', v)} />
        <Selecao label={t('Perfil (salário do país)')} value={String(x.perfil)} opcoes={([1, 2, 3, 4] as const).map(g => [String(g), t(NOME_PERFIL[g])])} onChange={v => mudar(x.id, 'perfil', Number(v))} />
        <div className="pv-v17-campos">
          <CampoNumero label={t('Pessoas')} value={x.qtd ?? ''} decimais onChange={v => mudar(x.id, 'qtd', v)} />
          <CampoNumero label={t('Dedicação (%)')} value={x.dedicacao ? Math.round(x.dedicacao * 100) : ''} decimais onChange={v => mudar(x.id, 'dedicacao', v === '' ? '' : Number(v) / 100)} />
          <CampoNumero label={t('Custo mensal por pessoa') + ' (' + moeda + ')'} value={x.unit ?? ''} placeholder={calc?.ref == null ? undefined : n2(calc.ref)} decimais
            hint={t('Vazio = salário do país (ILOSTAT) do perfil, com encargos.')} onChange={v => mudar(x.id, 'unit', v)} />
        </div>
        <label className="pv-equipe-existente"><input type="checkbox" checked={!!x.especialista} onChange={e => mudar(x.id, 'especialista', e.target.checked)} /> {t('Exige competências de IA, dados ou segurança digital (prêmio de especialista)')}</label>
        <label className="pv-equipe-existente"><input type="checkbox" checked={!!x.existente} onChange={e => mudar(x.id, 'existente', e.target.checked)} /> {t('Servidor que já existe (fora do desembolso novo)')}</label>
        <p><Button variant="secondary" size="sm" onClick={() => salvar(lista.filter(y => y.id !== x.id))}>{t('Remover papel')}</Button></p>
      </div>; })}
    <p><Button variant="secondary" size="sm" onClick={adicionar}>{t('Adicionar papel')}</Button></p>
  </div>;
}

/** v018.1 (desafio 2): campos da opção além da equipe (quantidades, valores e a escolha construir ou contratar). */
function EntradasD2({ entradas, moeda, atual, gravar }: { entradas: EntradaD2[]; moeda: string; atual: () => any; gravar: (campo: string, v: unknown) => void }) {
  const gravarQ = (id: string, v: number | '') => { const q = { ...(atual().q || {}) }; if (v === '') delete q[id]; else q[id] = v; gravar('q', Object.keys(q).length ? q : undefined); };
  const gravarEsc = (id: string, v: string) => gravar('escolha', { ...(atual().escolha || {}), [id]: v });
  const valorMonetario = (e: EntradaD2) => /valor|custo|licen|contrato|equipamento/i.test(e.id) || /(Ano|Atual)$/.test(e.id);
  const numeros = entradas.filter(e => e.tipo === 'numero');
  return <>{entradas.filter(e => e.tipo === 'escolha').map(e => <div key={e.id} className="pv-d2-escolha"><p className="pv-campo-titulo" aria-hidden="true">{e.rotulo}</p>
      <OptionCardGroup className="pc-lit-opcoes pv-opcoes-linha" label={e.rotulo} type="radio">
        {(e.opcoes || []).map(([id, txt]) => <OptionCard key={id} name={'d2-' + e.id} value={id} type="radio" label={txt} checked={e.valor === id} onChange={() => gravarEsc(e.id, id)} />)}
      </OptionCardGroup></div>)}
    {numeros.length ? <div className="pv-v17-campos">{numeros.map(e => <CampoNumero key={e.id} label={e.rotulo + (valorMonetario(e) ? ' (' + moeda + ')' : '')} value={e.valor === '' ? '' : Number(e.valor)}
      placeholder={e.sugestao} decimais={e.decimais} hint={e.dica} onChange={v => gravarQ(e.id, v as number | '')} />)}</div> : null}</>;
}

/** v018 (governança): viagens, overhead e taxa administrativa — um percentual editável cada, com o padrão de fonte
 *  pública e "Como foi calculado". */
function AdicionaisV18({ s, frente = 'governanca', linhas, moeda }: { s: CasoStore; frente?: FrenteEstimativa; linhas: LinhaOpcao[]; moeda: string }) {
  const fmt = (v: number) => formatarMoedaEst(v, moeda), n = (v: number) => new Intl.NumberFormat(String(LOC()), { maximumFractionDigits: 2 }).format(v);
  const salvo = (raizOrcamento(s, frente).adicionais || {}) as SalvoAdicionais;
  const gravar = (k: string, v: unknown) => gravarOrc(frente, 'adicionais', { ...(raizOrcamento(useCaso.getState(), frente).adicionais || {}), [k]: v });
  return <>{linhas.map(l => { if (l.chave === FORMACAO_AD.chave) return <FormacaoAd key={l.chave} l={l} salvo={salvo} gravar={gravar} moeda={moeda} />;
    const a = ADICIONAIS.find(x => x.chave === l.chave)!, nome = t(l.rotulo), q = PERGUNTAS_ADICIONAIS[a.chave];
    const fundacao = a.chave === 'taxa' && salvo.executor === 'fundacao';
    return <div key={l.chave} className={'pv-v17-linha pv-v17-linha--' + l.status} role="group" aria-label={nome}>
      <div className="pv-v17-linha-cab">
        <h4 className="pv-v17-op">{nome}<DicaGov chave={a.rotulo} nome={nome} inicio /></h4>
        <p className={'pv-v17-total' + (l.status === 'referencia' ? ' pc-rec-valor--est' : '')}>{l.total === null ? '—' : fmt(l.total)}</p>
      </div>
      <p className="pv-campo-titulo" aria-hidden="true">{t(q.pergunta)}</p>
      <OptionCardGroup className={'pc-lit-opcoes ' + (q.opcoes.length > 2 ? 'pv-opcoes-coluna' : 'pv-opcoes-linha')} label={t(q.pergunta)} type="radio">
        {q.opcoes.map(([id, txt]) => <OptionCard key={id} name={'adic-' + frente + '-' + a.chave} value={id} type="radio" label={t(txt)} checked={(salvo[q.campo] ?? q.padrao) === id}
          onChange={() => gravar(q.campo, id)} />)}
      </OptionCardGroup>
      {l.naoAplica ? <p className="pc-nota">{l.memoria}</p> : <>
        <div className="pv-v17-campos">
          <CampoNumero label={t(a.base === 'pessoas' ? 'Percentual sobre o trabalho de pessoas (%)' : a.base === 'pessoasViagens' ? 'Percentual sobre o trabalho de pessoas e as viagens (%)' : 'Percentual sobre os custos diretos (%)')} value={typeof salvo[a.chave] === 'number' ? salvo[a.chave] as number : ''}
            placeholder={n(a.padrao)} decimais hint={(fundacao ? t('Informe a taxa do contrato; no Brasil, fundações de apoio podem cobrar até 15%.') + ' ' : '') + t('Vazio = {p}% (referência com fonte).', { p: n(a.padrao) })}
            onChange={v => gravar(a.chave, v === '' ? undefined : v)} />
        </div>
        {l.conta && l.status !== 'falta' ? <ComoCalculado l={l} /> : null}
        {l.status === 'falta' ? <p className="pv-v17-falta">{t('Falta')}: {l.falta.join(', ')}</p> : null}
      </>}
    </div>; })}</>;
}

/** v018.1: formação de pessoas nos custos adicionais — a pergunta, as pessoas (definidas por quem faz o plano), as horas e
 *  o custo da hora, com a estimativa e "Como foi calculado". */
function FormacaoAd({ l, salvo, gravar, moeda }: { l: LinhaOpcao; salvo: SalvoAdicionais; gravar: (k: string, v: unknown) => void; moeda: string }) {
  const fmt = (v: number) => formatarMoedaEst(v, moeda), nome = t(l.rotulo), n2 = (v: number) => new Intl.NumberFormat(String(LOC()), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  return <div className={'pv-v17-linha pv-v17-linha--' + l.status} role="group" aria-label={nome}>
    <div className="pv-v17-linha-cab">
      <h4 className="pv-v17-op">{nome}<DicaGov chave={FORMACAO_AD.rotulo} nome={nome} inicio /></h4>
      <p className={'pv-v17-total' + (l.status === 'referencia' ? ' pc-rec-valor--est' : '')}>{l.total === null ? '—' : fmt(l.total)}</p>
    </div>
    <p className="pv-campo-titulo" aria-hidden="true">{t(FORMACAO_AD.pergunta)}</p>
    <OptionCardGroup className="pc-lit-opcoes pv-opcoes-linha" label={t(FORMACAO_AD.pergunta)} type="radio">
      {FORMACAO_AD.opcoes.map(([id, txt]) => <OptionCard key={id} name="adic-formacao" value={id} type="radio" label={t(txt)} checked={(salvo.temFormacao ?? 'nao') === id} onChange={() => gravar('temFormacao', id)} />)}
    </OptionCardGroup>
    {l.naoAplica ? <p className="pc-nota">{l.memoria}</p> : <>
      <div className="pv-v17-campos">
        <CampoNumero label={t('Pessoas a formar')} value={typeof salvo.formPessoas === 'number' ? salvo.formPessoas : ''} decimais
          hint={t('Servidores, gestores ou equipes técnicas. Se marcou a categoria 3.2, conte aqui só quem não está nela.')} onChange={v => gravar('formPessoas', v === '' ? undefined : v)} />
        <CampoNumero label={t('Horas por pessoa')} value={typeof salvo.formHoras === 'number' ? salvo.formHoras : ''} placeholder={String(FORMACAO_AD.horas)} decimais
          hint={t('Vazio = {n} horas (estimativa de referência, grau C).', { n: FORMACAO_AD.horas })} onChange={v => gravar('formHoras', v === '' ? undefined : v)} />
        <CampoNumero label={t('Parte presencial (%)')} value={typeof salvo.formPresencial === 'number' ? salvo.formPresencial : ''} placeholder={String(FORMACAO_GOV.presencialPadrao)} decimais
          hint={t('Vazio = {p}%. As aulas presenciais acontecem na região dos participantes; o restante é online ao vivo.', { p: FORMACAO_GOV.presencialPadrao })} onChange={v => gravar('formPresencial', v === '' ? undefined : Math.min(100, Math.max(0, v as number)))} />
      </div>
      {l.conta && l.status !== 'falta' ? <ComoCalculado l={l} /> : null}
      {l.nota && l.status !== 'falta' ? <p className="pc-nota">{l.nota}</p> : null}
      {l.status === 'falta' ? <p className="pv-v17-falta">{t('Falta')}: {l.falta.join(', ')}</p> : null}
    </>}
  </div>;
}

const valorLit = (v: any) => { const x = v && typeof v === 'object' ? v.valor : v; return typeof x === 'number' ? x : ''; };
const gravarLit = (caminho: string, valor: any) => { const st = useCaso.getState(); st.responder('letramento', alterarLit(st.ctx.letramento, caminho, valor)); };
const numeroLit = (v: number | '') => ({ valor: v, situacao: 'informado', origem: 'informado' });
/** Item da 1.1 marcado: o campo do parâmetro (no número de professores, também se inclui diretores e coordenadores). */
function CampoParametro({ s, rotulo, titulo }: { s: CasoStore; rotulo: string; titulo?: boolean }) {
  // v022.1 (letramento, etapa 4): as opções da 1.1 abrem os números da escala; vazios, valem as sugestões
  const escala = OPCOES_ESCALA_LIT[rotulo];
  if (escala) return <div className="pv-v17-linha" role="group" aria-label={t(rotulo)}>
    {titulo ? <div className="pv-v17-linha-cab"><h4 className="pv-v17-op">{t(rotulo)}</h4></div> : null}
    <div className="pv-v17-campos">{escala.map(p => { const sug = p.sug(s), salvo = valorLit(lerLit(s, p.campo)), marcado = ehSugerido(s, 'letramento', p.campo);
      return <CampoNumero key={p.campo} label={t(p.rotulo)} value={marcado ? '' : salvo} decimais={p.decimais} placeholder={sug === null ? undefined : new Intl.NumberFormat(String(LOC()), { maximumFractionDigits: 2 }).format(sug)}
        hint={t(p.dica)} onChange={v => gravarLit(p.campo, v === '' ? undefined : numeroLit(v))} />; })}</div>
    <p className="pc-nota">{t('Sem custo próprio: estes números definem a escala das demais categorias de professores.')}</p>
  </div>;
  const p = PARAMETROS[rotulo];
  if (!p) return null;
  const lider = selecoesLit(s, 'publicos.A11.incluiLiderancas');
  return <div className="pv-v17-linha" role="group" aria-label={t(rotulo)}>
    {titulo ? <div className="pv-v17-linha-cab"><h4 className="pv-v17-op">{t(rotulo)}</h4></div> : null}
    <div className="pv-v17-campos">
      <CampoNumero label={t(p.rotulo)} value={valorLit(lerLit(s, p.campo))} decimais={p.decimais} suggested={ehSugerido(s, 'letramento', p.campo)} onChange={v => gravarLit(p.campo, numeroLit(v))} />
    </div>
    {p.liderancas ? <><h3 className="pv-campo-titulo" aria-hidden="true">{t('Inclui diretores e coordenadores?')}</h3>
      <OptionCardGroup className="pc-lit-opcoes pv-opcoes-linha" label={t('Inclui diretores e coordenadores?')} type="radio">
        {[['sim', 'Sim'], ['nao', 'Não']].map(([id, txt]) => <OptionCard key={id} name={'lider-' + rotulo} value={id} type="radio" label={t(txt)} checked={lider.includes(id)}
          onChange={() => gravarLit('publicos.A11.incluiLiderancas', { escolhas: [id], origem: 'informado' })} />)}
      </OptionCardGroup>
      {lider.includes('sim') ? <div className="pv-v17-campos"><CampoNumero label={t('Número de diretores e coordenadores')} value={valorLit(lerLit(s, 'publicos.A11.liderancas'))} onChange={v => gravarLit('publicos.A11.liderancas', numeroLit(v))} /></div> : null}
    </> : null}
  </div>;
}

/** Passo 3: valores de cada opção marcada, por fase. */
export function ValoresV17({ s, frente }: { s: CasoStore; frente: FrenteEstimativa }) {
  const o = orcamentoV16(s, frente), fmt = (v: number) => formatarMoedaEst(v, o.moeda);
  if (!o.itens.length) return <p className="pc-nota">{t('Volte e escolha pelo menos uma categoria de custo.')}</p>;
  return <div className="pv-v17" id="valores" tabIndex={-1}>
    {semFases(frente) ? <div className="pv-v17-campos"><CampoNumero label={t('Duração do plano (meses)')} value={raizOrcamento(s, frente).duracao ?? DURACAO_GOV_PADRAO} suggested={raizOrcamento(s, frente).duracao == null} onChange={v => gravarOrc(frente, 'duracao', v === '' ? undefined : v)} /></div>
      : <p className="pv-v17-fases-resumo">{resumoFases(s, frente)} · {o.moeda} · <a href={hrefFases(s, frente)}>{t('Alterar fases')}</a></p>}
    {porGrupo(o.itens).map(([grupo, itens]) => <section key={grupo} className="pv-v17-grupo">
      {grupo ? <h2 className="pv-v17-desafio">{grupo}</h2> : null}
      {itens.map(i => <div key={i.id} className="pv-v17-cat">
        <div className="pv-v17-cat-cab"><h3 className="pv-v17-cat-nome">{nomeCat(i)}</h3><span className="pv-v17-cat-total">{i.valor === null ? '—' : fmt(i.valor)}</span></div>
        {i.marcadas.length ? [...i.parametros.map(r => <CampoParametro key={r} s={s} rotulo={r} />), ...i.linhas.map(l => <LinhaValor key={l.chave} s={s} frente={frente} cat={i.id} l={l} moeda={o.moeda} />)]
          : <p className="pv-v17-falta">{t('Nenhuma opção escolhida.')} <a href={href.pergunta(3, frente === 'governanca' ? 'gov-opcoes' : frente === 'letramento' ? 'lit-opcoes' : 'ed-opcoes')}>{t('Escolher opções')}</a></p>}
      </div>)}
    </section>)}
    {!semFases(frente) && o.fases.length ? <div className="pv-por-fase" aria-label={t('Custo por fase')}>
      <h3 className="pv-rec-grupo">{t('Custo por fase')}</h3>
      {o.fases.map(f => <div key={f.id} className="pv-por-fase-linha"><span>{f.nome} · {t('{n} meses', { n: f.meses })}</span>
        <span className="pv-por-fase-num">{f.informado + f.estimado ? fmt(f.informado + f.estimado) : '—'}</span></div>)}
    </div> : null}
  </div>;
}

/** v018: "Como foi calculado" — a conta da opção e de onde vem cada número, com o link das fontes públicas. */
function ComoCalculado({ l }: { l: LinhaOpcao }) {
  const c = l.conta!;
  const fechar = <button type="button" className="pc-est-fechar" onClick={() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))}>{t('Fechar')}</button>;
  return <p className="pc-est-acoes pv-v17-conta"><Popover className="pc-est-popover" label={t('Como foi calculado')} title={t('Como foi calculado')} actions={fechar}>
    {c.formula ? <span className="pv-conta-formula">{c.formula}</span> : null}
    <span className="pv-conta-partes">{c.partes.map((p, i) => <span key={i} className="pv-conta-parte">
      <b>{p.rotulo}: {p.valor}</b> <span>{p.texto}</span>
      {p.fontes.map(f => <span key={f.titulo} className="pv-conta-fonte">{t('Fonte')}: {f.url ? <a href={f.url} target="_blank" rel="noopener noreferrer">{t(f.titulo)}</a> : t(f.titulo)}</span>)}
      {p.pagina ? <span className="pv-conta-fonte"><a href={p.pagina}>{p.pagina.startsWith('#/esforcos') ? t('Ver as equipes de referência') : t('Ver salários e encargos por país')}</a></span> : null}
    </span>)}</span>
    <span className="pv-conta-grau">{t('Graus de confiança: A = estatística oficial; B = estudo ou caso real com fonte; C = estimativa da ferramenta, que pode variar conforme o contexto.')}</span>
    <span className="pv-conta-fonte"><a href={href.metodologia()}>{t('Como o custo é calculado')}</a></span>
  </Popover></p>;
}
