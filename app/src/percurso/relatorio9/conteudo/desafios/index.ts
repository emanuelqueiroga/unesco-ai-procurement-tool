// Relatório dinâmico: registro dos capítulos de desafio com conteúdo cadastrado.
import type { ConteudoDesafio, IdDesafio } from '../../tipos';
import { G21 } from './G21';
import { G22 } from './G22';
import { G23 } from './G23';
import { A11 } from './A11';
import { A12 } from './A12';
import { A16 } from './A16';
export const DESAFIOS: Partial<Record<IdDesafio, ConteudoDesafio>> = { G21, G22, G23, A11, A12, A16 };
