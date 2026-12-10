import type { DadosDaDietaDaTelaDeNutricao } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { EditorDaDieta } from '../componentes/EditorDaDieta.tsx';

export const prancheta = 'T-223' as const;

const MENSAGENS: Readonly<Record<string, string>> = {
  dieta_sem_sistema: 'Cadastre pelo menos um sistema de terminação.',
  sistema_sem_fase: 'Cada sistema precisa de pelo menos uma fase.',
  fase_com_dias_invalidos: 'Os dias de cada fase precisam ser um número inteiro maior que zero.',
  fase_com_consumo_invalido: 'O consumo de cada fase precisa ser maior que zero.',
  composicao_nao_soma_100: 'A composição de cada fase precisa somar 100%.',
  ingrediente_sem_composicao: 'Cada ingrediente do sistema precisa aparecer na composição de todas as fases.',
  composicao_com_ingrediente_desconhecido: 'A composição tem ingrediente fora da lista do sistema.',
};

function mensagemDoErro(codigo: string) {
  return MENSAGENS[codigo] ?? 'Não foi possível gravar a dieta. Confira os campos e tente de novo.';
}

function Dieta(props: {
  readonly conteudo: DadosDaDietaDaTelaDeNutricao;
  readonly fazendaId: string;
  readonly aoAtualizar: () => void;
}) {
  const { salvarDietaPlanejada } = useCasosDeUso();
  const [salvando, setSalvando] = useState<'sim' | 'nao'>('nao');
  const [erro, setErro] = useState<string | null>(null);
  const salvar = async (sistemas: DadosDaDietaDaTelaDeNutricao['sistemas']) => {
    setErro(null);
    setSalvando('sim');
    const resultado = await salvarDietaPlanejada({ fazendaId: props.fazendaId, conteudo: { sistemas } });
    setSalvando('nao');
    if (!resultado.ok) {
      setErro(mensagemDoErro(resultado.erro.codigo));
      return;
    }
    props.aoAtualizar();
  };
  return (
    <EditorDaDieta
      sistemas={props.conteudo.sistemas}
      salvando={salvando}
      erro={erro}
      aoSalvar={(sistemas) => {
        void salvar(sistemas);
      }}
    />
  );
}

export function TelaDietaPlanejada() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.nutricao.dietaPlanejada);
  return (
    <PaginaDaAba
      titulo="Dieta planejada"
      descricao="Serve só para projetar a compra de insumos, cruzada com as entradas do Plano Tático (D-122). A mistura do dia a dia continua no MaxSync."
      leitura={leitura}
    >
      {(conteudo) => <Dieta conteudo={conteudo} fazendaId={leitura.fazendaId} aoAtualizar={leitura.tentarDeNovo} />}
    </PaginaDaAba>
  );
}
