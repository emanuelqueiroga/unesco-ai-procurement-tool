// v022.1 (Summary do Figma, nó 186-369): os dados do resumo executivo de cada plano, numa forma comum aos quatro
// percursos (governança, Educando sobre a IA, Educando com e sem IA e o plano combinado). Nada aqui calcula custo:
// tudo vem dos motores (orcamentoV16, orcamentoEducacao) e só é reorganizado para a página.
import type { Estado14 } from '../store/tipos';
import { t } from './textos';
import { LOC } from '../domain';
import { orcamentoV16, totalConhecido, riscosV16 } from './orcamentoV016';
import { fontesDasContas, type LinhaOpcao, type FonteConta } from './custosV017';
import { premioEspecialista } from './equipesGov';
import { fatorEncargos } from './encargosPais';
import { estudantesLit, professoresPais, escolasLit, PARAM_LIT, valorParametroLit } from './letramentoV23';
import { orcamentoEducacao, CATEGORIAS_ED, OPCOES_ED, DESAFIOS_ED, publico, lerEd, type Alternativa, type ResultadoEd } from './educacaoV20';
import type { FrenteEstimativa } from './estimativasOrcamento';

type Estado = Pick<Estado14, 'ctx' | 'moeda'> & Partial<Estado14>;
export interface Valores { k: number; x: number; u: number; total: number }
export interface Comp { rotulo: string; valor?: string }
export interface LinhaSum {
  id: string; nome: string;
  /** informado, estimado (referência) ou ainda sem valor */
  status: 'informado' | 'referencia' | 'falta';
  naoAplica?: boolean;
  /** equipe da opção: pessoas, FTE e meses (só nas categorias de equipe) */
  equipe?: { pessoas: number; fte: number; meses: number | null };
  comps: Comp[];
  v: Valores | null;
  /** educação: a alternativa sem IA (v é a com IA); null = a opção não existe nessa alternativa */
  vSem?: Valores | null;
}
export interface TabelaSum { id: string; n: string; nome: string; layout: 'equipe' | 'comps'; linhas: LinhaSum[]; tot: Valores; totSem?: Valores; faltam: number }
export interface BaseSum { titulo: string; itens: { rotulo: string; valor: string }[]; nota?: string }
export interface BlocoSum { id: string; titulo?: string; subtitulo?: string; tabelas: TabelaSum[]; base?: BaseSum; baseAntes?: boolean }
export interface AltSum { informado: number; estimado: number; total: number; tipos: Valores; desembolso: number }
/** teste com leigos: o que mais pesa no custo (e, na educação, o que explica a diferença entre com IA e sem IA) */
export interface Destaque { nome: string; onde: string; valor: number; pct: number }
export interface LinhaDesafio { id: string; nome: string; com: number; sem: number }
export interface Summary {
  frente: FrenteEstimativa; titulo: string; meses: number; moeda: string; educacao: boolean;
  maiores: Destaque[]; diferencas?: Destaque[]; porDesafio?: LinhaDesafio[];
  /** com IA (ou a única alternativa) */
  com: AltSum; sem?: AltSum;
  faltam: number;
  blocos: BlocoSum[]; adicionais: TabelaSum | null;
  riscos: string[]; fontes: FonteConta[]; notaFontes: string[]; pdf: boolean;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
export const somaValores = (vs: (Valores | null | undefined)[]): Valores => {
  const o = { k: 0, x: 0, u: 0, total: 0 };
  for (const v of vs) if (v) { o.k += v.k; o.x += v.x; o.u += v.u; o.total += v.total; }
  return { k: r2(o.k), x: r2(o.x), u: r2(o.u), total: r2(o.total) };
};
const nf = (v: number, max = 2) => new Intl.NumberFormat(String(LOC()), { maximumFractionDigits: max }).format(v);
/** "(OpEx)", "(CapEx)", "(uso)", "(Custo de utilidades)" saem do rótulo: as colunas já dizem o tipo. */
const semClasse = (r: string) => r.replace(/\s*\((CapEx|OpEx|uso|use|usage|uso medido|Custo de utilidades|Utility cost|Utilidades|utilities)\)\s*$/i, '').trim();
// partes que descrevem a base de custeio (salários, encargos, prêmio, duração), não o que se compra; o motor já as
// traduz, então a comparação usa o começo do texto no português e no idioma corrente
const PARTES_FORA = ['Salário mensal: {perfil}', 'Salário mensal sem dado do país', 'Meses de trabalho', 'Duração do plano', 'Preços de referência', 'Encargos do país', 'Prêmio de especialista'];
const prefixos = (p: string) => [p.split('{')[0], t(p).split('{')[0]].filter(Boolean);
const fora = (r: string) => PARTES_FORA.some(p => prefixos(p).some(x => r.startsWith(x)));
const ehEquipeRef = (r: string) => prefixos('Equipe de referência').some(x => r.startsWith(x));

/** Pessoas, FTE e meses da equipe de uma linha (papéis com pessoas). */
function equipeDa(l: LinhaOpcao): { pessoas: number; fte: number; meses: number | null } | undefined {
  const time = (l.time || []).filter(p => (p.qtd || 0) > 0);
  if (!time.length) return undefined;
  const pessoas = time.reduce((n, p) => n + (p.qtd || 0), 0), fte = r2(time.reduce((n, p) => n + (p.qtd || 0) * (p.dedicacao || 0), 0));
  const mesesPapel = time.map(p => p.meses).filter((m): m is number => typeof m === 'number' && m > 0);
  // a duração da opção (a da equipe de referência); sem ela, o maior prazo dos papéis (opções que duram o plano todo)
  const meses = typeof l.esforco?.meses === 'number' && l.esforco.meses > 0 ? l.esforco.meses : mesesPapel.length ? Math.max(...mesesPapel) : null;
  return { pessoas, fte, meses };
}
const textoEquipe = (e: { pessoas: number; fte: number; meses: number | null }) => e.meses
  ? t('{p} pessoas · {f} FTE × {m} meses', { p: nf(e.pessoas), f: nf(e.fte), m: nf(e.meses) })
  : t('{p} pessoas · {f} FTE', { p: nf(e.pessoas), f: nf(e.fte) });

/** Componentes de uma linha: as partes da conta que dizem o que se compra (sem salários e papéis, que a equipe resume). */
function compsDa(l: LinhaOpcao, equipe: ReturnType<typeof equipeDa>): { comps: Comp[]; extras: number } {
  const papeis = new Set((l.time || []).map(p => p.papel).filter(Boolean).flatMap(p => [p, t(p)]));
  const partes = (l.conta?.partes || []).filter(p => !fora(p.rotulo) && !papeis.has(p.rotulo));
  const comps: Comp[] = [];
  let extras = 0;
  for (const p of partes) {
    if (ehEquipeRef(p.rotulo)) { comps.push({ rotulo: t('Equipe'), valor: p.valor }); continue; }
    if (!p.valor) continue;
    comps.push({ rotulo: semClasse(p.rotulo), valor: p.valor }); extras++;
  }
  // equipe sem parte própria (normas, comitês, dependência de fornecedores): a linha diz o tamanho da equipe
  if (equipe && !comps.some(c => c.rotulo === t('Equipe'))) comps.unshift({ rotulo: t('Equipe'), valor: textoEquipe(equipe) });
  return { comps, extras };
}
const valoresDa = (l: LinhaOpcao): Valores | null => l.status === 'falta' || l.total === null ? null
  : { k: r2(l.capex || 0), u: r2(l.uso || 0), x: r2(l.opex ?? ((l.total || 0) - (l.capex || 0) - (l.uso || 0))), total: r2(l.total) };

/** Linha dos custos adicionais (viagens, overhead, taxa, formação): percentual sobre a base, ou "não se aplica". */
function linhaAdicional(l: LinhaOpcao): LinhaSum {
  const v = valoresDa(l);
  if (l.naoAplica) return { id: l.chave, nome: t(l.rotulo), status: l.status, naoAplica: true, comps: [{ rotulo: t('Não se aplica') }], v };
  const partes = l.conta?.partes || [];
  const ehPct = (r: string) => r === 'Percentual' || r === t('Percentual');
  const base = partes.find(p => !ehPct(p.rotulo)), pct = partes.find(p => ehPct(p.rotulo));
  const grau = (pct?.texto.match(/(?:grau|grade|grado|degré|niveau) ([ABC])/i) || [])[1];
  const comps: Comp[] = [];
  if (pct && base) comps.push({ rotulo: t('{p} de {base}', { p: pct.valor, base: t(base.rotulo).toLocaleLowerCase(String(LOC())) }) }, { rotulo: t('Base de custo'), valor: base.valor });
  if (grau) comps.push({ rotulo: t('Referência'), valor: t('grau {g}', { g: grau }) });
  if (l.status === 'falta') comps.push({ rotulo: t('Valor ainda não informado') });
  return { id: l.chave, nome: t(l.rotulo), status: l.status, comps, v };
}

/** As três linhas que mais pesam no total (sem os custos adicionais, que são percentuais sobre as outras). */
export function maioresDe(blocos: BlocoSum[], total: number, n = 3): Destaque[] {
  const ls = blocos.flatMap(b => b.tabelas.flatMap(tb => tb.linhas.filter(l => l.v && l.v.total > 0).map(l => ({ nome: l.nome, onde: [b.titulo, (tb.n ? tb.n + ' ' : '') + tb.nome].filter(Boolean).join(' · '), valor: l.v!.total }))));
  return ls.sort((a, b) => b.valor - a.valor).slice(0, n).map(x => ({ ...x, pct: total > 0 ? x.valor / total : 0 }));
}
const altDe = (o: ReturnType<typeof orcamentoV16>): AltSum => {
  const total = totalConhecido(o);
  return { informado: o.informado, estimado: o.estimado, total, tipos: { k: o.capex, x: r2(total - o.capex - o.uso), u: o.uso, total }, desembolso: r2(total - (o.existentes || 0)) };
};

/** Governança e Educando sobre a IA (mesmo motor). */
export function summaryFrente(s: Estado, frente: 'governanca' | 'letramento'): Summary {
  const o = orcamentoV16(s as any, frente), meses = o.fases.reduce((n, f) => n + f.meses, 0);
  const tabelas: TabelaSum[] = [];
  let adicionais: TabelaSum | null = null;
  for (const i of o.itens) {
    if (!i.linhas.length) continue;   // 1.1 do letramento: só a escala, sem custo próprio
    if (!i.n) {
      const linhas = i.linhas.map(linhaAdicional);
      adicionais = { id: i.id, n: '', nome: i.nome, layout: 'comps', linhas, tot: somaValores(linhas.map(l => l.v)), faltam: linhas.filter(l => l.status === 'falta').length };
      continue;
    }
    const pre = i.linhas.map(l => { const eq = equipeDa(l), c = compsDa(l, eq); return { l, eq, ...c }; });
    // como no desenho: categorias só de equipes com duração (normas, diretrizes, sandboxes) mostram pessoas, FTE e meses
    const equipe = frente === 'governanca' && pre.every(p => (p.l.tipo === 'time' || p.l.tipo === 'trabalho') && p.eq && p.extras === 0);
    const linhas: LinhaSum[] = pre.map(({ l, eq, comps }) => ({ id: l.chave, nome: t(l.rotulo), status: l.status, naoAplica: l.naoAplica, equipe: equipe ? eq : undefined, comps: equipe ? [] : comps, v: valoresDa(l) }));
    tabelas.push({ id: i.id, n: i.n, nome: i.nome, layout: equipe ? 'equipe' : 'comps', linhas, tot: somaValores(linhas.map(l => l.v)), faltam: linhas.filter(l => l.status === 'falta').length });
  }
  // um bloco por desafio (primeiro número da categoria), com a base de custeio depois das categorias de equipe
  const blocos: BlocoSum[] = [];
  const iso = (s as any).caso?.pais as string | undefined;
  for (const tb of tabelas) {
    const d = tb.n.split('.')[0];
    let b = blocos.find(x => x.id === d);
    if (!b) { b = { id: d, tabelas: [] }; blocos.push(b); }
    b.tabelas.push(tb);
  }
  if (frente === 'governanca') for (const b of blocos) if (b.tabelas.some(x => x.layout === 'equipe')) {
    const linhasEq = o.itens.filter(i => i.n.split('.')[0] === b.id).flatMap(i => i.linhas);
    b.base = { titulo: t('Base de custeio · vale para todas as opções do desafio {n}', { n: b.id }), itens: [
      { rotulo: t('Custo mensal de cada perfil'), valor: linhasEq.some(l => l.refPais) ? t('Salário do país (ILOSTAT)') : t('Valor informado') },
      { rotulo: t('Prêmio de especialista'), valor: nf(premioEspecialista(s as any).pct) + '%' },
      { rotulo: t('Encargos do país'), valor: '× ' + nf(fatorEncargos(iso), 2) },
      { rotulo: t('Equipe de referência'), valor: linhasEq.some(l => l.esforcoC) ? t('grau {g}', { g: 'C' }) : t('Ajustada no caso') },
    ], nota: t('FTE = equivalente em tempo integral. A duração está em meses.') };
  }
  if (frente === 'letramento' && blocos.length) {
    const pr = professoresPais(s as any), es = estudantesLit(s as any), esc = escolasLit(s as any);
    const prof = valorParametroLit(s as any, PARAM_LIT.professores), cursos = valorParametroLit(s as any, PARAM_LIT.cursos), horas = valorParametroLit(s as any, PARAM_LIT.horas);
    blocos[0].baseAntes = true;
    blocos[0].base = { titulo: t('Escala do plano · vale para todas as opções'), itens: [
      { rotulo: t('Professores a formar'), valor: nf(prof.v ?? pr.v, 0) },
      { rotulo: t('Estudantes'), valor: nf(es.v, 0) },
      { rotulo: t('Escolas'), valor: nf(esc.v, 0) },
      { rotulo: t('Cursos por professor × horas'), valor: nf(cursos.v ?? 1) + ' × ' + nf(horas.v ?? 30) + ' h' },
    ], nota: [prof.informado ? '' : t('Professores: {o}', { o: t(pr.origem) }), t('Estudantes: {o}', { o: t(es.origem) }), t('Escolas: {o}', { o: t(esc.origem) })].filter(Boolean).join(' · ') };
  }
  const todas = o.itens.flatMap(i => i.linhas);
  const notaFontes = todas.some(l => l.esforcoC) ? [t('Equipes de referência (papéis, pessoas, dedicação e meses): estimativas da ferramenta (grau C), que podem variar conforme o contexto.')] : [];
  const com = altDe(o);
  return { frente, titulo: frente === 'governanca' ? t('Plano de governança da IA na educação') : t('Plano de letramento em IA'), meses, moeda: o.moeda, educacao: false,
    maiores: maioresDe(blocos, com.total), com, faltam: o.faltam, blocos, adicionais, riscos: riscosV16(frente, o), fontes: fontesDasContas(todas), notaFontes, pdf: frente === 'governanca' };
}

// ------------------------------------------------------------------ Educando com e sem IA
/** Educação: com IA e sem IA lado a lado, um bloco por desafio, uma tabela por categoria. */
export function summaryEducacao(s: Estado, r: ResultadoEd = orcamentoEducacao(s as any)): Summary {
  const e: any = lerEd(s as any), moeda = r.moeda, f = (v: number) => new Intl.NumberFormat(String(LOC()), { style: 'currency', currency: moeda }).format(v);
  // o que a pessoa mudou (quantidades, preços, papéis ou linhas acrescentadas) conta como informado
  const mudou = (d: string, id: string) => { const x: any = e.linhas?.[d]?.[id]; return !!(x && (x.unit !== undefined || x.p || x.papeis || x.on === true)) || !!(e.extras?.[d]?.[id] || []).length; };
  const informado: Record<Alternativa, number> = { com: 0, sem: 0 };
  const blocos: BlocoSum[] = [];
  for (const d of r.desafios) {
    const dc = r.porDesafio[d], tabelas: TabelaSum[] = [];
    for (const c of CATEGORIAS_ED) {
      const ops = dc.opcoes.filter(o => OPCOES_ED[o.op]?.cat === c.id);
      if (!ops.length) continue;
      const linhas: LinhaSum[] = ops.map(o => {
        const so = OPCOES_ED[o.op].so;
        const v = (a: Alternativa): Valores | null => so && so !== a ? null : { k: r2(o[a].k), x: r2(o[a].x), u: r2(o[a].u), total: r2(o[a].total) };
        const ligados = o.comps.filter(cp => cp.on && !cp.def.informativo && !(so && so !== cp.alt));
        for (const cp of ligados) if (mudou(d, cp.def.id)) informado[cp.alt] += cp.total;
        const porDef = new Map<string, { nome: string; com?: number; sem?: number }>();
        for (const cp of ligados) { const x = porDef.get(cp.def.id) || { nome: t(cp.def.nome) }; x[cp.alt] = (x[cp.alt] || 0) + cp.total; porDef.set(cp.def.id, x); }
        const comps: Comp[] = [...porDef.values()].map(x => x.com !== undefined && x.sem !== undefined
          ? (Math.abs(x.com - x.sem) < 0.01 ? { rotulo: x.nome, valor: f(x.com) + ' · ' + t('nas duas') } : { rotulo: x.nome, valor: t('com IA {a} · sem IA {b}', { a: f(x.com), b: f(x.sem) }) })
          : { rotulo: x.nome, valor: f((x.com ?? x.sem) as number) + ' · ' + (x.com !== undefined ? t('só com IA') : t('só sem IA')) });
        return { id: o.op, nome: t(OPCOES_ED[o.op].nome), status: 'referencia' as const, comps, v: v('com'), vSem: v('sem') };
      });
      tabelas.push({ id: d + '-' + c.id, n: c.n, nome: t(c.nome), layout: 'comps', linhas, tot: somaValores(linhas.map(l => l.v)), totSem: somaValores(linhas.map(l => l.vSem)), faltam: 0 });
    }
    const p = publico(s as any, d);
    const amb: Record<string, string> = { escolas: 'Escolas', centros: 'Centros comunitários', profissional: 'Instituições de educação profissional', casa: 'Ensino em casa' };
    const mod: Record<string, string> = { presencial: 'Presencial', hibrida: 'Híbrida', online: 'Online', offline: 'Offline' };
    const pct = (v: number) => nf(v, 1) + '%';
    blocos.push({ id: d, titulo: t(DESAFIOS_ED.find(x => x.id === d)?.nome || d), subtitulo: t('Com IA {a} · sem IA {b}', { a: f(r.com.porDesafio[d] || 0), b: f(r.sem.porDesafio[d] || 0) }), tabelas,
      base: { titulo: t('Público e ambiente · vale para todas as opções deste desafio'), itens: [
        { rotulo: t('Estudantes'), valor: nf(p.estudantes, 0) }, { rotulo: t('Professores'), valor: nf(p.professores, 0) },
        { rotulo: t('Locais'), valor: nf(p.escolas, 0) }, { rotulo: t('Ambiente e modalidade'), valor: t(amb[p.ambiente] || p.ambiente) + ' · ' + t(mod[p.modalidade] || p.modalidade) },
        { rotulo: t('Línguas'), valor: nf(p.linguas, 0) }, { rotulo: t('Locais sem energia · sem internet'), valor: pct(p.semEnergia) + ' · ' + pct(p.semInternet) },
        { rotulo: t('Estudantes com dispositivo'), valor: pct(p.dispositivos) }, { rotulo: t('Estudantes com deficiência'), valor: pct(p.deficiencia) },
      ], nota: t('Valores sugeridos pelos dados do país (UIS, UIT, UNICEF, Banco Mundial) ou informados no caso.') } });
  }
  const ad = (nome: string, pct: number, base: string, a: number, b: number): LinhaSum => ({ id: nome, nome: t(nome), status: 'referencia', comps: [{ rotulo: t('{p} de {base}', { p: nf(pct) + '%', base: t(base) }) }],
    v: { k: 0, x: a, u: 0, total: a }, vSem: { k: 0, x: b, u: 0, total: b } });
  const linhasAd = [ad('Viagens e atividades presenciais', e.pV ?? 25, 'trabalho de pessoas', r.com.V, r.sem.V), ad('Overhead (custos indiretos)', e.pO ?? 15, 'trabalho e viagens', r.com.O, r.sem.O), ad('Taxa administrativa', e.pT ?? 7, 'custo direto e viagens', r.com.T, r.sem.T)];
  const adicionais: TabelaSum = { id: 'adicionais', n: '', nome: t('Viagens, overhead e taxa administrativa'), layout: 'comps', linhas: linhasAd, tot: somaValores(linhasAd.map(l => l.v)), totSem: somaValores(linhasAd.map(l => l.vSem)), faltam: 0 };
  const alt = (a: Alternativa): AltSum => { const x = r[a]; const inf = r2(Math.min(informado[a], x.total)); return { informado: inf, estimado: r2(x.total - inf), total: x.total, tipos: { k: x.k, x: x.x, u: x.u, total: x.total }, desembolso: x.desembolso }; };
  // o que explica a diferença: soma, por opção, de (com IA − sem IA) em todos os desafios
  const dif = new Map<string, { nome: string; onde: string; valor: number }>();
  for (const b of blocos) for (const tb of b.tabelas) for (const l of tb.linhas) {
    const x = dif.get(l.id) || { nome: l.nome, onde: tb.n + ' ' + tb.nome, valor: 0 };
    x.valor += (l.v?.total || 0) - (l.vSem?.total || 0); dif.set(l.id, x);
  }
  const difTotal = r.com.total - r.sem.total;
  const diferencas = [...dif.values()].filter(x => Math.sign(x.valor) === Math.sign(difTotal) && Math.abs(x.valor) > 0.5).sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)).slice(0, 3)
    .map(x => ({ ...x, pct: difTotal ? x.valor / difTotal : 0 }));
  const porDesafio = r.desafios.map(d => ({ id: d, nome: t(DESAFIOS_ED.find(x => x.id === d)?.nome || d), com: r.com.porDesafio[d] || 0, sem: r.sem.porDesafio[d] || 0 }));
  return { frente: 'educacao', titulo: t('Plano de educação com e sem IA'), meses: r.meses, moeda, educacao: true, com: alt('com'), sem: alt('sem'), faltam: 0, blocos, adicionais,
    maiores: maioresDe(blocos, r.com.total), diferencas, porDesafio,
    riscos: [t('CapEx: obsolescência; dispositivos e servidores precisam de reposição ao fim da vida útil.'), t('OpEx: subutilização; licenças, conteúdos e equipes pagos e pouco usados.'),
      t('Custo de utilidades: volatilidade do orçamento; o consumo medido de IA, computação, energia e banda varia com o uso.'), t('Comprar só hardware raramente melhora a aprendizagem; software adaptativo é promissor quando os equipamentos já existem (GEEAP, 2023).'),
      ...riscosV16('educacao', { estimados: 0, faltam: 0 } as any)],
    fontes: [], notaFontes: [t('Condições de partida, professores por estudante, eletricidade, internet, dados móveis, energia solar e salários vêm de dados do país (UIS, Banco Mundial, UIT, UNICEF, ILOSTAT), com fonte e grau em cada linha. Os demais preços ainda são referências da ferramenta (grau C), ajustadas ao nível de preços do país quando são serviços locais.')], pdf: false };
}
