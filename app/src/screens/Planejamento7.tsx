// v022.1 · Modelo 7: etapas de preenchimento do relatório de governança (FL-01 a FL-08). As etapas 1 a 3 e os
// percentuais dos custos adicionais continuam nas telas da ferramenta; aqui ficam os campos complementares
// (entregas, dimensionamento, execução, recursos, revisão e pedido de decisão), salvos em caso.rel7.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useCaso, TELA_ADICIONAIS_GOV } from '../store';
import { gravarOrc } from './OrcamentoV16';
import { CATEGORIAS, DESAFIOS_GOV_V016 } from '../domain/catalogo_v016.js';
import { chaveOpcao } from '../percurso/custosV017';
import { ADICIONAIS, PERGUNTAS_ADICIONAIS, type ChaveAdicional } from '../percurso/adicionaisGov';
import { EQUIPES_GOV } from '../percurso/equipesGov';
import { t } from '../percurso/textos';
import { href } from '../percurso/rota';
import { planInputDe, lerRel7, assinatura, type Rel7, type OpcaoSalva, type EntregaSalva, type CompraSalva } from '../percurso/m7/deEstado';
import { calcular } from '../percurso/m7/motor';
import { ROTULO_SITUACAO, NIVEIS, EXECUCAO } from '../percurso/m7/modelo';
import { cadastroDe } from '../percurso/m7/catalogo';
import { fmtM7, SalvoV } from './Relatorio7';
import type { PlanInput, Deliverable, OptionPlan } from '../percurso/m7/tipos';
import './relatorio.css';
import './relatorio7.css';
import './planejamento7.css';

export type Etapa7 = 'contexto' | 'desafios' | 'opcoes' | 'entregas' | 'execucao' | 'recursos' | 'revisao' | 'relatorio';
export const ETAPAS7: Etapa7[] = ['contexto', 'desafios', 'opcoes', 'entregas', 'execucao', 'recursos', 'revisao', 'relatorio'];
const NOMES = (): Record<Etapa7, string> => ({ contexto: t('Contexto e escopo'), desafios: t('Prioridade e desafios'), opcoes: t('Categorias e opções'), entregas: t('Entregas e dimensionamento'),
  execucao: t('Execução e acompanhamento'), recursos: t('Custos adicionais e recursos'), revisao: t('Revisão das premissas'), relatorio: t('Relatório em camadas') });
const ETAPA_DO_CODIGO: Record<string, Etapa7> = { 'EXE-02': 'execucao', 'FL-01': 'contexto', 'TXT-05': 'contexto', 'TXT-08': 'entregas', 'EXE-01': 'execucao', 'VAL-05': 'execucao', 'OPT-03': 'execucao', 'REV-02': 'revisao', 'REV-03': 'recursos', 'FL-12': 'revisao', 'CAL-11': 'entregas', 'VAL-11': 'entregas' };

const limpo = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '-');
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x ?? null));
const numOuNull = (v: string): number | null => { if (v.trim() === '') return null; const n = Number(v.replace(',', '.')); return Number.isFinite(n) ? n : NaN as any; };

function useRel7(): [Rel7, (f: (r: Rel7) => void) => void] {
  const s = useCaso();
  const rel = lerRel7(s as any);
  const set = (f: (r: Rel7) => void) => { const r = clone(lerRel7(useCaso.getState() as any)); f(r); r.congelado = null; useCaso.getState().preencher([{ campo: 'rel7', valor: r }]); };
  return [rel, set];
}
const opSalva = (r: Rel7, id: string): OpcaoSalva => { r.opcoes = r.opcoes || {}; return (r.opcoes[id] = r.opcoes[id] || {}); };

