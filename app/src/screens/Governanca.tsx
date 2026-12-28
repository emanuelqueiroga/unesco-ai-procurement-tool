import { ResumoInvestimento } from './ResumoInvestimento';
import { LeituraSimples, AtalhoLeituraSimples } from './LeituraSimples';
import { usePadroes } from './usePadroes';
import { FasesV16, OrcamentoV16, ResumoV16, BotoesPDFV16 } from './OrcamentoV16';
import { CategoriasV17, OpcoesV17, ValoresV17, AdicionaisPaginaV18 } from './OrcamentoV17';
import { instituicaoV16 } from '../percurso/orcamentoV016';
import { ehSugerido } from '../percurso/padroesTeste';
import { GrupoFormulario, ValidacaoCampos } from './GrupoFormulario';
import { AcoesPercurso } from './AcoesPercurso';
import { frentesDoPlano,frenteAtual } from '../percurso/frentes';
import { abrirFrente, type FrenteId } from '../percurso/frentes';
import { presetGovernanca, selecoesGov, detalheGov, textoSelecaoGov } from '../percurso/governancaPresets';
import { entradaEtapa, vizinhos, focarPendencia } from '../percurso/navegacaoOrientada';
import { useEffect, useState, useContext } from 'react';
import { DESAFIOS_GOV_V016, DESAFIOS_LIT_V023 } from '../domain/catalogo_v016.js';
import { useCaso, telasDoCapitulo, telasAtivas, faltamDe, telaRespondida, TELAS_FORA_DO_FLUXO, entradaOpcoesGov, entradaCategoriasGov, desafioDaTelaCategorias, categoriaDaTelaGov, categoriaGov, TELA_ADICIONAIS_GOV, TELA_FASES_LIT, TELA_ADICIONAIS_LIT, TELA_DESAFIOS_LIT, desafioDaTelaCategoriasLit, categoriaDaTelaLit, categoriaLit, type CasoStore, type Capitulo } from '../store';
import { temEducacao, percursoPedagogico, temGovernanca, temLetramento, percursoLetramento, percursoGovernanca, projetoUsoDefinido, tamanhoRedeValido, LOC, somenteLetramento, percursoCombinado, prioridadesNoCombinado } from '../domain';
import { Button, TextField, OptionCard, OptionCardGroup, QuestionFrame, ChapterOpening, PlanPanel, PlanDrawer, useMediaQuery, BREAKPOINTS, Alert, Chip, ChipGroup } from '../ui';
import { Shell } from './Shell';
import { DetalheTopo } from './Summary';
import { PaginaDecisao } from './Decisao';
import { PaginaRelatorio, type VersaoRelatorio } from './Relatorio';
import { ControlesTela, ProblemasGov } from '../percurso/Controles';
import { CampoNumero } from '../percurso/CampoNumero';
import { CURTO, TITULO_TELA, infoCapitulo, t } from '../percurso/textos';
import { href, ir, type Rota } from '../percurso/rota';
import { TELAS_OPCIONAIS, telaGovernancaLegada, desafiosGovernanca, acoesGovernanca, planoGovernanca, orcamentoGovernanca, moedaGovernanca, valorItemOrcamento, temSandbox, CUSTOS_GOV, CAMPOS_SANDBOX, INSTRUMENTOS_GOV, pendenciasGov } from '../percurso/governanca';
import { CampoQuantidade, semValorComEstimativa, TotaisOrcamentoView } from './EstimativaReferencia';
import { linhasTotais, mesesPeriodo } from '../percurso/estimativasOrcamento';
import { TabelaRecursos, resumoPeriodo, type LinhaRecurso } from './TabelaRecursos';
import './governanca.css';
import './letramento.css';
import './orientado.css';

