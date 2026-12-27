// v022.1 (relatório Modelo 4): o caso de negócio no padrão do guia do Tesouro britânico ("Publishing business cases",
// anexo A): objetivos, opções comparadas, perfil de custo por ano, lotes de contratação, cronograma, registro de
// riscos e plano de avaliação. Os números vêm dos motores (orcamentoV16, decisaoDe e comAjustes); o perfil por ano é
// uma distribuição do mesmo total no tempo, com premissas ditas no relatório.
import { t } from './textos';
import { orcamentoV16, categoriasV16, totalConhecido, duracaoGov } from './orcamentoV016';
import { valorParametroLit, PARAM_LIT, estudantesLit, escolasLit } from './letramentoV23';
import { comAjustes } from './ajustes';
import { explicacaoGov, EXPLICACOES_GOV } from './explicacoesGov';
import { EXPLICACOES_LIT } from './explicacoesLit';
import { ID_ADICIONAIS } from './adicionaisGov';
import { noMeio, type FrenteDecisao } from './decisao';
import { LOC } from '../domain';
import type { Relatorio } from './relatorio';
import type { LinhaOpcao } from './custosV017';
import type { Estado14 } from '../store/tipos';

type Estado = Estado14 & { moeda?: { cod: string } };
const c2 = (v: number) => Math.round(v * 100) / 100;
const frases = (x: string) => x.split(/(?<=[.!?。])\s+/).filter(Boolean);
/** O texto do objetivo: a explicação da categoria sem a frase dos custos típicos (que descreve o que se compra). */
function textoObjetivo(pt: string): string {
  const fp = frases(pt), i = fp.findIndex(x => /^Os custos típicos|^O custo típico/.test(x));
  const tr = t(pt);
  if (i < 0) return tr;
  const ft = frases(tr);
  return (ft.length === fp.length ? ft.filter((_, k) => k !== i) : ft).join(' ');
}
/** A explicação de um item pelo nome no catálogo (português) ou já traduzido. */
function explicacao(nome: string): string | undefined {
  const d = explicacaoGov(nome); if (d) return d;
  const k = [...Object.keys(EXPLICACOES_GOV), ...Object.keys(EXPLICACOES_LIT)].find(x => t(x) === nome);
  return k ? explicacaoGov(k) : undefined;
}
const nInt = (v: number) => new Intl.NumberFormat(String(LOC()), { maximumFractionDigits: 0 }).format(Math.round(v));

export interface Tipos { k: number; x: number; u: number; total: number }
export interface CnObjetivo { n: string; nome: string; texto: string; meta: string }
export interface CnDesafio { frente: FrenteDecisao; nome: string; motivo: string; objetivos: CnObjetivo[] }
export interface CnOpcao { id: 'nada' | 'sem' | 'fases' | 'pref'; alcance?: number; nome: string; custo: number; mensal: number; cobre: string; beneficios: string; riscos: string; avaliacao: string; preferida?: boolean }
export interface CnAno { rotulo: string; meses: string; v: Tipos }
export interface CnLote { frente: FrenteDecisao; n: string; nome: string; valor: number; natureza: string; abordagem: string; preco: string; alerta: boolean }
export interface CnMarco { frente: FrenteDecisao; n: string; nome: string; inicio: number; fim: number; entrega: string }
export interface CnRisco { risco: string; exposicao: string; quando: string; mitigacao: string; dono: string; valor?: number }
export interface CnIndicador { oque: string; como: string; quando: string }
export interface CnOpcaoLinha { frente: FrenteDecisao; n: string; categoria: string; nome: string; equipe: string; v: Tipos; status: string }
export interface CasoNegocio {
  desafios: CnDesafio[]; nObjetivos: number;
  opcoes: CnOpcao[]; razao: string[];
  anos: CnAno[]; depois: Tipos; premissasPerfil: string[];
  lotes: CnLote[]; marcos: CnMarco[]; meses: number;
  dependencias: string[]; governanca: { papel: string; faz: string }[];
  riscos: CnRisco[]; indicadores: CnIndicador[]; adicionais: number; responsavel: string;
  /** metas de Educando sobre a IA no alcance final (null sem a prioridade) */
  metas: { prof: number | null; est: number | null; esc: number | null; alc: number; mes: number } | null;
  linhas: CnOpcaoLinha[]; referencias: number;
}

