import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { CorpoDasEntregas } from '../componentes/CorpoDasEntregas.tsx';
import { DialogoDeEntrega } from '../componentes/DialogoDeEntrega.tsx';

export const prancheta = 'T-270' as const;

export function TelaEntregas() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.documentos.entregas);
  const [entregando, setEntregando] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba sobretitulo="T-270" titulo="Entregas" leitura={leitura}>
      {(conteudo) => (
        <>
          <CorpoDasEntregas
            conteudo={conteudo}
            aoEmitir={() => {
              setEntregando('sim');
            }}
          />
          {entregando === 'sim' ? (
            <DialogoDeEntrega
              rascunho={conteudo.rascunho}
              aoCopiar={simular}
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
