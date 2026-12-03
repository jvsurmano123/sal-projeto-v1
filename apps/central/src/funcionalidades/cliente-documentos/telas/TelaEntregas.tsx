import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DialogoDeEntrega } from '../componentes/DialogoDeEntrega.tsx';
import { TabelaDeEntregas } from '../componentes/TabelaDeEntregas.tsx';
import { VersoesDaEntrega } from '../componentes/VersoesDaEntrega.tsx';

export const prancheta = 'T-270' as const;

export function TelaEntregas() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.documentos.entregas);
  const [entregando, setEntregando] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-270"
      titulo="Entregas"
      descricao={
        leitura.estado.tipo === 'pronta'
          ? `${String(leitura.estado.dados.totalNoAno)} entregas em ${String(leitura.estado.dados.ano)}`
          : undefined
      }
      leitura={leitura}
      acoes={
        <Botao
          onClick={() => {
            setEntregando('sim');
          }}
        >
          Entregar
        </Botao>
      }
    >
      {(conteudo) => (
        <>
          <TabelaDeEntregas entregas={conteudo.entregas} aoAgir={simular} />
          <VersoesDaEntrega rascunho={conteudo.rascunho} />
          {entregando === 'sim' ? (
            <DialogoDeEntrega
              rascunho={conteudo.rascunho}
              aoFechar={() => {
                setEntregando('nao');
              }}
              aoConfirmar={() => {
                simular();
                setEntregando('nao');
              }}
            />
          ) : null}
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
