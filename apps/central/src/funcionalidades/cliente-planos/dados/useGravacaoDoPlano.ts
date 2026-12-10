import type { DadosDoPlanoTaticoDaTelaDePlanos, GravacaoDaTela, GravadorDoPlanoTatico } from '@central/aplicacao';
import { useState } from 'react';
import type { useRascunhoDoPlano } from '../componentes/useRascunhoDoPlano.ts';

type Rascunho = ReturnType<typeof useRascunhoDoPlano>;

export type GravacaoDoPlano = {
  readonly gravador: GravadorDoPlanoTatico;
  readonly fazendaId: string;
  readonly recarregar: () => void;
};

const MENSAGENS: Readonly<Record<string, string>> = {
  categoria_fora_do_padrao: 'A categoria da entrada saiu da lista Máxima. Escolha outra.',
  entrada_sem_categoria: 'Escolha a categoria de cada entrada.',
  entrada_acima_da_capacidade: 'Uma entrada passa da capacidade do sistema de terminação.',
  sistema_acima_da_capacidade: 'As entradas do sistema passam da capacidade informada.',
  entrada_com_cabecas_invalidas: 'As cabeças de uma entrada precisam ser um número inteiro maior que zero.',
  falha_ao_publicar: 'Saiu uma versão nova depois que você abriu. Recarregue a tela antes de publicar.',
  falha_ao_salvar: 'O plano mudou depois que você abriu. Recarregue a tela antes de salvar.',
  acao_fora_do_perfil: 'Só o consultor responsável publica o Plano Tático.',
  sem_vinculo_com_a_fazenda: 'Sem vínculo com esta fazenda.',
};

function mensagem(codigo: string) {
  return MENSAGENS[codigo] ?? 'O Plano Tático não foi gravado.';
}

export function useGravacaoDoPlano(
  props: {
    readonly conteudo: DadosDoPlanoTaticoDaTelaDePlanos;
    readonly rascunho: Rascunho;
  },
  gravacao: GravacaoDoPlano | undefined,
) {
  const [erro, setErro] = useState<string | null>(null);
  if (gravacao === undefined) {
    return {
      erro: null,
      salvar: () => {
        setErro('Salvar o Plano Tático só está disponível com os dados da fazenda.');
      },
      publicar: () => {
        setErro('Publicar o Plano Tático só está disponível com os dados da fazenda.');
      },
    };
  }
  const { gravador, fazendaId, recarregar } = gravacao;
  const { conteudo, rascunho } = props;
  const pedido = {
    fazendaId,
    ano: conteudo.ano,
    revisao: conteudo.revisao,
    periodo: conteudo.periodo,
    capacidadeDoConfinamento: conteudo.capacidadeDoConfinamento,
    sistemaDoConfinamento: conteudo.sistemaDoConfinamento,
    sistemas: rascunho.sistemas,
    entradas: rascunho.entradas,
  };
  const concluir = (resposta: Awaited<GravacaoDaTela>) => {
    if (!resposta.ok) {
      setErro(mensagem(resposta.erro.codigo));
      return;
    }
    setErro(null);
    recarregar();
  };
  return {
    erro,
    salvar: () => {
      void gravador.salvarRascunho(pedido).then(concluir);
    },
    publicar: () => {
      void gravador
        .publicar({ ...pedido, versaoEsperada: conteudo.versaoPublicada > 0 ? conteudo.versaoPublicada : null })
        .then(concluir);
    },
  };
}
