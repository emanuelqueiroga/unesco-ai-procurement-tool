// Rotas por hash (funciona no GitHub Pages e no arquivo local, sem servidor):
//   #/                         início
//   #/capitulo/:n              abertura do capítulo
//   #/capitulo/:n/:tela        pergunta (id da tela do Essencial, perguntas.ts)
//   #/capitulo/:n/sintese      síntese do capítulo
//   #/plano[/custa|fazer|exigir|apendice|faltam|detalhe]   páginas do plano (v022.1: #/plano = Summary, detalhe = o resto)
//   #/refinar[/premissas|ferramentas|cenarios]   calculadora do modo Refinar
//   #/galeria                  galeria de componentes do Prumo
import { useEffect, useState } from 'react';
import type { Capitulo } from '../store';
import { TODAS_TELAS, TELAS_FORA_DO_FLUXO, telaDoCampo, capituloDoCampo } from '../store';

// v022.1: 'detalhe' = o conteúdo do plano que ficou fora do Summary ("Detalhamento completo")
export type PaginaPlano = 'resumo' | 'custa' | 'fazer' | 'exigir' | 'apendice' | 'faltam' | 'detalhe' | 'relatorio-v1' | 'relatorio-v2' | 'relatorio-v3' | 'relatorio-v4' | 'relatorio-v7' | 'relatorio-v9' | 'sobre-v9';
// v022.1: relatorio-v1/v2/v3 = o relatório em páginas A4, nos três modelos do Figma; v4 = leitor em pares (Summary v8); v7 = relatório de governança em três camadas; v9 = relatório dinâmico (v022.2.2)
const PAGINAS: PaginaPlano[] = ['resumo', 'custa', 'fazer', 'exigir', 'apendice', 'faltam', 'detalhe', 'relatorio-v1', 'relatorio-v2', 'relatorio-v3', 'relatorio-v4', 'relatorio-v7', 'relatorio-v9', 'sobre-v9'];

export type AbaRefinar = 'premissas' | 'ferramentas' | 'cenarios';
const ABAS: AbaRefinar[] = ['premissas', 'ferramentas', 'cenarios'];

export type Rota =
  | { tipo: 'inicio' }
  | { tipo: 'abertura'; n: Capitulo }
  | { tipo: 'pergunta'; n: Capitulo; tela: string }
  | { tipo: 'sintese'; n: Capitulo; foco?: string }
  | { tipo: 'plano'; pagina: PaginaPlano }
  | { tipo: 'refinar'; aba: AbaRefinar; foco?: string }
  | { tipo: 'galeria' }
  | { tipo: 'salarios'; pais?: string }
  | { tipo: 'esforcos'; chave?: string }
  | { tipo: 'metodologia'; parte?: 'educacao'; foco?: string }
  /** v022.1 (Modelo 7): etapas do relatório de governança: #/m7/<etapa>[/<opção ou _>[/<seção do relatório para voltar>]] */
  | { tipo: 'm7'; etapa: string; foco?: string; volta?: string };

const cap = (s: string): Capitulo | null => (['1', '2', '3', '4'].includes(s) ? (+s as Capitulo) : null);

