// Relatório dinâmico: fichas das opções da educação sobre IA (rascunho). Sem nome de país e sem números do plano:
// os números entram pelos marcadores, preenchidos pelo motor.
import type { ConteudoOpcao } from '../../tipos';

const R = 'rascunho' as const;
export const OPCOES_LETRAMENTO: ConteudoOpcao[] = [
  // A11 · 1.1 escala, duração e frequência (parâmetros: mudam a escala, não têm valor próprio)
  { id: 'l11.numero-de-professores-e-de-cursos', estado: R, resumo: 'número de professores e de cursos definido', mudaNaPratica: 'Define quantos professores entram no plano e quantos cursos cada um faz.', tamanho: '{professores} professores',
    semEla: 'A escala usa a referência do país; o número real de professores a formar fica por confirmar.' },
  { id: 'l11.horas-duracao-e-calendario-da-formacao', estado: R, resumo: 'carga horária definida', mudaNaPratica: 'Define as horas de cada curso e o calendário da formação.', tamanho: '{horas} horas por professor',
    semEla: 'A carga horária usa a referência da ferramenta e pode não caber no calendário das redes.' },
  { id: 'l11.frequencia-de-oferta-e-de-reciclagem', estado: R, resumo: 'frequência de reciclagem definida', mudaNaPratica: 'Define de quanto em quanto tempo o professor volta a se atualizar.',
    semEla: 'O plano não diz quando o professor volta a se atualizar, num tema que muda rápido.' },
  // A11 · 1.2 entrega e implementação
  { id: 'l12.formacao-presencial-online-ou-hibrida', estado: R, resumo: 'curso de {horas} horas', mudaNaPratica: 'Curso de {horas} horas: {horasPres} presenciais, em {dias} dias, e {horasOnline} online ao vivo.', tamanho: '{professores} professores',
    semEla: 'Sem o curso, os professores continuam usando IA sem preparo comum.' },
  { id: 'l12.formacao-de-formadores', estado: R, resumo: 'formação de formadores', mudaNaPratica: 'Curso de {horasFormadores} horas para quem dará as aulas.', tamanho: '{formadores} formadores',
    semEla: 'As turmas dependem de instrutores de fora, e a qualidade varia mais entre as regiões.' },
  { id: 'l12.aprendizagem-profissional-na-escola', estado: R, resumo: 'aprendizagem na própria escola', mudaNaPratica: 'Os professores estudam juntos, na escola, com tempo reservado na rotina.', tamanho: 'Escolas da rede',
    semEla: 'O que se aprende no curso tem menos chance de virar prática no dia a dia da escola.' },
  // A11 · 1.3 recursos e plataformas
  { id: 'l13.plataformas-digitais-de-formacao', estado: R, resumo: 'plataforma digital de formação', mudaNaPratica: 'Um ambiente online reúne aulas, material e registro de participação.', tamanho: 'Professores em formação',
    semEla: 'A parte online depende de ferramentas avulsas, e o registro da participação fica disperso.' },
  { id: 'l13.ferramentas-e-licencas-de-ia-para-a-formacao', estado: R, resumo: 'ferramentas de IA para praticar', mudaNaPratica: 'O professor pratica com ferramentas de IA licenciadas durante o curso.', tamanho: 'Professores em formação',
    semEla: 'O professor aprende sobre IA sem praticar com as ferramentas que vai encontrar.' },
  { id: 'l13.materiais-e-ambientes-praticos-de-ia', estado: R, resumo: 'materiais práticos de IA', mudaNaPratica: 'Atividades e ambientes prontos para o professor experimentar com a turma.', tamanho: 'Professores em formação',
    semEla: 'Cada formador prepara a prática por conta própria, com resultados desiguais.' },
  // A11 · 1.4 avaliação e certificação
  { id: 'l14.avaliacoes-de-competencias-em-ia', estado: R, resumo: 'avaliação de competências', mudaNaPratica: 'Mede o que o professor sabe fazer, e não só a presença.', tamanho: 'Todos os formados',
    semEla: 'O plano registra quem concluiu, mas não sabe o que o professor aprendeu.' },
  { id: 'l14.certificacao-profissional', estado: R, resumo: 'certificação profissional', mudaNaPratica: 'O curso concluído conta para a carreira do professor.', tamanho: 'Todos os formados',
    semEla: 'O curso não conta na carreira, o que reduz o incentivo para concluir.' },
  { id: 'l14.credenciais-digitais', estado: R, resumo: 'credencial digital', mudaNaPratica: 'O professor recebe um comprovante digital que pode apresentar em outras redes.', tamanho: 'Todos os formados',
    semEla: 'A formação concluída fica sem um comprovante fácil de verificar.' },
  // A11 · 1.5 desenvolvimento contínuo e apoio
  { id: 'l15.cursos-de-reciclagem-e-comunidades-de-aprendizagem', estado: R, resumo: 'atualização e comunidades', mudaNaPratica: 'Encontros periódicos e grupos de professores mantêm o conhecimento em dia.', tamanho: 'Professores formados',
    semEla: 'O tema muda rápido, e o plano termina sem prever como o professor se atualiza.' },
  { id: 'l15.mentoria-e-coaching', estado: R, resumo: 'mentoria', mudaNaPratica: 'Um colega mais experiente acompanha o professor depois do curso.', tamanho: 'Professores formados',
    oQueFazer: 'Selecionar mentores, formar o grupo e marcar encontros durante o ano.', entregas: ['Mentores formados', 'Calendário de encontros', 'Registro das visitas'], aceite: ['Cada professor teve ao menos dois encontros'],
    dependeDe: ['Curso de professores', 'Tempo liberado pela rede'], aPreencher: ['Número de mentores', 'Horas por professor'],
    semEla: 'O plano forma os professores, mas não acompanha a mudança na sala de aula.' },
  { id: 'l15.apoio-tecnico-e-pedagogico', estado: R, resumo: 'apoio técnico e pedagógico', mudaNaPratica: 'Uma equipe responde às dúvidas dos professores enquanto aplicam o que aprenderam.', tamanho: 'Escolas da rede',
    semEla: 'As dúvidas que surgem na sala de aula ficam sem a quem recorrer.' },
];
