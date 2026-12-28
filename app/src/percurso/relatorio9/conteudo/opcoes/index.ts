// Relatório dinâmico: fichas das opções, por id `categoria.chave`.
import type { ConteudoOpcao } from '../../tipos';
import { OPCOES_LETRAMENTO } from './letramento';
import { OPCOES_GOVERNANCA } from './governanca';
export const OPCOES: Record<string, ConteudoOpcao> = Object.fromEntries([...OPCOES_GOVERNANCA, ...OPCOES_LETRAMENTO].map(o => [o.id, o]));
