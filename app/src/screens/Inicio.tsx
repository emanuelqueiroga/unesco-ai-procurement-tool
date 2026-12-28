// Início (v022.1): a página inicial "Landing page v3" do Figma: título com a palavra em destaque, a frase, "Começar um
// novo plano" e "Abrir um plano salvo" (arquivo .json exportado), e a nota de salvamento automático. Sem o diagrama do
// modelo de custo da v019. Com um caso salvo, o botão principal continua de onde a pessoa parou e "Começar um novo
// plano" aparece ao lado (pede confirmação, porque apaga o caso salvo).
import { useRef, useState, type ReactNode } from 'react';
import { useCaso, faltamDe, temRespostas, telasAtivas } from '../store';
import { Button, Alert } from '../ui';
import pasta from '../assets/icones/pasta.svg';
import { Shell } from './Shell';
import { comecarEmBranco, importarArquivo } from './acoes';
import { destinoContinuar } from './transversal';
import { t } from '../percurso/textos';
import { href, ir } from '../percurso/rota';
import './inicio.css';

/** O texto traduzido traz a palavra em destaque entre colchetes ("… do [seu] contexto."); sem colchetes, fica todo igual. */
export function comDestaque(texto: string): ReactNode[] {
  return texto.split(/(\[[^\]]+\])/).filter(Boolean).map((p, i) =>
    p.startsWith('[') && p.endsWith(']') ? <span key={i} className="v3-destaque">{p.slice(1, -1)}</span> : p);
}

export function Inicio() {
  const s = useCaso();
  const [erro, setErro] = useState<string | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const comCaso = temRespostas(s);
  const faltam = faltamDe(s);
  const continuar = destinoContinuar(s, faltam);
  const titulo = s.exemplo !== 'novo' && s.exemplo !== 'editado'
    ? t('Há um exemplo aberto neste navegador.')
    : s.migradoDe === 'v13' ? t('Encontramos o plano que você preencheu na versão anterior.')
      : s.migradoDe === 'v8' ? t('Encontramos o plano que você preencheu no aplicativo anterior.')
        : t('Há um plano salvo neste navegador.');
  const novo = async () => { if (!comCaso || await comecarEmBranco()) ir(href.pergunta(1, 'local')); };
  return (
    <Shell nav={false} plano={false}>
      <section className="v3-banner" aria-labelledby="inicio-titulo">
        <div className="v3-banner-conteudo"><div className="v3-fio">
          <div className="v3-textos">
          <h1 id="inicio-titulo">{comDestaque(t('Planeje a IA na educação a partir do [seu] contexto.'))}</h1>
          <p className="v3-lead">{t('Descreva sua rede, defina prioridades e explore os recursos e custos do seu plano.')}</p>
          </div>
          {comCaso ? <Alert kind="info" title={titulo}>{t('{r} de {n} perguntas essenciais respondidas.', { r: telasAtivas(s).length - faltam.length, n: telasAtivas(s).length })}{' '}{t('Isso conta só as perguntas do percurso; o que falta no planejamento aparece na revisão do relatório de governança.')}</Alert> : null}
          {erro ? <Alert kind="atencao" title={erro} /> : null}
          <div className="v3-botoes">
          <div className="v3-acoes">
            {comCaso
              ? <Button href={continuar.href} className="v3-botao">{continuar.pendente ? t('Continuar de onde parei') : t('Abrir o plano')}</Button>
              : <Button className="v3-botao" onClick={() => { void novo(); }}>{t('Começar um novo plano')}</Button>}
            <Button variant="secondary" className="v3-botao v3-botao--contorno" icon={<img src={pasta} width={20} height={20} alt="" />} onClick={() => arquivo.current?.click()}>{t('Abrir um plano salvo')}</Button>
            {comCaso ? <Button variant="link" className="v3-novo" onClick={() => { void novo(); }}>{t('Começar um novo plano')}</Button> : null}
            <input
              ref={arquivo}
              type="file"
              accept=".json,application/json"
              hidden
              data-testid="abrir-plano-salvo"
              onChange={async (ev) => {
                const f = ev.target.files?.[0];
                ev.target.value = '';
                if (!f) return;
                const r = await importarArquivo(f);
                if ('cancelado' in r) return;
                setErro(r.ok ? null : r.erro);
                if (r.ok) ir(href.plano());
              }}
            />
          </div>
          <p className="v3-nota">{t('Seu plano é salvo automaticamente neste computador. Pare quando quiser e continue de onde parou.')}</p>
          </div>
        </div></div>
      </section>
    </Shell>
  );
}
