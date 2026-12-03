import type { FalhaDoPedidoDeGestao } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { textoDaFalha, type SituacaoDoEnvio } from '../../comum';
import type { MudancaDaCarteira } from './distribuicao.ts';

const TEXTO_DA_RECUSA: Readonly<Record<string, string>> = {
  sem_mudanca: 'Nada mudou nesse cliente.',
  responsavel_igual_ao_secundario: 'O responsável e o secundário precisam ser pessoas diferentes.',
  inicio_no_passado: 'A troca não pode começar no passado.',
  fim_antes_do_inicio: 'O fim precisa ser depois do início.',
  situacao_nao_permite: 'Esse cliente já tem troca temporária ou está sem responsável.',
  registro_recusado: 'O servidor recusou: confira se o consultor é da sua equipe.',
};

function textoDaFalhaDaCarteira(falha: FalhaDoPedidoDeGestao): string {
  return falha.codigo === 'recusado' ? (TEXTO_DA_RECUSA[falha.motivo] ?? textoDaFalha(falha)) : textoDaFalha(falha);
}

export function useEnvioDaCarteira(aoGravar: () => void) {
  const { gestao } = useCasosDeUso();
  const [situacao, setSituacao] = useState<SituacaoDoEnvio>({ tipo: 'parado' });
  const enviar = async (mudancas: ReadonlyArray<MudancaDaCarteira>) => {
    setSituacao({ tipo: 'enviando' });
    for (const mudanca of mudancas) {
      const resultado = await gestao.enviarCarteira({ ...mudanca, chave: gestao.novoId() });
      if (!resultado.ok) {
        setSituacao({ tipo: 'falhou', texto: textoDaFalhaDaCarteira(resultado.erro) });
        aoGravar();
        return;
      }
    }
    setSituacao({ tipo: 'gravado' });
    aoGravar();
  };
  return {
    situacao,
    enviar: (mudancas: ReadonlyArray<MudancaDaCarteira>) => {
      void enviar(mudancas);
    },
  };
}