const tiposDe = (l: LinhaOpcao): Tipos => {
  const k = l.capex || 0, u = l.uso || 0, x = l.opex ?? (l.capex == null ? l.total || 0 : 0);
  return { k, x, u, total: (l.total as number) || 0 };
};
/** Duração da opção: a da equipe de referência (ou o maior prazo dos papéis); quem continua dura o plano todo. */
function mesesDaLinha(l: LinhaOpcao, M: number): number {
  if (l.continua) return M;
  const papel = (l.time || []).map(p => p.meses).filter((m): m is number => typeof m === 'number' && m > 0);
  const m = typeof l.esforco?.meses === 'number' && l.esforco.meses > 0 ? l.esforco.meses : papel.length ? Math.max(...papel) : M;
  return Math.max(1, Math.min(M, Math.round(m)));
}
const equipeTexto = (l: LinhaOpcao) => {
  const time = (l.time || []).filter(p => (p.qtd || 0) > 0);
  if (!time.length) return '';
  const pessoas = time.reduce((n, p) => n + (p.qtd || 0), 0), fte = c2(time.reduce((n, p) => n + (p.qtd || 0) * (p.dedicacao || 0), 0));
  return t('{p} pessoas · {f} FTE', { p: pessoas, f: fte });
};

/** Distribui o custo de uma linha pelos meses do plano: investimento no início, operação e uso espalhados pela duração
 *  da opção (ou pelas fases, quando o plano tem fases). Devolve três vetores mensais (k, x, u). */
function perfilLinha(l: LinhaOpcao, fases: { id: string; meses: number }[], Mf: number, M: number): [number[], number[], number[]] {
  const K = new Array(M).fill(0), X = new Array(M).fill(0), U = new Array(M).fill(0);
  const v = tiposDe(l), tot = v.total || 1;
  if (fases.length > 1) {
    let ini = 0;
    for (const f of fases) {
      const pf = (l.porFase?.[f.id] || 0) / tot;
      if (pf > 0 && f.meses > 0) {
        K[Math.min(ini, M - 1)] += v.k * pf;
        for (let m = ini; m < Math.min(M, ini + f.meses); m++) { X[m] += v.x * pf / f.meses; U[m] += v.u * pf / f.meses; }
      }
      ini += f.meses;
    }
    return [K, X, U];
  }
  // investimento no início; o trabalho de cada papel nos meses do papel; serviços e consumo pelo plano todo
  K[0] += v.k;
  M = Math.max(1, Math.min(M, Mf));
  const papeis = (l.time || []).filter(p => (p.qtd || 0) > 0 && (p.custo || 0) > 0);
  const somaPapeis = papeis.reduce((n, p) => n + (p.custo || 0), 0);
  const xPessoas = Math.min(v.x, somaPapeis);
  for (const p of papeis) {
    const dm = l.continua ? M : Math.max(1, Math.min(M, Math.round(p.meses || mesesDaLinha(l, M))));
    const parte = xPessoas * (p.custo || 0) / (somaPapeis || 1);
    for (let m = 0; m < dm; m++) X[m] += parte / dm;
  }
  const resto = v.x - xPessoas;
  for (let m = 0; m < M; m++) { X[m] += resto / M; U[m] += v.u / M; }
  return [K, X, U];
}

