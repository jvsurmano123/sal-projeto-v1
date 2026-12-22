import type { ConteudoDoRoteiroDeVisita } from '@central/dominio';
import { useState } from 'react';
import {
  apagarCopiaDoRoteiro,
  guardarCopiaDoRoteiro,
  lerCopiaDoRoteiro,
  type CopiaDoRoteiro,
} from './copiaDoRoteiro.ts';
import { roteiroParaEditar, roteiroParaGravar, type RoteiroEmEdicao } from './roteiroEmEdicao.ts';

export type OQueSaiu = { readonly texto: string; readonly antes: RoteiroEmEdicao };

type EstadoDaEdicao = {
  readonly roteiro: RoteiroEmEdicao;
  readonly origem: 'servidor' | 'copia';
  readonly emDuvida: CopiaDoRoteiro | null;
  readonly saiu: OQueSaiu | null;
};

function assinatura(roteiro: RoteiroEmEdicao): string {
  return JSON.stringify(roteiroParaGravar(roteiro));
}

function partida(inicial: RoteiroEmEdicao, copia: CopiaDoRoteiro | null): EstadoDaEdicao {
  const doServidor: EstadoDaEdicao = { roteiro: inicial, origem: 'servidor', emDuvida: null, saiu: null };
  if (copia === null || assinatura(copia.roteiro) === assinatura(inicial)) return doServidor;
  if (copia.base !== assinatura(inicial)) return { ...doServidor, emDuvida: copia };
  return { ...doServidor, roteiro: copia.roteiro, origem: 'copia' };
}

export function useRoteiroEmEdicao(conteudoInicial: ConteudoDoRoteiroDeVisita, autorId: string | null) {
  const inicial = roteiroParaEditar(conteudoInicial);
  const [estado, setEstado] = useState(() => partida(inicial, lerCopiaDoRoteiro(autorId)));

  const guardar = (roteiro: RoteiroEmEdicao) => {
    const base = assinatura(inicial);
    if (assinatura(roteiro) === base) apagarCopiaDoRoteiro(autorId);
    else guardarCopiaDoRoteiro(autorId, { base, roteiro });
  };

  const mudar = (roteiro: RoteiroEmEdicao, saiu: OQueSaiu | null = null) => {
    guardar(roteiro);
    setEstado((anterior) => ({ ...anterior, roteiro, saiu }));
  };

  return {
    ...estado,
    mudar,
    tirar: (roteiro: RoteiroEmEdicao, texto: string) => {
      mudar(roteiro, { texto, antes: estado.roteiro });
    },
    usarCopia: (copia: CopiaDoRoteiro) => {
      guardar(copia.roteiro);
      setEstado({ roteiro: copia.roteiro, origem: 'copia', emDuvida: null, saiu: null });
    },
    descartarCopia: () => {
      apagarCopiaDoRoteiro(autorId);
      const antes = estado.emDuvida?.roteiro ?? estado.roteiro;
      const saiu = { texto: 'Alterações descartadas.', antes };
      setEstado({ roteiro: inicial, origem: 'servidor', emDuvida: null, saiu });
    },
    aoGuardarNoServidor: () => {
      apagarCopiaDoRoteiro(autorId);
      setEstado((anterior) => ({ ...anterior, origem: 'servidor' }));
    },
  };
}

export type EdicaoDoRoteiro = ReturnType<typeof useRoteiroEmEdicao>;
