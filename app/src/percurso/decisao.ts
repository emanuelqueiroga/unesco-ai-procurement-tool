// v022.1: resumo para quem decide (Storytelling with Data), na página do plano da governança, de Educando sobre a IA e
// das duas juntas. Só reorganiza o que o motor calcula (orcamentoV16) e recalcula o plano mudando uma premissa por vez
// (ajustes.ts): o preço do maior item (±20%), a taxa administrativa (como se o próprio órgão executasse) e os salários
// (±10%). As condições e as ações saem de regras fixas sobre o plano, sem texto livre.
import { t } from './textos';
import { orcamentoV16, totalConhecido, mesesV16, duracaoGov, raizOrcamento } from './orcamentoV016';
import { ID_ADICIONAIS, PERGUNTAS_ADICIONAIS, ADICIONAIS, naoSeAplica } from './adicionaisGov';
import { comAjustes } from './ajustes';
import type { Estado14 } from '../store/tipos';
import type { FrenteEstimativa } from './estimativasOrcamento';

type Estado = Estado14 & { moeda?: { cod: string } };
export type FrenteDecisao = 'governanca' | 'letramento';
export interface Parte { rotulo: string; valor: number; destaque?: boolean }
export interface LinhaTornado { id: 'maior' | 'taxa' | 'salarios'; rotulo: string; baixo: number; alto: number; destaque?: boolean }
export interface Premissa { rotulo: string; hoje: string; status: string; alerta: boolean }
export interface Condicao { titulo: string; texto: string; quando: string; protege: number | null }
export interface Acao { texto: string; quando: string; efeito: string; alta: boolean }
export interface Decisao {
  frentes: FrenteDecisao[]; moeda: string; meses: number;
  total: number; capex: number; opex: number; uso: number; faltam: number;
  /** parte do total que é de pessoal que a rede já paga (fora do orçamento a pedir) */
  existentes: number;
  /** a opção mais cara do plano */
  maior: { nome: string; onde: string; valor: number; pct: number; estimado: boolean; mensal: number; frente: FrenteDecisao; /** v022.1 (AJ-05): custo montado com salários e equipe de referência, não preço de produto */ salarios?: boolean } | null;
  partes: Parte[];
  /** parte do total que é operação e custo de utilidades, e quanto isso dá por mês */
  recorrentePct: number; mensal: number;
  taxa: { valor: number; pct: number; decidida: boolean; rota: string };
  tornado: LinhaTornado[];
  premissas: Premissa[]; condicoes: Condicao[]; acoes: Acao[];
}

/** Nome no meio da frase: minúscula inicial quando a segunda letra já é minúscula (não mexe em siglas). */
export const noMeio = (x: string) => /^\p{Lu}\p{Ll}/u.test(x) ? x.charAt(0).toLocaleLowerCase() + x.slice(1) : x;
const c2 = (v: number) => Math.round(v * 100) / 100;
const conhecidas = (o: ReturnType<typeof orcamentoV16>) => o.itens.filter(i => i.id !== ID_ADICIONAIS).flatMap(i => i.linhas.filter(l => l.status !== 'falta' && l.total !== null).map(l => ({ i, l })));
const adicional = (o: ReturnType<typeof orcamentoV16>, chave: string) => o.itens.find(i => i.id === ID_ADICIONAIS)?.linhas.find(l => l.chave === chave)?.total || 0;

export function frentesDecisao(ctx: { prioridades?: string[] }): FrenteDecisao[] {
  const p = ctx.prioridades || [], f: FrenteDecisao[] = [];
  if (p.includes('governar')) f.push('governanca');
  if (p.includes('sobre')) f.push('letramento');
  return f;
}
/** O resumo para quem decide vale quando o plano tem só governança e/ou Educando sobre a IA. */
export const temDecisao = (ctx: { prioridades?: string[] }) => { const p = ctx.prioridades || []; return p.length > 0 && !p.includes('com') && frentesDecisao(ctx).length > 0; };