export function Frentes({s}:{s:CasoStore}){
 const lista=frentesDoPlano(s),atual=lista.find(f=>f.id===frenteAtual(s));
 if(!atual)return null;
 return <nav className="pc-ux-frente-atual" aria-label={t('Frente atual')}><span><span className="pc-ux-frente-rotulo">{t('Frente:')}</span> <strong aria-current="true">{t(atual.titulo)}</strong></span>{lista.length>1||s.ctx.prioridades?.length>1?<a href={href.frentes()}>{t('Trocar')}</a>:null}</nav>;
}
const NA = () => t('Não informado');
const gv = (s: CasoStore, campo: string) => campo.split('.').reduce((o: any, k) => o?.[k], s.ctx);
function Texto({ s, campo, label, ocultarTitulo=false }: { s: CasoStore; campo: string; label: string; ocultarTitulo?:boolean; longo?: boolean; sugestao?: string }) {
  const tentou=useContext(ValidacaoCampos),faltando=tentou&&!String(gv(s,campo)||'').trim(),erroId='gov-'+campo.replace(/[^a-zA-Z0-9_-]/g,'-')+'-erro';
  const def = presetGovernanca(s, campo), ids = selecoesGov(s, campo), detalhe = detalheGov(s, campo);
  const gravar = (novos: string[], extra: string) => {
    const atual = useCaso.getState();
    s.responder('govDetalhes', { ...atual.ctx.govDetalhes, [campo]: extra });
    s.responder('govSelecoes', { ...useCaso.getState().ctx.govSelecoes, [campo]: novos });
    s.responder(campo, textoSelecaoGov(atual, campo, novos, extra));
  };
  return <section className="pc-gov-escolha" data-campo-preset={campo} id={'gov-'+campo.replace(/[^a-zA-Z0-9_-]/g,'-')} tabIndex={-1}>
    {!ocultarTitulo?<p className="pc-gov-rotulo">{t(label)}</p>:null}
    <OptionCardGroup invalid={faltando} describedBy={faltando?erroId:undefined} className="pc-lit-opcoes" label={t(label)} type={def.multipla?'checkbox':'radio'}>{def.opcoes.map(o => <OptionCard key={o.id} name={campo} value={o.id} type={def.multipla?'checkbox':'radio'} label={t(o.texto)} checked={ids.includes(o.id)}
      onChange={(_,on) => gravar(on ? !def.multipla || o.id === 'a_definir' ? [o.id] : [...ids.filter(id => id !== 'a_definir'), o.id] : ids.filter(id => id !== o.id), detalhe)} />)}</OptionCardGroup>
    {faltando?<p id={erroId} className="pc-lit-erro">{t('Selecione uma opção ou indique a informação a levantar.')}</p>:null}
    {def.evidencia ? <p className="pc-nota">{t('Selecione o tipo de evidência. Você pode identificar o documento nas informações adicionais.')}</p> : null}
    {campo.endsWith('.prazo') ? <p className="pc-nota">{t('Prazos contados a partir da aprovação do plano.')}</p> : null}
  </section>;
}
function Grupo({ s, base, campos }: { s: CasoStore; base: string; campos: readonly (readonly [string, string])[] }) {
  return <div className="pc-gov-campos">{campos.map(([id, label],i) => <GrupoFormulario key={id} titulo={t(label)} estado={t(gv(s,base+'.'+id)?'Preenchido':'A preencher')} abrir={i===0} nome={'gov-'+base}><Texto s={s} campo={base+'.'+id} label={label} ocultarTitulo/></GrupoFormulario>)}</div>;
}
function Instrumentos({ s }: { s: CasoStore }) {
  const tentou=useContext(ValidacaoCampos);
  return <div className="pc-gov-lista">{desafiosGovernanca(s).map((q,i) => {
    const d = s.ctx.govInstrumentos?.[q.id] || {}, base = 'govInstrumentos.' + q.id,erroId='gov-instrumento-'+q.id+'-erro',faltando=tentou&&!d.situacao;
    return <details className="pc-lit-grupo" {...{name:"gov-desafios"}} key={q.id} open={i===0||undefined}><summary><h2 className="pc-lit-grupo-titulo">{q.titulo}</h2></summary><div className="pc-gov-grupo-conteudo">
      <section id={'gov-'+(base+'.situacao').replace(/[^a-zA-Z0-9_-]/g,'-')} tabIndex={-1}><OptionCardGroup invalid={faltando} describedBy={faltando?erroId:undefined} className="pc-lit-opcoes" label={t('O que já existe?')}>
        {[['existente', 'Existe'], ['parcial', 'Em parte'], ['ausente', 'Não existe'], ['nao_sei', 'Não sei']].map(([v, nome]) => <OptionCard key={v} name={base} value={v} label={t(nome)} checked={d.situacao === v} onChange={v => s.responder(base + '.situacao', v)} />)}
      </OptionCardGroup>{faltando?<p id={erroId} className="pc-lit-erro">{t('Selecione uma opção ou indique a informação a levantar.')}</p>:null}</section>
      {['existente','parcial'].includes(d.situacao) ? <Grupo s={s} base={base} campos={[['instrumento', 'Instrumento existente'], ['evidencia', 'Documento ou evidência']]} /> : null}
      <Grupo s={s} base={base} campos={[['responsavel', 'Instituição responsável'], ['lacuna', 'Lacunas a resolver']]} />
    </div></details>;
  })}</div>;
}
function Acoes({ s }: { s: CasoStore }) {
  const acoes = acoesGovernanca(s);
  return <><p className="pc-nota">{t('Revise a entrega sugerida de cada desafio e defina como executá-la.')}</p>

    {!acoes.length ? <p><a href={href.pergunta(1, 'problemas')}>{t('Selecione os desafios do plano.')}</a></p> : null}
    <div className="pc-gov-lista">{acoes.map((a,i) => <details className="pc-lit-grupo" key={a.id} open={i===0||undefined}><summary><h2 className="pc-lit-grupo-titulo">{a.titulo}</h2></summary><div className="pc-gov-grupo-conteudo">
      <Texto s={s} campo={'govAcoes.' + a.id + '.entrega'} label="Entrega prevista" sugestao={a.entrega} />

      <Grupo s={s} base={'govAcoes.' + a.id} campos={[
        ['responsavel', 'Responsável'], ['prazo', 'Prazo'], ['marco', 'Marcos de execução'], ['indicador', 'Indicador de entrega'],
      ]} />
    </div></details>)}</div></>;
}
/** Linha da tabela de recursos para um item de governança (categoria ou recurso adicional). */
function linhaGov(s: CasoStore, i: ReturnType<typeof orcamentoGovernanca>['itens'][number], moeda: string, extra: number | null): LinhaRecurso {
  const base = extra === null ? 'govOrcamento.itens.' + i.id : `govOrcamento.extras.${extra}`;
  const item = gv(s, base) || {}, situacao = String(item.situacao || (typeof item.valor === 'number' ? 'informado' : ''));
  const emUso = !!i.referencia, valido = typeof item.valor === 'number' && Number.isFinite(item.valor) && item.valor >= 0;
  const atual = s.ctx.govOrcamento || {};
  return {
    id: i.id, ancora: 'gov-' + base.replace(/[^a-zA-Z0-9_-]/g, '-'), nome: i.nome,
    situacao, valor: item.valor, estimativa: extra === null ? i.estimativa : null, emUso,
    respondido: ['a_estimar', 'sem_custo'].includes(situacao) || emUso || situacao === 'informado' && valido,
    topo: extra === null ? undefined : <Texto s={s} campo={`govOrcamento.extras.${extra}.nome`} label="Recurso adicional" />,
    detalhe: String(item.detalhe || ''),
    onSituacao: id => { s.responder('govOrcamento.moeda', moeda); s.responder(base + '.situacao', id); },
    onValor: v => { s.responder('govOrcamento.moeda', moeda); s.responder(base + '.valor', v); s.responder(base + '.situacao', 'informado'); },
    onDetalhe: v => s.responder(base + '.detalhe', v),
    onRemover: extra === null ? undefined : () => {
      const n0 = extra;
      for (const campo of ['govSelecoes','govDetalhes']) { const novo = Object.fromEntries(Object.entries(useCaso.getState().ctx[campo] || {}).flatMap(([p,v]) => { const m = p.match(/^govOrcamento\.extras\.(\d+)\.(.*)$/); if (!m) return [[p,v]]; const n=Number(m[1]); return n===n0 ? [] : [[`govOrcamento.extras.${n>n0 ? n-1 : n}.${m[2]}`,v]]; })); s.responder(campo,novo); }
      s.responder('govOrcamento.extras', (atual.extras || []).filter((_: any,n: number) => n !== n0));
    },
  };
}
/** Equipe e formação: período e as três quantidades que alimentam as estimativas de equipe e formação. Tudo opcional. */
function EquipeFormacao({ s }: { s: CasoStore }) {
  const campo = 'govOrcamento.periodo', def = presetGovernanca(s, campo), ids = selecoesGov(s, campo);
  const opcoes = def.opcoes.filter(o => ['Próximos 12 meses', 'Próximos 24 meses'].includes(o.texto) || ids.includes(o.id) && o.id !== 'a_definir');
  const escolher = (id: string) => { s.responder('govSelecoes', { ...useCaso.getState().ctx.govSelecoes, [campo]: [id] }); s.responder(campo, textoSelecaoGov(useCaso.getState(), campo, [id], '')); };
  const q = (c: string) => 'govOrcamento.quantidades.' + c;
  const quantidade = (c: string, label: string, decimais = false) => <CampoQuantidade key={c} id={'gov-' + q(c).replace(/[^a-zA-Z0-9_-]/g, '-')} label={t(label)} decimais={decimais} dica={false}
    value={gv(s, q(c))} onChange={v => s.responder(q(c), v)} sugerido={ehSugerido(s, 'governanca', 'quantidades.' + c)} />;
  return <div className="pc-curto">
    {/* v016: o período virou as fases */}
    <div className="pc-curto-numeros">
      {quantidade('equipeFte', 'Pessoas na equipe (tempo integral)', true)}
      {quantidade('servidores', 'Servidores a formar')}
      {quantidade('horasServidor', 'Horas por servidor', true)}
    </div>
  </div>;
}
function Orcamento({ s, tentou }: { s: CasoStore; tentou: boolean }) {
  const o = orcamentoGovernanca(s), atual = s.ctx.govOrcamento || {};
  const disponiveis = semValorComEstimativa(o.itens, i => i.referencia);
  const linhas = o.itens.map(i => linhaGov(s, i, o.moeda, i.id.startsWith('extra-') ? Number(i.id.slice(6)) : null));
  return <TabelaRecursos s={s} linhas={linhas} moeda={o.moeda} tela="gov-recursos" tentou={tentou}
    contexto={{ resumo: resumoPeriodo(mesesPeriodo('governanca', s), o.periodo, o.moeda), completo: true, href: href.pergunta(2, 'gov-equipe'), campos: null }}
    disponiveis={disponiveis.length}
    onUsarTodas={() => { s.responder('govOrcamento.moeda', o.moeda); for (const i of disponiveis) s.responder('govOrcamento.itens.' + i.id + '.situacao', 'referencia'); }}
    onAdicionar={() => { const n = (atual.extras || []).length; s.responder('govOrcamento.extras', [...(atual.extras || []), { nome:'', valor:'', detalhe:'' }]); requestAnimationFrame(() => focarPendencia('gov-govOrcamento-extras-' + n)); }} />;
}
function ResultadoOrcamento({ s }: { s: CasoStore }) {
  const o = orcamentoGovernanca(s);
  return <TotaisOrcamentoView linhas={[...linhasTotais(o), { rotulo: t('Período do orçamento'), valor: o.periodo || NA() }]}
    nota={o.faltam ? t('{n} itens sem valor informado. O subtotal não é o orçamento completo.', { n: o.faltam }) : o.estimados ? t('Estimativas de referência são ilustrativas: confirme os valores antes de aprovar o orçamento.') : undefined} />;
}
function Projeto({ s }: { s: CasoStore }) {
  return <>
    <p>{t('Há também um projeto concreto de uso de IA? A escolha de outra prioridade, por si só, não exige um teste de ferramenta.')}</p>
    <OptionCardGroup label={t('Incluir projeto de uso de IA?')}>
      {[['nao', 'Somente ações institucionais por enquanto'], ['sim', 'Sim, há um projeto de uso de IA identificado']].map(([v, label]) => <OptionCard key={v} name="projetoIA" value={v} label={t(label)} checked={s.ctx.projetoIA?.incluir === v} onChange={v => s.responder('projetoIA.incluir', v)} />)}
    </OptionCardGroup>
    {s.ctx.projetoIA?.incluir === 'sim' ? <Texto s={s} campo="projetoIA.descricao" label="Descreva o projeto, a tarefa de IA e o público previsto" /> : null}
    {projetoUsoDefinido(s.ctx) ? <p className="pc-nota">{t('O projeto terá seu próprio percurso de teste, implantação e expansão. As ações de governança permanecem neste plano.')}</p> : null}
  </>;
}
function ControlesGov({ s, id, tentou = false }: { s: CasoStore; id: string; tentou?: boolean }) {
  const tela = telasAtivas(s).find(x => x.id === id)!;
  if (['local', 'prioridades', 'problemas'].includes(id)) return <ControlesTela e={s} tela={tela} />;
  switch (id) {
    case TELA_DESAFIOS_LIT: return <ProblemasGov e={s} so="sobre" />;
    case 'gov-projeto': return <Projeto s={s} />;
    case 'gov-diagnostico': return <Grupo s={s} base="govDiagnostico" campos={[
      ['atual', 'Situação institucional atual'], ['resultado', 'Resultado esperado'], ['linhaBase', 'Linha de base institucional'], ['fonte', 'Fonte da informação'],
    ]} />;
    case 'gov-instrumentos': return <Instrumentos s={s} />;
    case 'gov-solucoes': {
      const marcados: string[] = s.ctx.govSolucoes?.instrumentos || [];
      return <><section id="gov-govSolucoes-instrumentos" tabIndex={-1}><OptionCardGroup className="pc-lit-opcoes" label={t('Instrumentos de política')} type="checkbox">{INSTRUMENTOS_GOV.map(v => <OptionCard key={v} type="checkbox" name="govSolucoes.instrumentos" value={v} label={t(v)} checked={marcados.includes(v)} onChange={(_,on) => s.responder('govSolucoes.instrumentos', on ? [...marcados, v] : marcados.filter(x => x !== v))} />)}</OptionCardGroup></section>
        <Texto s={s} campo="govSolucoes.justificativa" label="Por que esses instrumentos são adequados aos desafios?" /></>;
    }
    case 'gov-atores': return <Grupo s={s} base="govAtores" campos={[
      ['coordenacao', 'Instituição coordenadora'], ['instituicoes', 'Instituições participantes'], ['grupos', 'Grupos afetados'], ['participacao', 'Como serão ouvidos e envolvidos'],
    ]} />;
    case 'gov-acoes': return <Acoes s={s} />;
    case 'gov-capacidade': return <Grupo s={s} base="govCapacidade" campos={[
      ['equipe', 'Equipe e competências necessárias'], ['formacao', 'Formação institucional'], ['orientacao', 'Orientação às instituições'], ['supervisao', 'Supervisão e acompanhamento'], ['incidentes', 'Resposta a incidentes e reclamações'],
    ]} />;
    case 'gov-equipe': return <EquipeFormacao s={s} />;
    case 'gov-fases': return <FasesV16 s={s} frente="governanca" />;
    case 'gov-recursos': return <ValoresV17 s={s} frente="governanca" />;
    case 'gov-categorias': return <CategoriasV17 s={s} frente="governanca" />;
    case 'gov-opcoes': return <OpcoesV17 s={s} frente="governanca" />;
    case TELA_ADICIONAIS_GOV: return <AdicionaisPaginaV18 s={s} />;
    // v022.1: Educando sobre a IA (letramento)
    case TELA_FASES_LIT: return <FasesV16 s={s} frente="letramento" />;
    case TELA_ADICIONAIS_LIT: return percursoCombinado(s.ctx) && temGovernanca(s.ctx) ? <div className="ed-adicionais-comb">
      <section aria-labelledby="adic-gov"><h2 id="adic-gov" className="ed-subtitulo">{t('Governança')}</h2><AdicionaisPaginaV18 s={s} /></section>
      <section aria-labelledby="adic-lit"><h2 id="adic-lit" className="ed-subtitulo">{t('Educando sobre a IA')}</h2><AdicionaisPaginaV18 s={s} frente="letramento" /></section>
    </div> : <AdicionaisPaginaV18 s={s} frente="letramento" />;
    case 'gov-sandbox': return <Grupo s={s} base="govSandbox" campos={CAMPOS_SANDBOX} />;
    case 'gov-revisao': return <Grupo s={s} base="govRevisao" campos={[
      ['indicadores', 'Indicadores e metas institucionais'], ['responsavel', 'Responsável pelo acompanhamento'], ['periodicidade', 'Periodicidade da revisão'], ['data', 'Próxima revisão'], ['alcance', 'Alcance da política'], ['progresso', 'Progresso de implementação'], ['canal', 'Transparência e prestação de contas'],
    ]} />;
    default: {
      const dl = desafioDaTelaCategoriasLit(id); if (dl) return <CategoriasV17 s={s} frente="letramento" desafio={dl} />;
      const cl = categoriaDaTelaLit(id); if (cl) return <OpcoesV17 s={s} frente="letramento" cat={cl} />;
      const d = desafioDaTelaCategorias(id); if (d) return <CategoriasV17 s={s} frente="governanca" desafio={d} />; const cat = categoriaDaTelaGov(id); return cat ? <OpcoesV17 s={s} frente="governanca" cat={cat} /> : null; }
  }
}
function PDFs({ s }: { s: CasoStore }) {
  const [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
  const baixar = async (tipo: 'brief' | 'anexo') => {
    setOcupado(true); setErro('');
    try { const { gerarGovernancaPDF } = await import('../plano/pdf_governanca'); const doc = await gerarGovernancaPDF(s.estado(), { tipo }); doc.save(tipo === 'brief' ? 'policy-brief-governanca.pdf' : 'anexo-governanca.pdf'); }
    catch (e) { console.error(e); setErro(t('Não foi possível gerar o PDF.')); }
    finally { setOcupado(false); }
  };
  return <><div className="pc-botoes"><Button disabled={ocupado} onClick={() => void baixar('brief')}>{t('Policy brief (PDF)')}</Button><Button disabled={ocupado} variant="secondary" onClick={() => void baixar('anexo')}>{t('Anexo de governança (PDF)')}</Button></div>{erro ? <p role="alert">{erro}</p> : null}</>;
}
/** v022.1: `embutido` = seção do plano combinado (governança e educação): título h2, sem as respostas que faltam e sem Voltar. */
export function PlanoGov({ s, embutido }: { s: CasoStore; embutido?: boolean }) {
  const p = planoGovernanca(s), faltam = faltamDe(s);
  return <div className="pc-gov-plano">
    {embutido ? <h2 id="plano-governanca">{p.titulo}</h2> : <><h1>{p.titulo}</h1><p className="pc-lead">{[instituicaoV16(s), p.pais].filter(Boolean).join(' · ')}</p></>}
    <Alert kind="info" title={p.proxima}>{p.escopo}</Alert>
    {embutido ? null : <ResumoInvestimento s={s} />}
    <ResumoV16 s={s} frente="governanca" /><BotoesPDFV16 s={s} frente="governanca" />
    {!embutido && faltam.length ? <details className="pc-gov-card" open><summary>{t('Respostas que faltam')} ({faltam.length})</summary><ul>{faltam.map(q => <li key={q.id}><a href={href.pergunta(q.capitulo, q.id)}>{tituloTelaGov(q.id)}</a></li>)}</ul></details> : null}
    {p.blocos.map((b, i) => <section className="pc-gov-card" key={i}><h2>{b.titulo}</h2><dl className="pc-gov-dados">{b.linhas.map((l, j) => <div key={j}><dt>{l.rotulo}</dt><dd>{l.valor}</dd></div>)}</dl></section>)}
    {embutido ? null : <p><Button variant="secondary" href={href.pergunta(3, TELA_ADICIONAIS_GOV)}>{t('Voltar')}</Button></p>}
  </div>;
}
/** v022.1: plano de Educando sobre a IA (prioridade única). `embutido` = seção do plano combinado. */
export function PlanoLit({ s, embutido }: { s: CasoStore; embutido?: boolean }) {
  const faltam = faltamDe(s);
  return <div className="pc-gov-plano">
    {embutido ? <h2 id="plano-letramento">{t('Educando sobre a IA')}</h2> : <><h1>{t('Educando sobre a IA')}</h1><p className="pc-lead">{instituicaoV16(s)}</p></>}
    {embutido ? null : <ResumoInvestimento s={s} />}
    <ResumoV16 s={s} frente="letramento" />
    {!embutido && faltam.length ? <details className="pc-gov-card" open><summary>{t('Respostas que faltam')} ({faltam.length})</summary><ul>{faltam.map(q => <li key={q.id}><a href={href.pergunta(q.capitulo, q.id)}>{tituloTelaGov(q.id)}</a></li>)}</ul></details> : null}
    {embutido ? null : <p><Button variant="secondary" href={href.pergunta(3, TELA_ADICIONAIS_LIT)}>{t('Voltar')}</Button></p>}
  </div>;
}
/** v019: sobretítulo com o desafio da página (categorias de um desafio e opções de uma categoria). */
function sobretituloGov(id: string, ctx?: Record<string, any>): string | undefined {
  // v022.1 (14/12): com governança e letramento, cada tela de desafios diz de qual prioridade é
  if (id === TELA_DESAFIOS_LIT) return t('Educando sobre a IA');
  if (id === 'problemas' && ctx && percursoCombinado(ctx) && prioridadesNoCombinado(ctx).includes('sobre') && prioridadesNoCombinado(ctx).includes('governar')) return t('Governando a IA na educação');
  const d = desafioDaTelaCategorias(id) || categoriaGov(id)?.desafio || desafioDaTelaCategoriasLit(id) || categoriaLit(id)?.desafio;
  const x = d ? [...DESAFIOS_GOV_V016, ...DESAFIOS_LIT_V023].find((y: any) => y.id === d) : undefined;
  return x ? t(x.t) : undefined;
}
/** v018: títulos das telas compartilhadas como no fluxo da governança da v017. */
const TITULOS_V017: Record<string, string> = { problemas: 'Quais desafios você quer enfrentar?', [TELA_DESAFIOS_LIT]: 'Quais desafios você quer enfrentar?', [TELA_FASES_LIT]: 'Fases do ciclo', [TELA_ADICIONAIS_LIT]: 'Custos adicionais' };
/** Título de uma tela da governança; a página de uma categoria leva o número e o nome da categoria. */
function tituloTelaGov(id: string): string {
  // v019: página das categorias de um desafio (o nome do desafio vai no sobretítulo)
  if (desafioDaTelaCategorias(id) || desafioDaTelaCategoriasLit(id)) return t('Quais custos você quer incluir?');
  const c = categoriaGov(id) || categoriaLit(id);
  return c ? c.n + ' ' + t(c.nome) : t(TITULOS_V017[id] || TITULO_TELA[id] || CURTO[id] || id);
}
// Links e posições antigas são remapeados; as respostas antigas continuam guardadas no caso.
export function Governanca({ rota }: { rota: Rota }) {
 const s=useCaso(),[tentou,setTentou]=useState(false),n:Capitulo=rota.tipo==='abertura'||rota.tipo==='pergunta'||rota.tipo==='sintese'?rota.n:3;
 const lista=telasDoCapitulo(n,s),qs=telasAtivas(s),ativa=rota.tipo==='pergunta'?lista.find(q=>q.id===rota.tela):undefined,legada=rota.tipo==='pergunta'?telaGovernancaLegada(rota.tela):null;
 // v018: a antiga página única de opções ('gov-opcoes') vai para a página da primeira categoria escolhida
 const resolve=(x?:string)=>x==='gov-opcoes'?entradaOpcoesGov(s):x==='gov-categorias'?entradaCategoriasGov(s):x;
 const alvo=legada?qs.find(q=>q.id===resolve(legada.id)):rota.tipo==='pergunta'?qs.find(q=>q.id===resolve(TELAS_FORA_DO_FLUXO[rota.tela])):undefined;
 // v022.1: a tela existe no fluxo, mas noutro capítulo (as opções passaram do capítulo 3 para o 2): vai para o certo
 const outroCap=rota.tipo==='pergunta'?qs.find(q=>q.id===rota.tela):undefined;
 const remap=rota.tipo==='plano'?null:rota.tipo==='refinar'?(somenteLetramento(s.ctx)?href.plano():href.pergunta(3,entradaOpcoesGov(s))):rota.tipo==='abertura'?entradaEtapa(s,n):rota.tipo==='sintese'?n<4?entradaEtapa(s,(n+1) as Capitulo):href.plano():!ativa?(outroCap?href.pergunta(outroCap.capitulo,outroCap.id):alvo?href.pergunta(alvo.capitulo,alvo.id):entradaEtapa(s,n)):null;
 usePadroes('governanca',rota.tipo==='pergunta'&&rota.tela.startsWith('gov-'));
 usePadroes('letramento',rota.tipo==='pergunta'&&rota.tela.startsWith('lit-'));
 useEffect(()=>{if(remap)window.location.replace(remap);},[remap]);if(remap)return null;
 // v022.1: #/plano = Summary do Figma; #/plano/detalhe = o plano de antes
 if(rota.tipo==='plano'&&rota.pagina.startsWith('relatorio-'))return <PaginaRelatorio versao={rota.pagina.slice(10) as VersaoRelatorio}/>;
 if(rota.tipo==='plano')return <Shell plano={false}>{rota.pagina==='detalhe'?<DetalheTopo>{somenteLetramento(s.ctx)?<PlanoLit s={s}/>:<PlanoGov s={s}/>}</DetalheTopo>:<PaginaDecisao/>}</Shell>;
 if(!ativa)return null;
 const id=ativa.id,info=infoCapitulo(n,s),dest=vizinhos(s,id),falta=!TELAS_OPCIONAIS.includes(id)&&!telaRespondida(s,ativa),pendencias=pendenciasGov(s,id);
 const focar=(p:string)=>focarPendencia('gov-'+p.replace(/[^a-zA-Z0-9_-]/g,'-'));
 // v022.1 (Modelo 7, AJ-06): na governança, depois dos custos adicionais o percurso segue para as etapas 4 a 7 do relatório
 const proxima=id===TELA_ADICIONAIS_GOV&&String(dest.proxima||'').startsWith('#/plano')?'#/m7/entregas':dest.proxima;
 const avancar=()=>{if(!falta){ir(proxima);return;}setTentou(true);requestAnimationFrame(()=>pendencias.length?focar(pendencias[0].caminho):focarPendencia('gov-validacao'));};
 return <Shell pos={{capitulo:n,tela:id}} contexto={t(info.titulo)}><div className="pc-pergunta" data-tela={id}><QuestionFrame title={tituloTelaGov(id)} kicker={sobretituloGov(id,s.ctx)} 
 actions={<AcoesPercurso anterior={dest.anterior} avancar={avancar}/>}>
 {tentou&&falta?<div id="gov-validacao" className="pc-lit-validacao" role="alert" tabIndex={-1}><b>{t('Complete as respostas indicadas ou marque as informações a levantar.')}</b><ul>{pendencias.slice(0,3).map(p=><li key={p.caminho}><a href="#gov-validacao" onClick={e=>{e.preventDefault();focar(p.caminho);}}>{t(p.label)}</a></li>)}{!pendencias.length?<li>{t(id==='problemas'||id===TELA_DESAFIOS_LIT?'Selecione os desafios do plano e informe os totais da rede.':id==='local'?'Escolha o país para avançar.':'Selecione ao menos uma prioridade.')}</li>:null}</ul>{pendencias.length>3?<details><summary>{t('Ver outras {n} pendências',{n:pendencias.length-3})}</summary><ul>{pendencias.slice(3).map(p=><li key={p.caminho}><a href="#gov-validacao" onClick={e=>{e.preventDefault();focar(p.caminho);}}>{t(p.label)}</a></li>)}</ul></details>:null}</div>:null}
 <div className="pc-lit-campos"><ValidacaoCampos.Provider value={tentou}><ControlesGov s={s} id={id} tentou={tentou}/></ValidacaoCampos.Provider></div></QuestionFrame></div></Shell>;
}
