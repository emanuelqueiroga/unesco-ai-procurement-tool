// Prioridades (v018): a tela da v017 — três cartões quadrados com ícone, no gerúndio, escolha de uma ou mais.
// "Educar para a era da IA" não é oferecida; casos salvos com ela guardam os dados.
import { useState, type ReactNode } from 'react';
import { useCaso, telasDoCapitulo, telasAtivas } from '../store';
import { QuestionFrame } from '../ui';
import { PRIORIDADES } from '../domain';
import { CAPITULOS_INFO, t } from '../percurso/textos';
import { href, ir } from '../percurso/rota';
import { AcoesPercurso } from './AcoesPercurso';
import { Shell } from './Shell';
import './prioridades.css';

// v022.1 (pedido do Emanuel): ordem na tela = Educando sobre a IA, Educando com e sem IA e, por último, governança
const OFERECIDAS = ['sobre', 'com', 'governar'];
/** v020: governança e educação com e sem IA podem ser marcadas; v022.1: governança e Educando sobre a IA, sozinhas ou
 *  juntas (percurso combinado); Educando com e sem IA fechada por enquanto (decisão de 18/11), com o percurso guardado. */
const DISPONIVEIS = ['governar', 'sobre'];
const svg = (d: ReactNode) => <svg width="40" height="40" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
/** Ícones simples: governar (escudo com marca), educar sobre a IA (livro com circuito), com e sem IA (escola). */
const ICONES: Record<string, ReactNode> = {
  governar: svg(<><path d="M24 5 9 11v11c0 10 6.5 17.5 15 21 8.5-3.5 15-11 15-21V11L24 5Z" /><path d="m17 24 5 5 9-10" /></>),
  sobre: svg(<><path d="M6 10c6-2 12-1 18 3v27c-6-4-12-5-18-3V10Z" /><path d="M42 10c-6-2-12-1-18 3v27c6-4 12-5 18-3V10Z" /><circle cx="33" cy="20" r="2.5" /><path d="M33 22.5V30M30 30h6" /></>),
  com: svg(<><path d="M5 20 24 9l19 11-19 11L5 20Z" /><path d="M13 25v9c3 3 7 4.5 11 4.5s8-1.5 11-4.5v-9" /><path d="M43 20v12" /></>),
};

/** A seleção fica local até Próximo, como na v017. */
export function Prioridades() {
  const s = useCaso();
  // v022.1: sem prioridade salva, a governança vem marcada
  const [rascunho, setRascunho] = useState<string[]>(() => { const r = (s.ctx.prioridades || []).filter((id: string) => DISPONIVEIS.includes(id)); return r.length ? r : ['governar']; });
  const P = OFERECIDAS.map(id => (PRIORIDADES as any[]).find(p => p.id === id)).filter(Boolean);
  // v022.1: dá para marcar duas ou as três; clicar de novo desmarca
  const alternar = (id: string) => DISPONIVEIS.includes(id) && setRascunho(r => r.includes(id) ? r.filter(x => x !== id) : DISPONIVEIS.filter(x => x === id || r.includes(x)));
  const telas = telasDoCapitulo(1), i = telas.findIndex(x => x.id === 'prioridades');
  const ant = i > 0 ? href.pergunta(1, telas[i - 1].id) : href.inicio();
  const avancar = () => {
    if (!rascunho.length) return;
    // mantém uma prioridade antiga ("para a era da IA") que já estava salva
    const antigas = (useCaso.getState().ctx.prioridades || []).filter((id: string) => !OFERECIDAS.includes(id));
    s.responder('prioridades', [...rascunho, ...antigas]);
    // a próxima tela depende do percurso: só governança → desafios (v017); as demais → etapas (0.0.14)
    const qs = telasAtivas(useCaso.getState()), j = qs.findIndex(x => x.id === 'prioridades');
    ir(qs[j + 1] ? href.pergunta(qs[j + 1].capitulo, qs[j + 1].id) : href.sintese(1));
  };
  return <Shell pos={{ capitulo: 1, tela: 'prioridades' }} contexto={t(CAPITULOS_INFO[1].titulo)}>
    <div className="pc-pergunta" data-tela="prioridades"><QuestionFrame title={t('Prioridades')}
      actions={<AcoesPercurso anterior={ant} avancar={avancar} disabled={!rascunho.length} />}>
      <div className="pv-prio" role="group" aria-label={t('Prioridades')}>
        {P.map(p => {
          const on = rascunho.includes(p.id), livre = DISPONIVEIS.includes(p.id);
          return <button key={p.id} type="button" role="checkbox" aria-checked={on} aria-disabled={!livre || undefined} disabled={!livre} className={'pv-prio-card' + (on ? ' is-on' : '') + (livre ? '' : ' is-off')} onClick={() => alternar(p.id)}>
            <span className="pv-prio-marca" aria-hidden="true">{on ? '✓' : ''}</span>
            <span className="pv-prio-icone">{ICONES[p.id]}</span>
            <span className="pv-prio-nome">{t(p.nome)}</span>
            <span className="pv-prio-desc">{t(p.desc)}</span>
            {livre ? null : <span className="pv-prio-breve">{t('Disponível em uma próxima versão')}</span>}
          </button>;
        })}
      </div>
    </QuestionFrame></div>
  </Shell>;
}