const totalDe = (s: Estado, fs: FrenteDecisao[]) => c2(fs.reduce((n, f) => n + totalConhecido(orcamentoV16(s, f)), 0));

export function decisaoDe(s: Estado, fs: FrenteDecisao[]): Decisao {
  const os = fs.map(f => ({ f, o: orcamentoV16(s, f) }));
  const moeda = os[0]?.o.moeda || 'USD';
  const meses = Math.max(1, ...fs.map(f => f === 'governanca' ? duracaoGov(s) : mesesV16(s, f) || 0));
  const total = c2(os.reduce((n, x) => n + totalConhecido(x.o), 0));
  const capex = c2(os.reduce((n, x) => n + x.o.capex, 0)), opex = c2(os.reduce((n, x) => n + x.o.opex, 0)), uso = c2(os.reduce((n, x) => n + x.o.uso, 0));
  const faltam = os.reduce((n, x) => n + x.o.faltam, 0);
  const nomeFrente = (f: FrenteDecisao) => fs.length > 1 ? t(f === 'governanca' ? 'Governança' : 'Educando sobre a IA') + ' · ' : '';

  // a opção mais cara
  const todas = os.flatMap(x => conhecidas(x.o).map(y => ({ ...y, f: x.f })));
  const top = todas.slice().sort((a, b) => (b.l.total as number) - (a.l.total as number))[0];
  const maior = top ? { nome: t(top.l.rotulo), onde: nomeFrente(top.f) + (top.i.n ? top.i.n + ' ' : '') + top.i.nome, valor: top.l.total as number,
    pct: total > 0 ? (top.l.total as number) / total : 0, estimado: top.l.status === 'referencia', frente: top.f, salarios: top.l.tipo === 'time' || top.l.tipo === 'equipe',
    mensal: c2(((top.l.opex || 0) + (top.l.uso || 0)) / meses) } : null;

  // partes do plano: o maior item, cada desafio (sem ele), a taxa e viagens + overhead (+ formação)
  const porGrupo = new Map<string, number>();
  for (const y of todas) {
    if (top && y.l === top.l) continue;
    const g = nomeFrente(y.f) + (y.i.grupo || y.i.nome);
    porGrupo.set(g, (porGrupo.get(g) || 0) + (y.l.total as number));
  }
  const grupoTop = top ? nomeFrente(top.f) + (top.i.grupo || top.i.nome) : '';
  const partes: Parte[] = [];
  if (maior) partes.push({ rotulo: maior.nome, valor: maior.valor, destaque: true });
  for (const [g, v] of porGrupo) partes.push({ rotulo: g === grupoTop ? t('Outras opções de {g}', { g }) : g, valor: c2(v) });
  const taxaV = c2(os.reduce((n, x) => n + adicional(x.o, 'taxa'), 0));
  const formV = c2(os.reduce((n, x) => n + adicional(x.o, 'formacao'), 0));
  const viagensV = c2(os.reduce((n, x) => n + adicional(x.o, 'viagens') + adicional(x.o, 'overhead'), 0) + formV);
  if (taxaV > 0) partes.push({ rotulo: t('Taxa administrativa'), valor: taxaV });
  if (viagensV > 0) partes.push({ rotulo: formV > 0 ? t('Viagens, overhead e formação') : t('Viagens e overhead'), valor: viagensV });
  partes.sort((a, b) => b.valor - a.valor);

  // taxa: rota escolhida e se a pergunta foi respondida
  const salvo = (f: FrenteDecisao) => { const r: any = raizOrcamento(s, f); return (r && r.adicionais) || {}; };
  const sv: any = salvo(fs[0]), q = PERGUNTAS_ADICIONAIS.taxa;
  const executor = sv.executor || q.padrao, rota = t((q.opcoes.find(o => o[0] === executor) || q.opcoes[1])[1]);
  const pctTaxa = naoSeAplica('taxa', sv) ? 0 : typeof sv.taxa === 'number' ? sv.taxa : ADICIONAIS.find(a => a.chave === 'taxa')!.padrao;
  const taxa = { valor: taxaV, pct: pctTaxa, decidida: !!sv.executor, rota };

  // sensibilidade: recalcula o plano mudando uma premissa por vez
  const tornado: LinhaTornado[] = [];
  if (maior && top) {
    const lo = comAjustes({ linha: { frente: top.f, rotulo: top.l.rotulo, fator: 0.8 } }, () => totalDe(s, fs));
    const hi = comAjustes({ linha: { frente: top.f, rotulo: top.l.rotulo, fator: 1.2 } }, () => totalDe(s, fs));
    tornado.push({ id: 'maior', rotulo: t('Preço de {x} ±20%', { x: noMeio(maior.nome) }), baixo: c2(lo - total), alto: c2(hi - total) });
  }
  if (taxaV > 0) { const sem = comAjustes({ semTaxa: true }, () => totalDe(s, fs)); tornado.push({ id: 'taxa', rotulo: t('Taxa {p}% → 0%', { p: pctTaxa }), baixo: c2(sem - total), alto: 0 }); }
  { const lo = comAjustes({ salario: 0.9 }, () => totalDe(s, fs)), hi = comAjustes({ salario: 1.1 }, () => totalDe(s, fs));
    if (Math.abs(hi - lo) > 0.005) tornado.push({ id: 'salarios', rotulo: t('Salários ±10%'), baixo: c2(lo - total), alto: c2(hi - total) }); }
  tornado.sort((a, b) => (b.alto - b.baixo) - (a.alto - a.baixo));
  if (tornado[0]) tornado[0].destaque = true;

  // premissas a confirmar, na ordem do efeito
  const efeito = (id: string) => { const x = tornado.find(r => r.id === id); return x ? x.alto - x.baixo : 0; };
  const premissas: (Premissa & { ef: number })[] = [];
  if (maior) premissas.push({ rotulo: t('Preço de {x}', { x: noMeio(maior.nome) }), hoje: maior.estimado ? (maior.salarios ? t('Estimativa com salários do país e equipe de referência') : t('Preço de referência, igual para todos os países')) : t('Valor informado pela equipe'),
    status: maior.estimado ? (maior.salarios ? t('Validar a equipe') : t('Pedir cotação')) : t('Informado'), alerta: maior.estimado, ef: efeito('maior') });
  if (taxaV > 0 || sv.executor) premissas.push({ rotulo: t('Rota de contratação'), hoje: rota + (pctTaxa ? ' · ' + t('taxa de {p}%', { p: pctTaxa }) : ''),
    status: taxa.decidida ? t('Decidida') : t('A decidir'), alerta: !taxa.decidida, ef: efeito('taxa') });
  const equipesEst = todas.filter(y => y.l.status === 'referencia' && y.l.tipo === 'time');
  if (equipesEst.length) premissas.push({ rotulo: t('Tamanho das equipes'), hoje: t('Estimativa da ferramenta, confiança menor (grau C)'), status: t('A confirmar'), alerta: false, ef: efeito('salarios') });
  premissas.sort((a, b) => b.ef - a.ef);

  // condições antes de contratar
  const condicoes: Condicao[] = [];
  if (todas.some(y => y.l.status === 'referencia')) condicoes.push({ titulo: t('Preços reais em vez de preços de referência'), texto: t('Parte dos valores unitários são referências genéricas, iguais para todos os países. Confirme-os com orçamentos reais, começando pelo maior item.'),
    quando: t('Antes de aprovar'), protege: maior?.estimado ? maior.valor : null });
  if (fs.includes('governanca')) condicoes.push(
    { titulo: t('Um responsável pela proteção de dados e pela supervisão'), texto: t('Defina quem responde pela proteção de dados e pela supervisão antes de qualquer contratação.'), quando: t('Antes de qualquer contratação'), protege: null },
    { titulo: t('Cláusulas de saída e portabilidade'), texto: t('Preveja cláusulas de saída e portabilidade para não depender de um único fornecedor.'), quando: t('No contrato'), protege: maior && maior.frente === 'governanca' ? maior.valor : null });
  if (fs.includes('letramento')) condicoes.push(
    { titulo: t('Horas de formação na carga horária'), texto: t('Garanta horas de formação dentro da carga horária dos professores.'), quando: t('Antes de começar a formação'), protege: null },
    { titulo: t('Materiais acessíveis'), texto: t('Use materiais acessíveis, adequados à idade e em linguagem simples.'), quando: t('Ao contratar os materiais'), protege: null });

  // ações, em ordem
  const acoes: Acao[] = [];
  if (faltam) acoes.push({ texto: faltam === 1 ? t('Dê valor ao item que ainda não tem') : t('Dê valor aos {n} itens que ainda não têm', { n: faltam }), quando: t('Antes de aprovar'), efeito: 'faltam', alta: true });
  if (maior?.estimado) acoes.push({ texto: t('Peça uma cotação para {x}', { x: noMeio(maior.nome) }), quando: t('Antes de aprovar'), efeito: 'maior', alta: true });
  if (taxaV > 0 && !taxa.decidida) acoes.push({ texto: t('Escolha a rota de contratação'), quando: t('Antes de aprovar'), efeito: 'taxa', alta: true });
  if (equipesEst.length) acoes.push({ texto: t('Confirme o tamanho das equipes de referência'), quando: t('Antes de aprovar'), efeito: 'equipes', alta: false });
  if (fs.includes('governanca')) acoes.push(
    { texto: t('Nomeie o responsável pela proteção de dados'), quando: t('Antes de contratar'), efeito: 'necessario', alta: true },
    { texto: t('Inclua cláusulas de saída e portabilidade'), quando: t('Antes de contratar'), efeito: maior?.frente === 'governanca' ? 'portavel' : 'necessario', alta: true });
  if (fs.includes('letramento')) acoes.push(
    { texto: t('Reserve horas de formação na carga horária'), quando: t('Antes de começar a formação'), efeito: 'necessario', alta: true },
    { texto: t('Exija materiais acessíveis e adequados à idade'), quando: t('Ao contratar os materiais'), efeito: 'necessario', alta: false });
  acoes.push({ texto: t('Decida o que continua depois do mês {m}', { m: meses }), quando: t('Próximo orçamento anual'), efeito: 'mensal', alta: true });
  acoes.push({ texto: t('Compare os custos reais com o plano'), quando: t('A cada 6 meses'), efeito: 'revisoes', alta: false });

  const rec = opex + uso;
  const existentes = c2(os.reduce((n, x) => n + (x.o.existentes || 0), 0));
  return { frentes: fs, moeda, meses, total, capex, opex, uso, faltam, existentes, maior, partes, recorrentePct: total > 0 ? rec / total : 0, mensal: c2(rec / meses),
    taxa, tornado, premissas: premissas.map(({ ef, ...p }) => p), condicoes, acoes };
}

/** O efeito de cada ação, em texto (a tela formata os valores na moeda do plano). */
export function efeitoDaAcao(d: Decisao, a: Acao, fmt: (v: number) => string): string {
  const tor = (id: string) => d.tornado.find(x => x.id === id);
  switch (a.efeito) {
    case 'faltam': return t('Fora do total até ter valor');
    case 'maior': { const x = tor('maior'); return x ? t('±{v} no total', { v: fmt(Math.max(Math.abs(x.baixo), x.alto)) }) : ''; }
    case 'taxa': return t('Taxa de até {v}', { v: fmt(d.taxa.valor) });
    case 'equipes': { const x = tor('salarios'); return x ? t('Salários: ±{v} no total', { v: fmt(Math.max(Math.abs(x.baixo), x.alto)) }) : t('Confiança menor'); }
    case 'portavel': return d.maior ? t('Mantém {v} portável', { v: fmt(d.maior.valor) }) : '';
    case 'mensal': return t('Hoje, {v} por mês', { v: fmt(d.mensal) });
    case 'revisoes': return t('{n} revisões em {m} meses', { n: Math.max(1, Math.round(d.meses / 6)), m: d.meses });
    default: return t('Necessário antes de seguir');
  }
}
export type { FrenteEstimativa };