export function lerRota(hash: string): Rota {
  const p = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (p[0] === 'galeria') return { tipo: 'galeria' };
  if (p[0] === 'm7') return { tipo: 'm7', etapa: p[1] || 'contexto', foco: p[2] || undefined, volta: p[3] || undefined };
  // v018: salários de referência por país (ILOSTAT) e encargos
  if (p[0] === 'salarios') return p[1] ? { tipo: 'salarios', pais: p[1] } : { tipo: 'salarios' };
  if (p[0] === 'metodologia') return p[1] === 'educacao' ? { tipo: 'metodologia', parte: 'educacao', foco: p[2] || undefined } : { tipo: 'metodologia' };
  if (p[0] === 'esforcos') return p[1] ? { tipo: 'esforcos', chave: p[1] } : { tipo: 'esforcos' };
  // #/refinar/premissas/<campo> abre a aba com o campo em foco ("Ajustar premissas" do "de onde vem?")
  if (p[0] === 'refinar') return { tipo: 'refinar', aba: ABAS.includes(p[1] as AbaRefinar) ? (p[1] as AbaRefinar) : 'premissas', foco: p[2] || undefined };
  if (p[0] === 'plano') return { tipo: 'plano', pagina: PAGINAS.includes(p[1] as PaginaPlano) ? (p[1] as PaginaPlano) : 'resumo' };
  if (p[0] === 'capitulo') {
    const n = cap(p[1] || '');
    if (!n) return { tipo: 'inicio' };
    if (!p[2]) return { tipo: 'abertura', n };
    // #/capitulo/:n/sintese/<campo>: a síntese com as premissas do capítulo abertas e o campo em foco
    if (p[2] === 'sintese') return p[3] ? { tipo: 'sintese', n, foco: p[3] } : { tipo: 'sintese', n };
    // v018: inclui as telas da governança (v017); as que saíram do fluxo seguem como pergunta e são remapeadas
    // v022.1: no percurso combinado, telas da governança e da educação mudam de capítulo; a tela conhecida vale
    const t = TODAS_TELAS.find((x) => x.id === p[2] && x.capitulo === n) || (/^(gov|ed|lit)-/.test(p[2]) ? TODAS_TELAS.find((x) => x.id === p[2]) : undefined);
    return t || TELAS_FORA_DO_FLUXO[p[2]] ? { tipo: 'pergunta', n, tela: t ? t.id : p[2] } : { tipo: 'abertura', n };
  }
  return { tipo: 'inicio' };
}

export const href = {
  inicio: () => '#/',
  abertura: (n: number) => `#/capitulo/${n}`,
  pergunta: (n: number, tela: string) => `#/capitulo/${n}/${tela}`,
  sintese: (n: number) => `#/capitulo/${n}/sintese`,
  refinar: (aba: AbaRefinar = 'premissas', foco?: string) => `#/refinar/${aba}${foco ? '/' + foco : ''}`,
  plano: (pagina: PaginaPlano = 'resumo') => (pagina === 'resumo' ? '#/plano' : `#/plano/${pagina}`),
  /** v018: sem o seletor de frentes da v017; trocar de frente é voltar às prioridades. */
  frentes: () => '#/capitulo/1/prioridades',
  salarios: (pais?: string) => '#/salarios' + (pais ? '/' + pais : ''),
  esforcos: (chave?: string) => '#/esforcos' + (chave ? '/' + chave : ''),
  /** v018: como o custo da governança é calculado */
  metodologia: () => '#/metodologia',
  /** v022: metodologia de "Educando com e sem IA" (com a linha em foco, opcional) */
  metodologiaEd: (linha?: string) => '#/metodologia/educacao' + (linha ? '/' + linha : ''),
  /** Onde responder um campo qualquer: a tela do Essencial, ou a síntese do capítulo com o campo em foco (Refinar). */
  campo: (campo: string) => {
    const base = String(campo).split('.')[0];
    const t = telaDoCampo(base);
    if (t) return `#/capitulo/${t.capitulo}/${t.id}`;
    return `#/capitulo/${capituloDoCampo(base)}/sintese/${base}`;
  },
  tela: (id: string) => {
    const t = TODAS_TELAS.find((x) => x.id === id);
    return t ? `#/capitulo/${t.capitulo}/${t.id}` : '#/';
  },
};

export function ir(destino: string) {
  if (typeof window === 'undefined') return;
  if (window.location.hash === destino) return;
  window.location.hash = destino;
}

export function useRota(): Rota {
  const ler = () => lerRota(typeof window === 'undefined' ? '' : window.location.hash);
  const [rota, setRota] = useState<Rota>(ler);
  useEffect(() => {
    const mudou = () => {
      setRota(ler());
      // cada tela começa do topo; o foco vai para o título (main) para leitores de tela
      window.scrollTo(0, 0);
      requestAnimationFrame(() => {
        const alvo = document.querySelector<HTMLElement>('[data-foco-inicial]') || document.querySelector<HTMLElement>('main h1');
        if (alvo) { if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1'); alvo.focus({ preventScroll: true }); }
      });
    };
    window.addEventListener('hashchange', mudou);
    return () => window.removeEventListener('hashchange', mudou);
  }, []);
  return rota;
}