// ---------------------------------------------------------------- campos com rótulo, unidade e erro junto (UX-03)
function Campo({ id: id0, rotulo, children, erro, dica }: { id: string; rotulo: string; children: ReactNode; erro?: string; dica?: string }) {
  const id = limpo(id0);
  return <div className={'m7f-campo' + (erro ? ' erro' : '')}><label htmlFor={id}>{rotulo}</label>{children}{dica ? <small id={id + '-d'}>{dica}</small> : null}{erro ? <small className="m7f-erro" id={id + '-e'} role="alert">{erro}</small> : null}</div>;
}
function Texto({ id: id0, rotulo, valor, onChange, area, dica, ph }: { id: string; rotulo: string; valor: string; onChange: (v: string) => void; area?: boolean; dica?: string; ph?: string }) {
  const id = limpo(id0);
  const [v, setV] = useState(valor); useEffect(() => setV(valor), [valor]);
  const props = { id, value: v, placeholder: ph, 'aria-describedby': dica ? id + '-d' : undefined, onChange: (e: any) => setV(e.target.value), onBlur: () => { if (v !== valor) onChange(v.replace(/\s+/g, ' ').trim()); } };
  return <Campo id={id} rotulo={rotulo} dica={dica}>{area ? <textarea rows={2} {...props} /> : <input type="text" {...props} />}</Campo>;
}
function Numero({ id: id0, rotulo, valor, onChange, unidade, min, max, inteiro, dica }: { id: string; rotulo: string; valor: number | null | undefined; onChange: (v: number | null) => void; unidade?: string; min?: number; max?: number; inteiro?: boolean; dica?: string }) {
  const id = limpo(id0);
  const [v, setV] = useState(valor == null ? '' : String(valor)); useEffect(() => setV(valor == null ? '' : String(valor)), [valor]);
  const n = numOuNull(v);
  const erro = n === null ? '' : Number.isNaN(n) ? t('Use apenas números.') : (min !== undefined && n < min) || (max !== undefined && n > max) ? t('Use um valor entre {a} e {b}.', { a: min ?? '—', b: max ?? '—' }) : inteiro && !Number.isInteger(n) ? t('Use um número inteiro.') : '';
  return <Campo id={id} rotulo={rotulo + (unidade ? ' (' + unidade + ')' : '')} erro={erro} dica={dica}>
    <input id={id} type="text" inputMode="decimal" value={v} aria-invalid={!!erro} aria-describedby={erro ? id + '-e' : dica ? id + '-d' : undefined}
      onChange={e => setV(e.target.value)} onBlur={() => { const x = numOuNull(v); if (erro) return; /* AJ-15: valor inválido não entra no cálculo */ if (x !== (valor ?? null)) onChange(x); }} /></Campo>;
}
function Escolha<T extends string>({ id: id0, rotulo, valor, opcoes, onChange }: { id: string; rotulo: string; valor: T; opcoes: [T, string][]; onChange: (v: T) => void }) {
  const id = limpo(id0);
  return <Campo id={id} rotulo={rotulo}><select id={id} value={valor} onChange={e => onChange(e.target.value as T)}>{opcoes.map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select></Campo>;
}
function Estado({ conf, onConf, retirar }: { conf: boolean; onConf: (c: boolean) => void; retirar?: () => void }) {
  return <span className="m7f-estado"><span className={'m7-chip ' + (conf ? 'ok' : 'pend')}>{conf ? t('confirmada') : t('proposta')}</span>
    <button type="button" className="m7-link" onClick={() => onConf(!conf)}>{conf ? t('Voltar a proposta') : t('Confirmar')}</button>
    {retirar ? <button type="button" className="m7-link" onClick={retirar}>{t('Retirar')}</button> : null}</span>;
}

// ---------------------------------------------------------------- gravação no orçamento da ferramenta (a mesma fonte do plano principal: AJ-01)
const govOrc = (): any => (useCaso.getState().ctx as any).govOrcamento || {};
const custosDe = (cat: string, chave: string): any => govOrc().itens?.[cat]?.custos?.[chave] || {};
const gravarCusto = (cat: string, chave: string, campo: string, valor: any) => gravarOrc('governanca', 'itens.' + cat + '.custos.' + chave + '.' + campo, valor);
function gravarPapel(cat: string, chave: string, papel: string, campo: string, valor: any) {
  const ps = clone(custosDe(cat, chave).papeis || {});
  ps[papel] = { ...(ps[papel] || {}), [campo]: valor === null ? undefined : valor };
  // AJ-04: uma só informação de cobertura; a caixa "servidor que já existe" acompanha 0% ou 100%
  if (campo === 'coberto') ps[papel].existente = valor === 100 ? true : undefined;
  gravarCusto(cat, chave, 'papeis', ps);
}

// ---------------------------------------------------------------- etapas
function EtapaContexto({ inp }: { inp: PlanInput }) {
  const [rel, set] = useRel7(), c = rel.contexto || {};
  const gravar = (k: keyof NonNullable<Rel7['contexto']>, v: any) => set(r => { r.contexto = { ...(r.contexto || {}), [k]: v }; });
  const dur = govOrc().duracao;
  return <>
    <p>{t('Rede e país vêm do contexto da ferramenta:')} <b>{inp.context.rede || t('a definir')}</b> · <b>{inp.context.paisNome || t('a definir')}</b>. <a href="#/capitulo/1/local">{t('Alterar rede e país')}</a></p>
    <div className="m7f-grade">
      <Texto id="c-nome" rotulo={t('Nome do plano')} valor={c.nome || ''} onChange={v => gravar('nome', v)} dica={inp.context.nomeProvisorio ? t('Sem nome, o relatório usa um título provisório.') : undefined} />
      <Escolha id="c-nivel" rotulo={t('Nível administrativo')} valor={(c.nivel || '') as any} opcoes={[['', t('a definir')], ...Object.entries(NIVEIS).map(([k, v]) => [k, t(v)] as [any, string])]} onChange={v => gravar('nivel', v)} />
      <Texto id="c-abr" area rotulo={t('Abrangência: órgãos, unidades e públicos que entram no plano')} valor={c.abrangencia || ''} onChange={v => gravar('abrangencia', v)} />
      <Texto id="c-area" rotulo={t('Área atendida (descrição geográfica)')} valor={c.area || ''} onChange={v => gravar('area', v)} />
      <Texto id="c-resp" rotulo={t('Responsável pelo plano (área ou função)')} valor={c.responsavel || ''} onChange={v => gravar('responsavel', v)} dica={t('Nome pessoal é opcional; prefira a área ou a função.')} />
      <Campo id="c-ini" rotulo={t('Início do plano (mês e ano, opcional)')} dica={t('Sem início, o relatório usa meses relativos e não inventa ano civil.')}><input id="c-ini" type="month" value={c.inicio || ''} onChange={e => gravar('inicio', e.target.value)} /></Campo>
      <Numero id="c-dur" rotulo={t('Horizonte do plano')} unidade={t('meses')} inteiro min={1} max={120} valor={typeof dur === 'number' ? dur : inp.context.horizonMonths as number} onChange={v => gravarOrc('governanca', 'duracao', v ?? undefined)} />
    </div>
    {inp.context.quantidades.length ? <><h3>{t('Referências de população')}</h3><div className="m7-tabela-caixa"><table className="m7-tabela"><thead><tr><th scope="col">{t('Referência')}</th><th scope="col">{t('Quantidade')}</th><th scope="col">{t('Origem')}</th></tr></thead>
      <tbody>{inp.context.quantidades.map(q => <tr key={q.rotulo}><th scope="row">{q.rotulo}</th><td>{q.valor ?? '—'}</td><td>{q.origem}{q.nacional ? ' · ' + t('referência nacional, não representa automaticamente a rede') : ''}</td></tr>)}</tbody></table></div>
      <p className="m7-nota">{t('A população total da rede, o público alcançado pela opção e os participantes de uma atividade são números diferentes. As opções de governança deste caso não dependem dessas quantidades.')}</p></> : null}
  </>;
}

/** AJ-06: etapa 2, a prioridade e os desafios, selecionáveis aqui. */
function EtapaDesafios() {
  const s = useCaso(), prios: string[] = (s.ctx as any).prioridades || [], probs: string[] = (s.ctx as any).problemas || [];
  const gov = prios.includes('governar');
  const alternar = (id: string, on: boolean) => s.responder('problemas', on ? [...probs.filter(x => x !== id), id] : probs.filter(x => x !== id));
  return <>
    <fieldset className="m7f-sel"><legend>{t('Prioridade')}</legend>
      <label className="m7f-check"><input type="checkbox" checked={gov} onChange={e => s.responder('prioridades', e.target.checked ? [...prios.filter(x => x !== 'governar'), 'governar'] : prios.filter(x => x !== 'governar'))} /> {t('Governando a IA na educação')}</label>
      <p className="m7-nota">{t('Este relatório trata da governança. Desmarcar a prioridade tira todas as opções dela do relatório e dos totais; as respostas ficam guardadas.')}</p></fieldset>
    {gov ? <fieldset className="m7f-sel"><legend>{t('Desafios')}</legend>
      {(DESAFIOS_GOV_V016 as any[]).map(d => <label key={d.id} className="m7f-check"><input type="checkbox" checked={probs.includes(d.id)} onChange={e => alternar(d.id, e.target.checked)} /> <span><b>{t(d.t)}</b><br /><small className="m7-nota">{t(d.desc)}</small></span></label>)}
    </fieldset> : null}
  </>;
}

/** AJ-06: etapa 3, categorias e opções dos desafios marcados, selecionáveis aqui, com o que cada opção cobre. */
function EtapaOpcoes() {
  const s = useCaso(), probs: string[] = (s.ctx as any).problemas || [], g = govOrc();
  const cats = ((CATEGORIAS as any).governanca as any[]).filter(c => probs.includes(c.desafio));
  const marcadas: string[] = Array.isArray(g.categorias) ? g.categorias : [];
  const opcoesDe = (c: any): string[] => Array.isArray(g.itens?.[c.id]?.opcoes) ? g.itens[c.id].opcoes : [];
  const alternarOpcao = (c: any, o: string, on: boolean) => {
    const atual = opcoesDe(c), nova = on ? [...atual.filter(x => x !== o), o] : atual.filter(x => x !== o);
    gravarOrc('governanca', 'itens.' + c.id + '.opcoes', nova);
    if (on && !marcadas.includes(c.id)) gravarOrc('governanca', 'categorias', [...marcadas, c.id]);
  };
  if (!probs.some(p => /^G2/.test(p))) return <p className="m7-aviso pend">{t('Marque ao menos um desafio na etapa 2.')}</p>;
  return <>{cats.map(c => <fieldset key={c.id} className="m7f-sel"><legend>{c.n} {t(c.nome)}</legend>
    <label className="m7f-check"><input type="checkbox" checked={marcadas.includes(c.id)} onChange={e => gravarOrc('governanca', 'categorias', e.target.checked ? [...marcadas.filter(x => x !== c.id), c.id] : marcadas.filter(x => x !== c.id))} /> <b>{t('Incluir a categoria')}</b></label>
    {marcadas.includes(c.id) ? (c.opcoes as string[]).map(o => <label key={o} className="m7f-check m7f-opcao"><input type="checkbox" checked={opcoesDe(c).includes(o)} onChange={e => alternarOpcao(c, o, e.target.checked)} />
      <span><b>{t(o)}</b>{EQUIPES_GOV[o]?.porque ? <><br /><small className="m7-nota">{t(EQUIPES_GOV[o].porque)}</small></> : null}</span></label>) : null}
  </fieldset>)}<p className="m7-nota">{t('Desmarcar uma opção ou categoria a retira do relatório e dos totais; as respostas dela ficam guardadas para quando voltar a ser marcada.')}</p></>;
}

function EtapaEntregas({ inp, foco }: { inp: PlanInput; foco?: string }) {
  const [rel, set] = useRel7();
  const sel = inp.selections.filter(x => x.optionId !== '__comum' && (!foco || foco === '_' || x.optionId === foco));
  const listaDe = (r: Rel7, op: OptionPlan): EntregaSalva[] => { const o = opSalva(r, op.optionId); if (!o.entregas) o.entregas = op.deliverables.map(d => ({ id: d.id, origem: d.origem })); return o.entregas; };
  const F = fmtM7(inp.currency.code), res = useMemo(() => calcular(inp), [inp]);
  if (!sel.length) return <p className="m7-aviso pend">{t('Nenhuma opção ativa: o plano é um rascunho.')} <a href="#/m7/opcoes">{t('Escolher as opções (etapa 3)')}</a></p>;
  return <>{sel.map(x => { const op = inp.optionPlans[x.optionId]; if (!op) return null; const cat = cadastroDe(x.optionPt || x.option);
    const roles = inp.roles.filter(r => r.optionId === x.optionId), chave = chaveOpcao(x.optionPt || x.option);
    const compras: CompraSalva[] = custosDe(x.categoryId, chave).compras || [];
    const upd = (id: string, f: (e: EntregaSalva) => void) => set(r => { const l = listaDe(r, op); const e = l.find(z => z.id === id); if (e) f(e); });
    void rel;
    return <section key={x.optionId} className="m7f-op" id={'m7f-' + x.optionId}><h3>{x.option}</h3><p className="m7-nota">{x.categoryN} {x.category} · {op.finalidade}</p>
      <h4>{t('Entregas')}</h4>
      {cat.especifico ? <p className="m7-nota">{t('Entregas sugeridas para validação, não necessidades já diagnosticadas. Mantenha, adapte ou retire cada uma. Funções que podem estar envolvidas: {f}.', { f: t(cat.funcoesSugeridas) })}</p> : <p className="m7-aviso pend">{t('Esta opção ainda não tem entregas sugeridas no cadastro: inclua as entregas do plano ou deixe "Entregas a definir".')}</p>}
      {op.deliverables.map(d => <div key={d.id} className={'m7f-entrega' + (d.retirada ? ' retirada' : '')}>
        <div className="m7f-entrega-cab"><b>{d.id}</b> <Estado conf={d.confirmationStatus === 'confirmed'} onConf={c => upd(d.id, e => { e.status = c ? 'confirmed' : 'pending'; })} retirar={d.retirada ? undefined : () => upd(d.id, e => { e.retirada = true; })} />
          {d.retirada ? <button type="button" className="m7-link" onClick={() => upd(d.id, e => { e.retirada = false; })}>{t('Recuperar')}</button> : null}</div>
        {d.retirada ? <p className="m7-nota">{t('Retirada: não aparece no relatório.')} {d.title}</p> : <div className="m7f-grade">
          <Texto id={'e-t-' + d.id} rotulo={t('Título')} valor={d.title} onChange={v => upd(d.id, e => { e.titulo = v; })} />
          <Texto id={'e-d-' + d.id} area rotulo={t('Descrição')} valor={d.description} onChange={v => upd(d.id, e => { e.descricao = v; })} />
        </div>}
      </div>)}
      <button type="button" className="m7f-mais" onClick={() => set(r => { const l = listaDe(r, op); l.push({ id: 'U' + (l.filter(z => z.id.startsWith('U')).length + 1), origem: 'usuario', titulo: t('Nova entrega'), status: 'pending' }); })}>+ {t('Acrescentar entrega')}</button>

      <h4>{t('Equipe e esforço')}</h4>
      <p className="m7-nota">{t('A equipe se edita aqui, com todos os parâmetros: pessoas, dedicação, mês de início, meses e custo mensal. Vazio = referência da ferramenta. A composição é uma referência de dimensionamento, não um quadro obrigatório.')}</p>
      {roles.length ? <div className="m7-tabela-caixa" role="region" aria-label={t('Equipe e esforço')} tabIndex={0}><table className="m7-tabela m7f-tab"><thead><tr><th scope="col">{t('Papel')}</th><th scope="col">{t('Pessoas')}</th><th scope="col">{t('Dedicação (%)')}</th><th scope="col">{t('Mês de início')}</th><th scope="col">{t('Meses')}</th><th scope="col">{t('Custo mensal por pessoa')} ({inp.currency.code})</th><th scope="col" className="r">{t('Subtotal')}</th><th scope="col">{t('Origem')}</th></tr></thead>
        <tbody>{roles.map(r => { const papel = r.roleId, gp = (k: string, v: number | null) => gravarPapel(x.categoryId, chave, papel, k, v), sv = custosDe(x.categoryId, chave).papeis?.[papel] || {};
          const linha = res.linhas.find(l => l.id === r.id), fixo = r.durationRule === 'plan';
          return <tr key={r.id}><th scope="row" title={r.faz || undefined}>{r.rotulo}</th>
            <td><Numero id={'q-' + r.id} rotulo={t('Pessoas')} inteiro min={0} max={500} valor={typeof sv.qtd === 'number' ? sv.qtd : null} dica={t('ref.: {v}', { v: String(r.quantity) })} onChange={v => gp('qtd', v)} /></td>
            <td><Numero id={'d-' + r.id} rotulo={t('Dedicação')} min={0} max={100} valor={typeof sv.ded === 'number' ? sv.ded : null} dica={t('ref.: {v}%', { v: String((r.dedicationBp as number) / 100) })} onChange={v => gp('ded', v)} /></td>
            <td><Numero id={'i-' + r.id} rotulo={t('Início')} inteiro min={1} max={inp.context.horizonMonths as number} valor={typeof sv.inicio === 'number' ? sv.inicio : null} dica={t('ref.: {v}', { v: '1' })} onChange={v => gp('inicio', v)} /></td>
            <td>{fixo ? <span>{String(r.durationMonths ?? '—')} <small className="m7-nota">({t('todo o plano')})</small></span> : <Numero id={'m-' + r.id} rotulo={t('Meses')} inteiro min={1} max={120} valor={typeof sv.meses === 'number' ? sv.meses : null} dica={t('ref.: {v}', { v: String(r.durationMonths ?? '—') })} onChange={v => gp('meses', v)} />}</td>
            <td><Numero id={'u-' + r.id} rotulo={t('Custo mensal')} min={0} valor={typeof sv.unit === 'number' ? sv.unit : null} dica={typeof r.salaryParameters?.baseMinor === 'number' && r.originType !== 'user' ? t('ref.: {v}', { v: F.m(r.monthlyMinor as number) }) : undefined} onChange={v => gp('unit', v)} /></td>
            <td className="r">{linha && linha.completeness === 'complete' ? F.m(linha.amountMinor) : t('pendente')}{linha && linha.outsideMinor > 0 ? <small className="m7f-erro"><br />{t('fora do horizonte: {v}', { v: F.m(linha.outsideMinor) })}</small> : null}</td>
            <td><small>{r.originType === 'user' ? t('informado pelo usuário') : r.originType === 'official_statistic' ? t('estimativa composta a partir de estatística oficial') : t('estimativa com valor de reserva')}</small></td></tr>; })}</tbody></table></div>
        : <p className="m7-nota">{t('Esta opção é calculada pela ferramenta sem equipe por papel.')}</p>}

      <h4>{t('Compras e serviços')}</h4>
      {compras.length ? compras.map(c => <Compra key={c.id} c={c} moeda={inp.currency.code} cat={x.categoryId} chave={chave} />) : <p className="m7-nota">{t('Nenhum item além da equipe.')}</p>}
      <button type="button" className="m7f-mais" onClick={() => gravarCusto(x.categoryId, chave, 'compras', [...compras, { id: String(Date.now()).slice(-6), rotulo: t('Novo item'), moeda: inp.currency.code, periodo: 'once', inicio: 1, qtd: 1, preco: null, classe: 'operation' }])}>+ {t('Acrescentar compra ou serviço')}</button>
    </section>; })}</>;
}

function Compra({ c, moeda, cat, chave }: { c: CompraSalva; moeda: string; cat: string; chave: string }) {
  const g = (f: (z: CompraSalva) => void) => { const l: CompraSalva[] = clone(custosDe(cat, chave).compras || []); const z = l.find(y => y.id === c.id); if (z) f(z); gravarCusto(cat, chave, 'compras', l); };
  const remover = () => gravarCusto(cat, chave, 'compras', (custosDe(cat, chave).compras || []).filter((y: CompraSalva) => y.id !== c.id));
  const id = 'cp-' + c.id;
  return <div className="m7f-entrega"><div className="m7f-entrega-cab"><b>{c.rotulo}</b> <Estado conf={c.status === 'confirmed'} onConf={v => g(z => { z.status = v ? 'confirmed' : 'pending'; })} retirar={remover} /></div>
    <div className="m7f-grade m7f-grade4">
      <Texto id={id + 'r'} rotulo={t('Item')} valor={c.rotulo} onChange={v => g(z => { z.rotulo = v; })} />
      <Numero id={id + 'q'} rotulo={t('Quantidade')} inteiro min={0} valor={c.qtd} onChange={v => g(z => { z.qtd = v; })} />
      <Texto id={id + 'u'} rotulo={t('Unidade')} valor={c.unidade || ''} onChange={v => g(z => { z.unidade = v; })} />
      <Numero id={id + 'p'} rotulo={t('Preço unitário')} unidade={c.moeda || moeda} min={0} valor={c.preco} onChange={v => g(z => { z.preco = v; })} dica={t('Vazio = pendente; zero = sem custo (justifique).')} />
      <Texto id={id + 'm'} rotulo={t('Moeda do preço')} valor={c.moeda || moeda} onChange={v => g(z => { z.moeda = v.toUpperCase().slice(0, 3); })} />
      <Escolha id={id + 'per'} rotulo={t('Periodicidade')} valor={c.periodo || 'once'} opcoes={[['once', t('compra única')], ['month', t('por mês')], ['year', t('por ano')]]} onChange={v => g(z => { z.periodo = v; })} />
      <Numero id={id + 'i'} rotulo={t('Mês de início')} inteiro min={1} valor={c.inicio ?? null} onChange={v => g(z => { z.inicio = v; })} />
      {c.periodo && c.periodo !== 'once' ? <Numero id={id + 'd'} rotulo={t('Meses de uso')} inteiro min={1} valor={c.meses ?? null} onChange={v => g(z => { z.meses = v; })} /> : null}
      <Escolha id={id + 'cl'} rotulo={t('Classe')} valor={c.classe || 'operation'} opcoes={[['investment', t('investimento')], ['operation', t('operação')], ['measured_consumption', t('consumo medido')]]} onChange={v => g(z => { z.classe = v; })} />
      <Numero id={id + 'cb'} rotulo={t('Parcela já coberta')} unidade="%" min={0} max={100} valor={c.coberto ?? null} onChange={v => g(z => { z.coberto = v; })} />
      {c.preco === 0 ? <Texto id={id + 'j'} rotulo={t('Justificativa do preço zero')} valor={c.justificativa || ''} onChange={v => g(z => { z.justificativa = v; })} /> : null}
      {c.periodo && c.periodo !== 'once' ? <Campo id={id + 'ct'} rotulo={t('Continua depois do plano?')}><input id={limpo(id + 'ct')} type="checkbox" checked={!!c.continua} onChange={e => g(z => { z.continua = e.target.checked; })} /></Campo> : null}
    </div></div>;
}

function EtapaExecucao({ inp, foco }: { inp: PlanInput; foco?: string }) {
  const [rel, set] = useRel7();
  const sel = inp.selections.filter(x => x.optionId !== '__comum' && (!foco || foco === '_' || x.optionId === foco));
  const H = inp.context.horizonMonths as number;
  return <>
    <Numero id="rev" rotulo={t('Revisões a cada')} unidade={t('meses')} inteiro min={1} max={24} valor={rel.revisao ?? 6} onChange={v => set(r => { r.revisao = v ?? undefined; })} dica={t('Com {h} meses e revisões a cada {n}, são {k} revisões.', { h: H, n: inp.reviewEveryMonths, k: Math.floor(H / inp.reviewEveryMonths) })} />
    {sel.map(x => { const op = inp.optionPlans[x.optionId]; if (!op) return null;
      const lista = (r: Rel7) => { const o = opSalva(r, op.optionId); if (!o.entregas) o.entregas = op.deliverables.map(d => ({ id: d.id, origem: d.origem })); return o.entregas; };
      const upd = (id: string, f: (e: EntregaSalva) => void) => set(r => { const e = lista(r).find(z => z.id === id); if (e) f(e); });
      const ativos = op.deliverables.filter(d => !d.retirada);
      const gravarDep = (id: string, k: 'situacao' | 'responsavel' | 'quando', v: string) => set(r => { const o = opSalva(r, x.optionId); const atual = o.dependencias?.[id]; const obj = typeof atual === 'string' ? { situacao: atual } : { ...(atual || {}) } as any;
        if (!obj.situacao) obj.situacao = op.dependencies.find(d => d.id === id)?.situacao; obj[k] = v; o.dependencias = { ...(o.dependencias || {}), [id]: obj }; });
      return <section key={x.optionId} className="m7f-op"><h3>{x.option}</h3>
        <Escolha id={'ex-' + x.optionId} rotulo={t('Forma de execução')} valor={op.execucao} opcoes={(Object.keys(EXECUCAO) as OptionPlan['execucao'][]).map(k => [k, t(EXECUCAO[k])])} onChange={v => set(r => { opSalva(r, x.optionId).execucao = v; })} />
        <h4>{t('Entregas: responsáveis, prazos e aceite')}</h4>
        <p className="m7-nota">{t('Para o plano ficar completo para revisão, toda entrega que continuar ativa precisa estar confirmada e preenchida. Retire as que não forem adotadas.')}</p>
        {ativos.map((d: Deliverable) => <div key={d.id} className="m7f-entrega" id={'m7f-ent-' + d.id}><div className="m7f-entrega-cab"><b>{d.id} · {d.title}</b> <Estado conf={d.confirmationStatus === 'confirmed'} onConf={c => upd(d.id, e => { e.status = c ? 'confirmed' : 'pending'; })} /></div>
          <div className="m7f-grade m7f-grade4">
            <Texto id={'x-e-' + d.id} rotulo={t('Área que executa')} valor={d.executor} onChange={v => upd(d.id, e => { e.executor = v; })} ph={t('a definir')} />
            <Texto id={'x-a-' + d.id} rotulo={t('Área que aceita')} valor={d.approver} onChange={v => upd(d.id, e => { e.aceite = v; })} ph={t('a definir')} />
            <Numero id={'x-i-' + d.id} rotulo={t('Mês de início')} inteiro min={1} max={H} valor={d.startMonth as number | null} onChange={v => upd(d.id, e => { e.inicio = v; })} dica={d.sugeridoInicio ? t('sugestão: mês {m}', { m: d.sugeridoInicio }) : undefined} />
            <Numero id={'x-f-' + d.id} rotulo={t('Mês de conclusão')} inteiro min={1} max={H} valor={d.endMonth as number | null} onChange={v => upd(d.id, e => { e.fim = v; })} dica={d.sugeridoFim ? t('sugestão: mês {m}', { m: d.sugeridoFim }) : undefined} />
            <Texto id={'x-c-' + d.id} area rotulo={t('Critério de aceite')} valor={d.acceptanceCriterion} onChange={v => upd(d.id, e => { e.criterio = v; })} />
            <Texto id={'x-v-' + d.id} rotulo={t('Evidência de conclusão')} valor={d.evidence} onChange={v => upd(d.id, e => { e.evidencia = v; })} />
          </div>
          {ativos.length > 1 ? <fieldset className="m7f-deps"><legend>{t('Depende de')}</legend>{ativos.filter(z => z.id !== d.id).map(z => <label key={z.id}><input type="checkbox" checked={d.dependencyIds.includes(z.id)}
            onChange={e => upd(d.id, w => { const s0 = new Set(w.deps ?? d.dependencyIds); if (e.target.checked) s0.add(z.id); else s0.delete(z.id); w.deps = [...s0]; })} /> {z.id}</label>)}</fieldset> : null}
        </div>)}
        {op.dependencies.length ? <><h4>{t('Dependências e condições')}</h4><p className="m7-nota">{t('Uma condição assumida continua em aberto: indique quem a acompanha e quando ela se resolve. Ela aparece na síntese e no plano de ação.')}</p>
          {op.dependencies.map(dp => <div key={dp.id} className="m7f-entrega"><div className="m7f-grade m7f-grade4">
            <Escolha id={'dp-' + x.optionId + dp.id} rotulo={dp.texto + (dp.opcaoRelacionada ? ' (' + (dp.selecionada ? t('opção selecionada no plano') : t('opção não selecionada; o custo não está incluído')) + ')' : '')}
              valor={dp.situacao} opcoes={[['pendente', t('a resolver')], ['resolvida', t('resolvida')], ['condicao', t('assumida como condição')]]} onChange={v => gravarDep(dp.id, 'situacao', v)} />
            {dp.situacao === 'condicao' ? <><Texto id={'dpr-' + x.optionId + dp.id} rotulo={t('Quem acompanha')} valor={dp.responsavel || ''} onChange={v => gravarDep(dp.id, 'responsavel', v)} />
              <Texto id={'dpq-' + x.optionId + dp.id} rotulo={t('Quando se resolve')} valor={dp.quando || ''} onChange={v => gravarDep(dp.id, 'quando', v)} /></> : null}
          </div></div>)}</> : null}
        {op.risks.length ? <><h4>{t('Riscos')}</h4>{op.risks.map(rk => { const gr = (k: string, v: any) => set(r => { const o = opSalva(r, x.optionId); o.riscos = o.riscos || []; let z = o.riscos.find(y => y.id === rk.id); if (!z) { z = { id: rk.id }; o.riscos.push(z); } (z as any)[k] = v; });
          return <div key={rk.id} className="m7f-entrega"><div className="m7f-entrega-cab"><b>{rk.descricao}</b> <span className="m7-nota">{rk.consequencia}</span></div><div className="m7f-grade m7f-grade4">
            <Texto id={'rk-m-' + rk.id} rotulo={t('Mitigação')} valor={rk.mitigacao} onChange={v => gr('mitigacao', v)} />
            <Texto id={'rk-p-' + rk.id} rotulo={t('Prazo de ação')} valor={rk.prazo} onChange={v => gr('prazo', v)} />
            <Texto id={'rk-r-' + rk.id} rotulo={t('Responsável')} valor={rk.responsavel} onChange={v => gr('responsavel', v)} ph={rk.sugerido ? t('sugerida: {a}', { a: rk.sugerido }) : ''} />
            <Numero id={'rk-pr-' + rk.id} rotulo={t('Probabilidade (1 a 5)')} inteiro min={1} max={5} valor={rk.probabilidade} onChange={v => gr('probabilidade', v)} dica={rk.piSugerido ? t('sugestão: {v}', { v: rk.piSugerido[0] }) : undefined} />
            <Numero id={'rk-im-' + rk.id} rotulo={t('Impacto (1 a 5)')} inteiro min={1} max={5} valor={rk.impacto} onChange={v => gr('impacto', v)} dica={rk.piSugerido ? t('sugestão: {v}', { v: rk.piSugerido[1] }) : undefined} />
          </div></div>; })}</> : null}
        {op.indicators.length ? <><h4>{t('Indicadores')}</h4><p className="m7-nota">{t('Acompanhamento da execução (entregas, prazo e custo) é diferente de resultado substantivo, como a adoção dos procedimentos.')} {t('Defina cada indicador ou registre a dispensa com o motivo.')}</p>
          {op.indicators.map(ind => { const gi = (k: string, v: any) => set(r => { const o = opSalva(r, x.optionId); o.indicadores = o.indicadores || []; let z = o.indicadores.find(y => y.id === ind.id); if (!z) { z = { id: ind.id }; o.indicadores.push(z); } (z as any)[k] = v; });
            return <div key={ind.id} className="m7f-entrega"><div className="m7f-entrega-cab"><b>{ind.nome}</b> <span className="m7-chip info">{ind.tipo === 'execucao' ? t('execução') : t('resultado')}</span></div><div className="m7f-grade m7f-grade4">
              <Texto id={'in-i-' + ind.id} rotulo={t('Valor inicial')} valor={ind.inicial} onChange={v => gi('inicial', v)} ph={t('a definir')} />
              <Texto id={'in-a-' + ind.id} rotulo={t('Alvo')} valor={ind.alvo} onChange={v => gi('alvo', v)} ph={t('a definir')} />
              <Texto id={'in-p-' + ind.id} rotulo={t('Prazo')} valor={ind.prazo} onChange={v => gi('prazo', v)} ph={t('a definir')} />
              <Texto id={'in-r-' + ind.id} rotulo={t('Responsável')} valor={ind.responsavel} onChange={v => gi('responsavel', v)} ph={t('a definir')} />
              <Texto id={'in-x-' + ind.id} rotulo={t('Dispensa (motivo)')} valor={ind.dispensa || ''} onChange={v => gi('dispensa', v)} ph={t('vazio = indicador mantido')} />
            </div></div>; })}</> : null}
      </section>; })}
  </>;
}

/** AJ-06: etapa 6 com as perguntas e os percentuais dos adicionais, as coberturas e a continuidade, num só lugar. */
function EtapaRecursos({ inp }: { inp: PlanInput }) {
  const [rel, set] = useRel7();
  const res = useMemo(() => calcular(inp), [inp]);
  const F = fmtM7(inp.currency.code), sa: any = govOrc().adicionais || {};
  const sig = (inp as any).__sig?.adicionais as string;
  const gravarAd = (campo: string, v: any) => gravarOrc('governanca', 'adicionais.' + campo, v);
  return <>
    <h3>{t('Custos adicionais')}</h3>
    {ADICIONAIS.map(a => { const q = PERGUNTAS_ADICIONAIS[a.chave], l = res.linhas.find(z => z.id === a.chave), ad = inp.additions.find(z => z.id === a.chave)!;
      return <div key={a.chave} className="m7f-entrega"><div className="m7f-entrega-cab"><b>{t(a.rotulo)}</b> <span className="m7-nota">{F.m(l?.amountMinor || 0)}</span></div>
        <div className="m7f-grade m7f-grade4">
          <Escolha id={'ad-q-' + a.chave} rotulo={t(q.pergunta)} valor={(sa[q.campo] ?? q.padrao) as string} opcoes={q.opcoes.map(([k, r]) => [k, t(r)] as [string, string])} onChange={v => gravarAd(q.campo, v)} />
          {ad.enabled ? <Numero id={'ad-p-' + a.chave} rotulo={t('Percentual')} unidade="%" min={0} max={100} valor={typeof sa[a.chave] === 'number' ? sa[a.chave] : null} dica={t('padrão: {p}% (referência, grau B)', { p: a.padrao })} onChange={v => gravarAd(a.chave, v ?? undefined)} /> : <p className="m7-nota">{t(q.motivo)}</p>}
          {ad.enabled ? <Numero id={'ad-c-' + a.chave} rotulo={t('Parcela já coberta')} unidade="%" min={0} max={100} valor={typeof sa.cobertura?.[a.chave] === 'number' ? sa.cobertura[a.chave] : null} onChange={v => gravarAd('cobertura', { ...(sa.cobertura || {}), [a.chave as ChaveAdicional]: v ?? undefined })} /> : null}
        </div>
        <p className="m7-nota">{t('Base')}: {ad.basis.map(b => b === 'trabalho' ? t('trabalho de pessoas') : b === 'diretos' ? t('custos diretos das opções') : inp.additions.find(z => z.id === b)?.rotulo).join(' + ')}. {t('“Não se aplica” é diferente de “já coberto”: no primeiro, o custo não existe; no segundo, existe e já é pago por recursos existentes.')}</p>
      </div>; })}
    <p className="m7-nota">{t('Os padrões não são decisões tomadas. Confirme os percentuais e a rota depois de conferi-los.')} <a href={'#/capitulo/3/' + TELA_ADICIONAIS_GOV}>{t('Formação de pessoas e explicações completas')}</a></p>
    <p><label className="m7f-check"><input type="checkbox" checked={inp.confirmations.adicionais} onChange={e => set(r => { r.confirmacoes = { ...(r.confirmacoes || {}), adicionais: e.target.checked ? sig : null, rota: e.target.checked ? sig : null }; })} /> {t('Confirmo os percentuais, as bases e a rota de execução considerados neste cenário.')}</label></p>
    <h3>{t('Recursos existentes')}</h3>
    <p className="m7-nota">{t('A parcela já coberta continua no custo econômico e sai do recurso novo. Ela não elimina viagens, taxas ou outros desembolsos.')}</p>
    {inp.selections.filter(x => x.optionId !== '__comum').map(x => { const chave = chaveOpcao(x.optionPt || x.option);
      return <div key={x.optionId} className="m7-tabela-caixa"><table className="m7-tabela"><caption>{x.option}</caption><thead><tr><th scope="col">{t('Papel')}</th><th scope="col">{t('Parcela já coberta (%)')}</th><th scope="col">{t('Continua depois do plano?')}</th></tr></thead>
      <tbody>{inp.roles.filter(r => r.optionId === x.optionId).map(r => <tr key={r.id}><th scope="row">{r.rotulo}</th>
        <td><Numero id={'rc-' + r.id} rotulo={t('Coberto')} min={0} max={100} valor={typeof r.coveredBp === 'number' ? r.coveredBp / 100 : null} onChange={v => gravarPapel(x.categoryId, chave, r.roleId, 'coberto', v)} /></td>
        <td><input type="checkbox" aria-label={t('Continua depois do plano?') + ' ' + r.rotulo} checked={r.continuityEligible} onChange={e => set(z => { const o = opSalva(z, x.optionId); o.papeis = o.papeis || {}; o.papeis[r.roleId] = { ...(o.papeis[r.roleId] || {}), continua: e.target.checked }; })} /></td></tr>)}</tbody></table></div>; })}
    <h3>{t('Continuidade')}</h3>
    <h3>{t('Disponibilidade orçamentária')}</h3>
    <p className="m7-nota">{t('Valor já identificado para financiar o plano, na moeda do plano. O resumo executivo compara com o recurso novo e mostra o déficit de financiamento. Vazio = disponibilidade não informada.')}</p>
    <div className="m7f-grade"><Numero id="or-d" rotulo={t('Recurso disponível ({m})', { m: inp.currency.code })} min={0} valor={rel.orcamento?.disponivel ?? null} onChange={v => set(r => { r.orcamento = { ...(r.orcamento || {}), disponivel: v }; })} />
      <Texto id="or-f" rotulo={t('Fonte do recurso')} valor={rel.orcamento?.fonte || ''} onChange={v => set(r => { r.orcamento = { ...(r.orcamento || {}), fonte: v }; })} ph={t('por exemplo: orçamento da secretaria, cooperação, empréstimo')} /></div>
    <div className="m7f-grade"><Numero id="ct-m" rotulo={t('Meses do cenário de continuidade')} inteiro min={1} max={60} valor={rel.continuidade?.meses ?? 12} onChange={v => set(r => { r.continuidade = { ...(r.continuidade || {}), meses: v ?? 12 }; })} />
      <Campo id="ct-c" rotulo={t('Continuidade confirmada pela rede?')}><input id="ct-c" type="checkbox" checked={!!rel.continuidade?.confirmada} onChange={e => set(r => { r.continuidade = { ...(r.continuidade || {}), confirmada: e.target.checked }; })} /></Campo></div>
    <p>{res.continuidade.semBase ? t('Continuidade financeira a definir.') : t('Cenário: {v} por {m} meses ({s}).', { v: F.m(res.continuidade.total), m: res.continuidade.meses, s: inp.continuity.confirmed ? t('confirmado') : t('hipótese') })}</p>
  </>;
}

function EtapaRevisao({ inp }: { inp: PlanInput }) {
  const [rel, set] = useRel7();
  const res = useMemo(() => calcular(inp), [inp]);
  const F = fmtM7(inp.currency.code), sig = (inp as any).__sig?.premissas as string;
  const ok = res.linhas.filter(l => l.completeness === 'complete' && l.kind !== 'additional'), tot = res.linhas.filter(l => l.kind !== 'additional' && l.completeness !== 'inactive');
  const entregas = inp.selections.filter(x => x.active).flatMap(x => (inp.optionPlans[x.optionId]?.deliverables || []).filter(d => !d.retirada));
  const converter = () => {
    const de = inp.moedaValores!, para = inp.currency.code, fx = inp.currency.fxRates || {}, k = de === para ? 1 : fx[de];
    if (!k) return;
    const g = clone(govOrc());
    for (const it of Object.values<any>(g.itens || {})) for (const c of Object.values<any>(it.custos || {})) for (const p of Object.values<any>(c.papeis || {})) if (typeof p.unit === 'number') p.unit = Math.round(p.unit * k * 100) / 100;
    useCaso.getState().responder('govOrcamento', g);
    set(r => { r.moedaValores = para; });
  };
  const nPend = res.issues.filter(i => i.severity !== 'aviso').length;
  return <>
    <div className="m7f-dimensoes">
      <div><span>{t('Cobertura dos custos')}</span><b>{ok.length} / {tot.length}</b><small>{t('componentes com valor')}</small></div>
      <div><span>{t('Premissas')}</span><b>{inp.confirmations.premissas && inp.confirmations.adicionais ? t('confirmadas') : t('a confirmar')}</b><small>{t('equipe, salários, prazos e adicionais')}</small></div>
      <div><span>{t('Definição operacional')}</span><b>{entregas.filter(d => d.confirmationStatus === 'confirmed').length} / {entregas.length}</b><small>{t('entregas confirmadas')}</small></div>
    </div>
    <p className="m7-nota">{t('Ter valores em todas as opções não torna a proposta aprovada, pronta para contratar ou completa. A situação técnica não é aprovação.')}</p>
    {inp.moedaValores ? <p className="m7-aviso pend" role="alert">{t('Há valores informados em {a}, mas a moeda do plano agora é {b}.', { a: inp.moedaValores, b: inp.currency.code })} <button type="button" className="m7-link" onClick={converter}>{t('Converter os custos mensais informados para {b}', { b: inp.currency.code })}</button> · <button type="button" className="m7-link" onClick={() => set(r => { r.moedaValores = inp.currency.code; })}>{t('Já estão em {b}', { b: inp.currency.code })}</button></p> : null}
    <h3>{t('Premissas usadas no cálculo')}</h3>
    <div className="m7-tabela-caixa"><table className="m7-tabela"><thead><tr><th scope="col">{t('Papel')}</th><th scope="col">{t('Nº × ded. × meses')}</th><th scope="col">{t('Custo mensal')}</th><th scope="col">{t('Origem')}</th></tr></thead>
      <tbody>{inp.roles.map(r => <tr key={r.id}><th scope="row">{r.rotulo}</th><td>{String(r.quantity)} × {typeof r.dedicationBp === 'number' ? r.dedicationBp / 100 + '%' : '—'} × {String(r.durationMonths ?? '—')}</td><td>{typeof r.monthlyMinor === 'number' ? F.m(r.monthlyMinor) : t('pendente')}</td>
        <td>{r.originType === 'user' ? t('informado pelo usuário') : r.originType === 'official_statistic' ? t('estimativa composta a partir de estatística oficial') : t('estimativa com valor de reserva')}</td></tr>)}</tbody></table></div>
    <p><label className="m7f-check"><input type="checkbox" checked={inp.confirmations.premissas} onChange={e => set(r => { r.confirmacoes = { ...(r.confirmacoes || {}), premissas: e.target.checked ? sig : null }; if (e.target.checked && inp.roles.some(x => x.originType === 'user')) r.moedaValores = inp.currency.code; })} />
      {' '}{t('Adoto estas premissas para o cenário. Isso não transforma estimativas em preços de mercado verificados; se uma premissa mudar, a confirmação deixa de valer.')}</label></p>
    <h3>{t('Pendências')} ({nPend})</h3>
    {res.issues.length ? <ul className="m7f-pend">{res.issues.map(i => <li key={i.id} className={i.severity}><span className="m7-chip">{i.severity === 'erro' ? t('erro') : i.severity === 'pendencia' ? t('pendente') : t('aviso')}</span> {i.message} <span className="m7-nota">{i.nextAction}</span>
      {i.impactMinor ? <span className="m7-nota"> · {t('impacto: {v}', { v: F.m(i.impactMinor) })}</span> : null} <a href={'#/m7/' + (ETAPA_DO_CODIGO[i.code] || 'revisao')}>{t('Ir')}</a></li>)}</ul> : <p>{t('Nenhuma pendência material registrada.')}</p>}
    <h3>{t('Pedido de decisão')}</h3>
    <div className="m7f-grade"><Texto id="dc-t" area rotulo={t('Pedido (vazio: “Validar escopo e premissas para concluir o planejamento.”)')} valor={rel.decisao?.texto || ''} onChange={v => set(r => { r.decisao = { ...(r.decisao || {}), texto: v }; })} />
      <Texto id="dc-c" area rotulo={t('Condições do pedido')} valor={rel.decisao?.condicoes || ''} onChange={v => set(r => { r.decisao = { ...(r.decisao || {}), condicoes: v }; })} /></div>
    <h3>{t('Registro de aprovação (opcional)')}</h3>
    <p className="m7-nota">{t('A ferramenta não atribui aprovação. Registre aqui apenas uma aprovação que já aconteceu, com data, escopo e origem.')}</p>
    <div className="m7f-grade m7f-grade4"><Campo id="ap-r" rotulo={t('Aprovação registrada')}><input id="ap-r" type="checkbox" checked={!!rel.aprovacao?.registrada} onChange={e => set(r => { r.aprovacao = { ...(r.aprovacao || {}), registrada: e.target.checked }; })} /></Campo>
      <Campo id="ap-d" rotulo={t('Data')}><input id="ap-d" type="date" value={rel.aprovacao?.data || ''} onChange={e => set(r => { r.aprovacao = { ...(r.aprovacao || {}), data: e.target.value }; })} /></Campo>
      <Texto id="ap-e" rotulo={t('Escopo aprovado')} valor={rel.aprovacao?.escopo || ''} onChange={v => set(r => { r.aprovacao = { ...(r.aprovacao || {}), escopo: v }; })} />
      <Texto id="ap-o" rotulo={t('Origem (instância, documento)')} valor={rel.aprovacao?.origem || ''} onChange={v => set(r => { r.aprovacao = { ...(r.aprovacao || {}), origem: v }; })} /></div>
  </>;
}

export function Planejamento7({ etapa, foco, volta }: { etapa: Etapa7; foco?: string; volta?: string }) {
  const s = useCaso();
  const inp = useMemo(() => planInputDe(s as any), [s]);
  const res = useMemo(() => calcular(inp), [inp]);
  const N = NOMES(), i = ETAPAS7.indexOf(etapa);
  useEffect(() => { document.getElementById('m7f-titulo')?.focus(); }, [etapa]);
  const voltar = () => { try { if (volta) sessionStorage.setItem('m7-volta', volta); } catch { /* sem armazenamento */ } window.location.hash = '#/plano/relatorio-v7'; };
  const pendEtapa = (e: Etapa7) => res.issues.filter(x => (ETAPA_DO_CODIGO[x.code] || 'revisao') === e && x.severity !== 'aviso').length;
  return <div className="rp-tela m7-tela">
    <a className="m7-pular" href="#m7f-titulo">{t('Pular para o conteúdo')}</a>
    <div className="rp-barra-acoes m7-barra"><a href={href.plano()}><span aria-hidden="true">←</span> {t('Voltar ao plano')}</a>
      <span className={'m7-situacao ' + res.situacao}>{t(ROTULO_SITUACAO[res.situacao])}</span><SalvoV />
      <button type="button" onClick={voltar}>{volta ? t('Voltar ao relatório') : t('Ver o relatório (Modelo 7)')}</button></div>
    <nav className="m7f-etapas" aria-label={t('Etapas do relatório de governança')}><ol>{ETAPAS7.map((e, k) => <li key={e}><a href={'#/m7/' + e + (volta ? '/_/' + volta : '')} aria-current={e === etapa ? 'step' : undefined}>
      <span className="m7f-n">{k + 1}</span> {N[e]}{pendEtapa(e) ? <span className="m7f-pendn" aria-label={t('{n} pendências', { n: pendEtapa(e) })}>{pendEtapa(e)}</span> : null}</a></li>)}</ol></nav>
    <main className="m7-doc m7f">
      <p className="m7-kicker">{t('Etapa {n} de {t}', { n: i + 1, t: ETAPAS7.length })}</p>
      <h1 id="m7f-titulo" tabIndex={-1}>{N[etapa]}</h1>
      {etapa === 'contexto' ? <EtapaContexto inp={inp} /> : etapa === 'desafios' ? <EtapaDesafios /> : etapa === 'opcoes' ? <EtapaOpcoes /> : etapa === 'entregas' ? <EtapaEntregas inp={inp} foco={foco} />
        : etapa === 'execucao' ? <EtapaExecucao inp={inp} foco={foco} /> : etapa === 'recursos' ? <EtapaRecursos inp={inp} /> : etapa === 'revisao' ? <EtapaRevisao inp={inp} />
        : <><p>{t('O relatório é gerado da mesma versão dos dados e do cálculo, nas três camadas: síntese para decisão, execução e orçamento e memória de cálculo.')}</p><p><a className="m7f-botao" href="#/plano/relatorio-v7">{t('Abrir o relatório (Modelo 7)')}</a></p></>}
      <nav className="m7f-pag" aria-label={t('Etapas')}>{i > 0 ? <a href={'#/m7/' + ETAPAS7[i - 1]}>← {N[ETAPAS7[i - 1]]}</a> : <span />}{i < ETAPAS7.length - 1 ? <a href={'#/m7/' + ETAPAS7[i + 1]}>{N[ETAPAS7[i + 1]]} →</a> : null}</nav>
    </main>
  </div>;
}

export const assinaturaM7 = assinatura;