export function casoNegocioDe(s: Estado, r: Relatorio, f: (v: number) => string): CasoNegocio {
  const d = r.d, M = Math.max(1, d.meses);
  const os = r.frentes.map(fr => ({ fr, o: orcamentoV16(s, fr), cats: categoriasV16(s, fr) }));

  // --- caso estratégico: motivo da mudança (explicação de cada desafio) e objetivos (explicação de cada categoria)
  const desafios: CnDesafio[] = [];
  for (const { fr, o, cats } of os) {
    for (const i of o.itens.filter(x => x.n && x.linhas.length)) {
      const cru = cats.find(c => c.id === i.id);
      const grupoCru = cru?.grupo || cru?.desafio || '';
      const nomeD = t(grupoCru || i.grupo);
      let dd = desafios.find(x => x.frente === fr && x.nome === nomeD);
      if (!dd) { const ex = explicacao(grupoCru) || explicacao(i.grupo); dd = { frente: fr, nome: nomeD, motivo: ex ? t(ex) : '', objetivos: [] }; desafios.push(dd); }
      const exC = (cru ? explicacao(cru.nome) : undefined) || explicacao(i.nome);
      dd.objetivos.push({ n: i.n, nome: i.nome, texto: exC ? textoObjetivo(exC) : '', meta: '' });
    }
  }
  const nObjetivos = desafios.reduce((n, x) => n + x.objetivos.length, 0);

  // --- linhas de custo (opções), com o perfil no tempo
  const linhas: CnOpcaoLinha[] = [];
  const Kd = new Array(M).fill(0), Xd = new Array(M).fill(0), Ud = new Array(M).fill(0);
  const marcos: CnMarco[] = [];
  let adK = 0, adX = 0, adU = 0, referencias = 0;
  let top: { fr: FrenteDecisao; l: LinhaOpcao; n: string; nome: string } | null = null;
  const lotes: CnLote[] = [];
  const Mde = (fr: FrenteDecisao, o: ReturnType<typeof orcamentoV16>) => Math.max(1, Math.min(M, fr === 'governanca' ? duracaoGov(s) : o.fases.reduce((n, x) => n + x.meses, 0) || M));
  // custo por mês que continua depois do plano (direto): o que corre até o último mês ou, em Educando sobre a IA, a parte recorrente
  const dep = { k: 0, x: 0, u: 0 };
  for (const { fr, o } of os) {
    const fases = o.fases.filter(x => x.id !== 'total' && x.meses > 0).map(x => ({ id: x.id, meses: x.meses }));
    const Mf = Mde(fr, o);
    for (const i of o.itens) {
      const ls = i.linhas.filter(l => l.status !== 'falta' && l.total !== null && !l.naoAplica);
      if (i.id === ID_ADICIONAIS) { for (const l of ls) { const v = tiposDe(l); adK += v.k; adX += v.x; adU += v.u; } continue; }
      if (!i.n || !ls.length) continue;
      const Kc = new Array(M).fill(0), Xc = new Array(M).fill(0), Uc = new Array(M).fill(0);
      let tk = 0, tx = 0, tu = 0, ref = false, equipe = true;
      for (const l of ls) {
        const [K, X, U] = perfilLinha(l, fases, Mf, M);
        if (l.recorrenteMes) { dep.k += l.recorrenteMes.k; dep.x += l.recorrenteMes.x; dep.u += l.recorrenteMes.u; }
        else { dep.x += X[Mf - 1]; dep.u += U[Mf - 1]; }
        for (let m = 0; m < M; m++) { Kc[m] += K[m]; Xc[m] += X[m]; Uc[m] += U[m]; }
        const v = tiposDe(l); tk += v.k; tx += v.x; tu += v.u;
        if (l.status === 'referencia') { ref = true; referencias++; }
        if (!(l.tipo === 'time' || l.tipo === 'trabalho')) equipe = false;
        linhas.push({ frente: fr, n: i.n, categoria: i.nome, nome: t(l.rotulo), equipe: equipeTexto(l), v: { k: c2(v.k), x: c2(v.x), u: c2(v.u), total: c2(v.total) },
          status: l.status === 'informado' ? t('Informado') : t('Referência') });
        if (!top || (l.total as number) > (top.l.total as number)) top = { fr, l, n: i.n, nome: i.nome };
      }
      for (let m = 0; m < M; m++) { Kd[m] += Kc[m]; Xd[m] += Xc[m]; Ud[m] += Uc[m]; }
      const ativo = Kc.map((k, m) => k + Xc[m] + Uc[m] > 0.005);
      const ini = ativo.indexOf(true), fim = ativo.lastIndexOf(true);
      const soCompra = tx + tu < 0.005;
      marcos.push({ frente: fr, n: i.n, nome: i.nome, inicio: ini < 0 ? 1 : ini + 1, fim: fim < 0 ? 1 : fim + 1,
        entrega: soCompra ? t('Compra e implantação no início') : fim + 1 >= Mf ? t('Em operação até o mês {m}', { m: Mf }) : t('Entrega no mês {m}', { m: fim + 1 }) });
      const tot = tk + tx + tu || 1;
      const dados = fr === 'governanca' && i.n.startsWith('2');
      const natureza = tk / tot > 0.6 ? t('Compra (investimento)') : equipe ? t('Equipe ou consultoria') : tu / tot > 0.4 ? t('Serviço medido por consumo') : t('Serviço');
      const abordagem = tk / tot > 0.6 ? t('Compra com entrega, garantia e assistência técnica')
        : equipe ? t('Contratação por produto entregue, com equipe e prazos definidos')
          : dados ? t('Contrato de serviço com níveis de serviço, saída e portabilidade dos dados')
            : t('Contrato de serviço por resultado, com metas e prazos de entrega');
      lotes.push({ frente: fr, n: i.n, nome: i.nome, valor: c2(tot), natureza, abordagem, preco: ref ? t('Preço de referência: pedir cotação') : t('Valor informado no caso'), alerta: ref });
    }
  }
  lotes.sort((a, b) => b.valor - a.valor);

  // custos adicionais seguem o ritmo dos custos diretos
  const sK = Kd.reduce((a, b) => a + b, 0), sX = Xd.reduce((a, b) => a + b, 0), sU = Ud.reduce((a, b) => a + b, 0);
  const prop = (ad: number, v: number, soma: number, alt: number, somaAlt: number) => ad <= 0 ? 0 : soma > 0 ? ad * v / soma : somaAlt > 0 ? ad * alt / somaAlt : ad / M;
  const totD = (m: number) => Kd[m] + Xd[m] + Ud[m], somaTot = sK + sX + sU;
  const mes = (m: number) => ({ k: Kd[m] + prop(adK, Kd[m], sK, totD(m), somaTot), x: Xd[m] + prop(adX, Xd[m], sX, totD(m), somaTot), u: Ud[m] + prop(adU, Ud[m], sU, totD(m), somaTot) });
  const anos: CnAno[] = [];
  for (let a = 0; a * 12 < M; a++) {
    const v = { k: 0, x: 0, u: 0, total: 0 };
    for (let m = a * 12; m < Math.min(M, a * 12 + 12); m++) { const x = mes(m); v.k += x.k; v.x += x.x; v.u += x.u; }
    v.total = v.k + v.x + v.u;
    anos.push({ rotulo: t('Ano {n}', { n: a + 1 }), meses: t('meses {a} a {b}', { a: a * 12 + 1, b: Math.min(M, a * 12 + 12) }), v: { k: c2(v.k), x: c2(v.x), u: c2(v.u), total: c2(v.total) } });
  }
  // fecha os centavos no total do plano
  const somaAnos = anos.reduce((n, a) => n + a.v.total, 0), dif = c2(d.total - somaAnos);
  if (anos.length && Math.abs(dif) >= 0.01) { const ul = anos[anos.length - 1].v; ul.x = c2(ul.x + dif); ul.total = c2(ul.total + dif); }
  const fK = sK > 0 ? adK / sK : 0, fX = sX > 0 ? adX / sX : 0, fU = sU > 0 ? adU / sU : 0;
  const depois = { k: c2(dep.k * (1 + fK) * 12), x: c2(dep.x * (1 + fX) * 12), u: c2(dep.u * (1 + fU) * 12), total: 0 };
  depois.total = c2(depois.k + depois.x + depois.u);
  const premissasPerfil = [
    t('Investimento (CapEx) no início de cada opção ou fase.'),
    t('Operação e custo de utilidades distribuídos pelos meses de cada opção: a duração da equipe de referência ou, para serviços, o plano todo.'),
    t('Viagens, overhead e taxa seguem o ritmo dos custos diretos.'),
    t('"Ano seguinte, se continuar": 12 meses do que continua depois do plano (serviços, licenças, operação e apoio no alcance final); formação de pessoas novas, materiais e compras não se repetem.'),
  ];

  const oLit = os.find(x => x.fr === 'letramento')?.o;
  const alcFinal = oLit ? Math.max(0, ...oLit.fases.filter(x => x.id !== 'total').map(x => x.alcance || 0)) || 100 : 100;
  const escalaLit = (n: string) => {
    if (n.startsWith('1')) { const v = valorParametroLit(s as any, PARAM_LIT.professores).v; return v ? t('{n} professores formados ({p}% dos professores)', { n: nInt(v * alcFinal / 100), p: alcFinal }) : ''; }
    if (n.startsWith('2')) return t('{n} estudantes alcançados ({p}% dos estudantes)', { n: nInt(estudantesLit(s as any).v * alcFinal / 100), p: alcFinal });
    return t('Currículo em {n} escolas ({p}% das escolas)', { n: nInt(escolasLit(s as any).v * alcFinal / 100), p: alcFinal });
  };
  const fimLit = oLit ? Math.max(1, Math.min(M, oLit.fases.filter(x => x.id !== 'total').reduce((n, x) => n + x.meses, 0) || M)) : M;
  for (const dd of desafios) for (const ob of dd.objetivos) {
    const mc = marcos.find(m => m.frente === dd.frente && m.n === ob.n);
    ob.meta = dd.frente === 'letramento' ? escalaLit(ob.n) + ', ' + t('até o mês {m}', { m: fimLit }) : mc ? mc.entrega : '';
  }

  // --- caso econômico: opções comparadas
  const coberturaTodas = t('Os {n} objetivos do plano', { n: nObjetivos });
  const opcoes: CnOpcao[] = [{
    id: 'nada', nome: t('Opção 0 · Não fazer agora'), custo: 0, mensal: 0, cobre: t('Nenhum objetivo'),
    beneficios: t('Nenhum. O orçamento fica livre para outros usos.'),
    riscos: [
      ...(r.frentes.includes('governanca') ? [t('A rede passa a usar IA sem as regras, a infraestrutura e as equipes que o plano de governança prevê.')] : []),
      ...(r.frentes.includes('letramento') ? [t('Professores e estudantes seguem sem formação em IA, e a escola sem currículo de IA.')] : []),
    ].join(' '),
    avaliacao: t('Não atende aos objetivos. Serve de base de comparação.'),
  }];
  const comFases = os.filter(x => x.o.fases.filter(y => y.id !== 'total').length > 1);
  if (comFases.length) {
    // custo direto das fases mantidas; os custos adicionais na mesma proporção do direto
    let corte = 0, mesesCorte = 0, faseFora = '', alcAntes = 0;
    for (const { o } of comFases) {
      const fs = o.fases.filter(y => y.id !== 'total'), ult = fs[fs.length - 1];
      corte += (ult.informado || 0) + (ult.estimado || 0) - o.itens.filter(i => i.id === ID_ADICIONAIS).reduce((n, i) => n + i.linhas.reduce((a, l) => a + (l.porFase?.[ult.id] || 0), 0), 0);
      mesesCorte = Math.max(mesesCorte, ult.meses); faseFora = ult.nome; alcAntes = fs.length > 1 ? fs[fs.length - 2].alcance : 0;
    }
    const direto = d.total - (adK + adX + adU), fator = direto > 0 ? (adK + adX + adU) / direto : 0;
    const custo = c2(Math.max(0, d.total - corte * (1 + fator))), mF = Math.max(1, M - mesesCorte);
    opcoes.push({
      id: 'fases', alcance: alcAntes, nome: t('Opção 1 · Mesmo plano em escala menor, sem a fase {x}', { x: noMeio(faseFora) }), custo, mensal: c2(custo / mF),
      cobre: t('Os {n} objetivos, com alcance de {a}% em vez de {b}%', { n: nObjetivos, a: alcAntes, b: alcFinal }),
      beneficios: t('Os mesmos do plano, para uma parte menor da rede; a expansão fica para um próximo ciclo.'),
      riscos: t('Economiza {v} ({p}) e termina no mês {m}, mas {q}% da rede fica de fora.', { v: f(c2(d.total - custo)), p: Math.round((d.total - custo) / (d.total || 1) * 100) + '%', m: mF, q: Math.max(0, alcFinal - alcAntes) }),
      avaliacao: t('Alternativa se o orçamento não couber: executar até a fase anterior e decidir a expansão com resultados.'),
    });
  } else if (top && linhas.length > 1) {
    const tp = top;
    const semTotal = c2(comAjustes({ linha: { frente: tp.fr, rotulo: tp.l.rotulo, fator: 0 } }, () => r.frentes.reduce((n, fr) => n + totalConhecido(orcamentoV16(s, fr)), 0)));
    const nomeTop = t(tp.l.rotulo);
    const resta = linhas.filter(l => l.frente === tp.fr && l.n === tp.n).length > 1;
    opcoes.push({
      id: 'sem', nome: t('Opção 1 · Plano sem {x}', { x: noMeio(nomeTop) }), custo: semTotal, mensal: c2(semTotal / M),
      cobre: resta ? t('{n} objetivos, com {c} incompleto', { n: nObjetivos, c: tp.n + ' ' + tp.nome }) : t('{n} de {m} objetivos ({c} fica de fora)', { n: nObjetivos - 1, m: nObjetivos, c: tp.n + ' ' + tp.nome }),
      beneficios: t('Os mesmos do plano, menos o que depende de {x}.', { x: noMeio(nomeTop) }),
      riscos: t('Economiza {v} ({p}), mas {c} fica sem a sua opção principal e o objetivo pode não ser alcançado.', { v: f(c2(d.total - semTotal)), p: Math.round((d.total - semTotal) / (d.total || 1) * 100) + '%', c: tp.n + ' ' + tp.nome }),
      avaliacao: tp.l.status === 'referencia' ? t('Alternativa a reavaliar se a cotação real de {x} vier muito acima da referência.', { x: noMeio(nomeTop) }) : t('Alternativa de menor custo, com cobertura menor.'),
    });
  }
  const tor = d.tornado.find(x => x.id === 'maior');
  opcoes.push({
    id: 'pref', preferida: true, nome: t('Opção {n} · Plano escolhido (preferida)', { n: opcoes.length }), custo: d.total, mensal: c2(d.total / M), cobre: coberturaTodas,
    beneficios: t('Os resultados descritos nos objetivos do caso estratégico (1.4).'),
    riscos: tor ? t('Faixa de {a} a {b} se o preço de {x} variar 20%.', { a: f(c2(d.total + tor.baixo)), b: f(c2(d.total + tor.alto)), x: noMeio(d.maior?.nome || '') }) : t('Premissas a confirmar no caso estratégico (1.3).'),
    avaliacao: t('Atende a todos os objetivos. Recomendada, com as condições do caso comercial.'),
  });
  const razao = [
    opcoes.some(o => o.id === 'fases') ? t('É a única opção que cobre os {n} objetivos no alcance planejado ({p}% da rede).', { n: nObjetivos, p: alcFinal }) : t('É a única opção que cobre os {n} objetivos escolhidos no caso.', { n: nObjetivos }),
    ...(opcoes.find(o => o.id === 'sem') ? [t('A opção 1 custa {v} a menos, mas deixa um objetivo sem a sua opção principal.', { v: f(c2(d.total - opcoes.find(o => o.id === 'sem')!.custo)) })] : []),
    ...(opcoes.find(o => o.id === 'fases') ? [t('A opção 1 custa {v} a menos, mas alcança uma parte menor da rede.', { v: f(c2(d.total - opcoes.find(o => o.id === 'fases')!.custo)) })] : []),
    ...(d.maior?.estimado ? [t('A escolha final depende da cotação real de {x}, que hoje usa preço de referência.', { x: noMeio(d.maior.nome) })] : []),
    t('Os benefícios não recebem valor em dinheiro: as opções são comparadas pelo custo e pelos objetivos que cobrem (análise de custo-efetividade).'),
  ];

  // --- caso de gestão: governança, dependências, riscos e avaliação
  const governanca = [
    { papel: t('Dono do programa'), faz: t('Responde pelo plano e pelas decisões nos portões; a nomear antes da aprovação.') },
    { papel: t('Comitê de acompanhamento'), faz: t('Compras, orçamento, jurídico, área técnica e proteção de dados; reúne-se a cada 6 meses e nos portões.') },
    { papel: t('Encarregado de proteção de dados'), faz: t('Responde pela proteção de dados e pela supervisão antes de qualquer contratação.') },
    { papel: t('Gestores dos contratos'), faz: t('Um por lote de contratação (caso comercial), com os níveis de serviço e as cláusulas de saída.') },
  ];
  const dependencias = [
    ...(d.maior?.estimado ? [t('A aprovação depende da cotação real de {x} ({p} do custo).', { x: noMeio(d.maior.nome), p: Math.round(d.maior.pct * 100) + '%' })] : []),
    ...(!d.taxa.decidida && d.taxa.valor > 0 ? [t('A rota de contratação precisa ser decidida: muda a taxa em até {v}.', { v: f(d.taxa.valor) })] : []),
    ...d.condicoes.map(c => c.titulo + ': ' + c.quando.toLocaleLowerCase() + '.'),
    t('A continuidade depois do mês {m} depende do orçamento anual seguinte ({v} por ano se tudo continuar).', { m: M, v: f(depois.total) }),
  ];
  const sal = d.tornado.find(x => x.id === 'salarios');
  const riscos: CnRisco[] = [];
  if (d.maior) riscos.push({ valor: tor ? tor.alto : d.maior.valor, risco: t('Preço real de {x} diferente da referência', { x: noMeio(d.maior.nome) }), exposicao: tor ? '±' + f(tor.alto) : f(d.maior.valor),
    quando: t('Antes de aprovar'), mitigacao: t('Pedir cotações a mais de um fornecedor antes da aprovação.'), dono: t('Área de compras') });
  if (sal) riscos.push({ valor: sal.alto, risco: t('Equipes ou salários maiores que o estimado'), exposicao: '±' + f(sal.alto), quando: t('Antes de contratar'),
    mitigacao: t('Confirmar o tamanho das equipes de referência com a área técnica.'), dono: t('Dono do programa') });
  if (d.taxa.valor > 0) riscos.push({ valor: d.taxa.valor, risco: t('Taxa administrativa da rota de contratação'), exposicao: t('até {v}', { v: f(d.taxa.valor) }), quando: t('Antes de aprovar'),
    mitigacao: t('Decidir a rota de contratação e registrar o motivo.'), dono: t('Área de orçamento') });
  for (const c of d.condicoes) {
    if (c.titulo === t('Preços reais em vez de preços de referência')) continue;
    riscos.push({ risco: t('Condição não cumprida: {c}', { c: noMeio(c.titulo) }), exposicao: c.protege !== null ? t('protege {v}', { v: f(c.protege) }) : t('O plano todo'), quando: c.quando,
      mitigacao: c.texto, dono: /contrat|fornecedor|cláusul|clause|vendor/i.test(c.titulo + c.texto) ? t('Gestores dos contratos') : t('Dono do programa') });
  }
  riscos.push({ valor: depois.total, risco: t('Custo que continua depois do plano sem orçamento'), exposicao: t('{v} por ano', { v: f(depois.total) }), quando: t('No orçamento anual'),
    mitigacao: t('Decidir no mês {m} o que continua, muda ou termina.', { m: Math.max(1, M - 6) }), dono: t('Área de orçamento') });

  const indicadores: CnIndicador[] = [
    { oque: t('Custo real × custo planejado, por categoria'), como: t('Relatório financeiro comparado com o perfil por ano (4.1)'), quando: t('A cada 6 meses') },
    { oque: t('Entregas no prazo do cronograma'), como: t('Marcos de cada categoria (5.1)'), quando: t('A cada 6 meses') },
    { oque: t('Preços de referência trocados por cotações'), como: t('{n} opções usam preço de referência hoje', { n: referencias }), quando: t('Antes de contratar') },
    ...desafios.flatMap(x => x.frente === 'letramento'
      ? [...new Set(x.objetivos.map(o => o.n.charAt(0)))].map(k => ({ oque: t('Meta de {d}', { d: noMeio(x.nome) }), como: escalaLit(k), quando: t('No mês {m}', { m: fimLit }) }))
      : [{ oque: t('Resultado de {d}', { d: noMeio(x.nome) }), como: t('Entregas {n} no prazo do cronograma', { n: x.objetivos.map(o => o.n).join(', ') }), quando: t('No mês {m}', { m: Math.max(...marcos.filter(m => m.frente === x.frente && x.objetivos.some(o => o.n === m.n)).map(m => m.fim), 1) }) }]),
    { oque: t('Decisão de continuidade'), como: t('Continuar, mudar ou encerrar cada categoria, com base nas avaliações'), quando: t('No mês {m}', { m: M }) },
  ];

  // responsável: o nome da rede; só o país, a definir
  const responsavel = r.local && !/[·,]/.test(r.local) && r.local.split(' ').length <= 3 ? t('A definir, na rede de ensino de {p}', { p: r.local }) : r.local || t('A definir');
  return { desafios, nObjetivos, opcoes, razao, anos, depois, premissasPerfil, lotes, marcos, meses: M, dependencias, governanca, riscos, indicadores, linhas, referencias,
    adicionais: c2(adK + adX + adU), responsavel,
    metas: oLit ? { prof: (() => { const v = valorParametroLit(s as any, PARAM_LIT.professores).v; return v ? Math.round(v * alcFinal / 100) : null; })(),
      est: desafios.some(x => x.frente === 'letramento' && x.objetivos.some(o => o.n.startsWith('2'))) ? Math.round(estudantesLit(s as any).v * alcFinal / 100) : null,
      esc: desafios.some(x => x.frente === 'letramento' && x.objetivos.some(o => o.n.startsWith('3'))) ? Math.round(escolasLit(s as any).v * alcFinal / 100) : null,
      alc: alcFinal, mes: fimLit } : null };
}
