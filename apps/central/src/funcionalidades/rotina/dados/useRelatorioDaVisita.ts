import { criarSalvarRelatorioDaVisita, type FalhaAoSalvarRelatorio } from '@central/aplicacao';
import type { Visita } from '@central/dominio';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { textoDaFalha, type SituacaoDoEnvio } from '../../comum';

function textoAoSalvar(falha: FalhaAoSalvarRelatorio): string {
  switch (falha.codigo) {
    case 'relatorio_mudou':
      return 'O relatório mudou em outro lugar depois que você abriu esta tela. Nada foi gravado. O seu texto continua aqui: copie, atualize a tela e junte os dois.';
    case 'registro_desatualizado':
      return 'A visita mudou enquanto o relatório era salvo. Nada foi gravado. O seu texto continua aqui: salve de novo.';
    case 'visita_ilegivel':
    case 'visita_nao_encontrada':
      return 'Não foi possível conferir a visita antes de salvar. Nada foi gravado e o seu texto continua aqui.';
    case 'sem_conexao':
    case 'falha_no_servidor':
    case 'sem_permissao':
    case 'recusado':
      return textoDaFalha(falha);
  }
}

export function useRelatorioDaVisita(visita: Visita, aoGravar: () => void) {
  const { gestao } = useCasosDeUso();
  const [{ texto, lido }, setRascunho] = useState({ texto: visita.relatorio, lido: visita.relatorio });
  const [situacao, setSituacao] = useState<SituacaoDoEnvio>({ tipo: 'parado' });
  const salvar = () => {
    setSituacao({ tipo: 'enviando' });
    void criarSalvarRelatorioDaVisita(gestao)({ visitaId: visita.id, lido, editado: texto }).then((salvo) => {
      if (!salvo.ok) {
        setSituacao({ tipo: 'falhou', texto: textoAoSalvar(salvo.erro) });
        return;
      }
      setRascunho((agora) =>
        agora.texto === texto ? { texto: salvo.valor, lido: salvo.valor } : { texto: agora.texto, lido: texto },
      );
      setSituacao({ tipo: 'gravado' });
      aoGravar();
    });
  };
  return {
    texto,
    mudado: texto !== lido,
    situacao,
    escrever: (novo: string) => {
      setRascunho((agora) => ({ ...agora, texto: novo }));
    },
    salvar,
  };
}
