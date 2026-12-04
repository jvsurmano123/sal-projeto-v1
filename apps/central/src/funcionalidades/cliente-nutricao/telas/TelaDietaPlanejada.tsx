import type { DadosDaDietaDaTelaDeNutricao } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { EditorDaDieta } from '../componentes/EditorDaDieta.tsx';

export const prancheta = 'T-223' as const;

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
      setErro('Não foi possível gravar a dieta. Confira os campos e tente de novo.');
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
