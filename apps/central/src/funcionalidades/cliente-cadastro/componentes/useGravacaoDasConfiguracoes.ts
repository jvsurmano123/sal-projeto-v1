import type { GravadorDasConfiguracoesDaFazenda } from '@central/aplicacao';
import { useState } from 'react';

export type AvisoDasConfiguracoes = { readonly tom: 'ok' | 'erro'; readonly texto: string };

type Valores = { readonly pesoDoSacoKg: number; readonly capacidadeDoVeiculoSacos: number };

const MENSAGENS_DA_RECUSA: Readonly<Record<string, string>> = {
  sem_vinculo_com_a_fazenda: 'Você não tem vínculo com esta fazenda.',
  acao_fora_do_perfil: 'Só o administrador da fazenda ou o consultor responsável muda estas configurações.',
  configuracao_de_outra_fazenda: 'As configurações lidas são de outra fazenda. Recarregue a tela.',
  peso_do_saco_fora_da_faixa: 'O peso do saco precisa ficar entre 1 e 100 kg.',
  capacidade_do_veiculo_fora_da_faixa: 'A capacidade passou do limite. Confira o peso do saco e os sacos por viagem.',
  sem_conexao: 'Sem conexão. Nada foi gravado; tente de novo quando a internet voltar.',
};

export function mensagemDaRecusaDasConfiguracoes(codigo: string) {
  return MENSAGENS_DA_RECUSA[codigo] ?? 'Não deu para gravar agora. Nada foi perdido na tela; tente de novo.';
}

export function useGravacaoDasConfiguracoes(props: {
  readonly gravador: GravadorDasConfiguracoesDaFazenda | undefined;
  readonly fazendaId: string;
  readonly recarregar: () => void;
  readonly aoSimular: () => void;
  readonly aoAvisar: (aviso: AvisoDasConfiguracoes) => void;
}) {
  const [salvando, setSalvando] = useState<'sim' | 'nao'>('nao');
  const { gravador, fazendaId, recarregar, aoSimular, aoAvisar } = props;
  if (gravador === undefined) return { salvando, salvar: aoSimular };
  const salvar = async (valores: Valores) => {
    setSalvando('sim');
    const resposta = await gravador.salvar({ fazendaId, ...valores });
    setSalvando('nao');
    if (!resposta.ok) {
      aoAvisar({ tom: 'erro', texto: mensagemDaRecusaDasConfiguracoes(resposta.erro.codigo) });
      return;
    }
    aoAvisar({ tom: 'ok', texto: 'Configurações salvas.' });
    recarregar();
  };
  return {
    salvando,
    salvar: (valores: Valores) => {
      void salvar(valores);
    },
  };
}
