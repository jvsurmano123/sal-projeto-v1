import type { CampoNoAparelho } from '@central/aplicacao';
import { cochoJaLancadoNoDia, type CochoJaLancado, type ParadaDaRota } from '@central/dominio';
import { useState } from 'react';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { guardadasNoCocho } from './distribuicaoGuardada.ts';
import { textoDoGuardado, type EscolhaNoCocho } from './textosDoCochoJaLancado.ts';
import type { SituacaoDoSalvar } from './useSalvarLancamento.ts';

export type CochoNoDia = {
  readonly avisoDoGuardado: string | null;
  readonly jaLancado: CochoJaLancado | null;
  readonly fuso: string;
  readonly escolha: EscolhaNoCocho | null;
  readonly aoEscolher: (escolha: EscolhaNoCocho) => void;
  readonly fixarAoSalvar: () => void;
};

type EscolhaFeita = { readonly escolha: EscolhaNoCocho; readonly sobreId: string };

export function useCochoNoDia({ cocho, suplemento }: ParadaDaRota, situacao: SituacaoDoSalvar): CochoNoDia {
  const { campo: campoAtual, perfil, diaDoLancamento: dia } = useFazendaNoCampo();
  const [campoAoSalvar, setCampoAoSalvar] = useState<CampoNoAparelho>(campoAtual);
  const [feita, setFeita] = useState<EscolhaFeita | null>(null);
  const salvandoOuSalvo = situacao.tipo === 'salvando' || situacao.tipo === 'salvo';
  const campo = salvandoOuSalvo ? campoAoSalvar : campoAtual;
  const { usuario } = perfil;
  const pedido = { cochoId: cocho.id, suplementoId: suplemento.id, dia, usuario };
  const jaLancado = cochoJaLancadoNoDia(campo.foto, pedido);
  const { fuso } = campo.foto;
  return {
    avisoDoGuardado: textoDoGuardado(guardadasNoCocho(campo, cocho.id, dia), { fuso, usuarioId: usuario.id }),
    jaLancado,
    fuso,
    escolha: feita !== null && feita.sobreId === jaLancado?.ultimo.id ? feita.escolha : null,
    aoEscolher: (escolha) => {
      if (jaLancado !== null) setFeita({ escolha, sobreId: jaLancado.ultimo.id });
    },
    fixarAoSalvar: () => {
      setCampoAoSalvar(campoAtual);
    },
  };
}

export function corrigeLancamentoId({ jaLancado, escolha }: CochoNoDia): string | undefined {
  return jaLancado !== null && escolha === 'corrigir' ? jaLancado.ultimo.id : undefined;
}
