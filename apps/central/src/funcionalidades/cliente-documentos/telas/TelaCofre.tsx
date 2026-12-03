import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { CorpoDoCofre } from '../componentes/CorpoDoCofre.tsx';

export const prancheta = 'T-271' as const;

export function TelaCofre() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.documentos.cofre);
  const [enviando, setEnviando] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-271"
      titulo="Cofre de documentos"
      leitura={leitura}
      acoes={
        <Botao
          onClick={() => {
            setEnviando('sim');
          }}
        >
          Enviar documento
        </Botao>
      }
    >
      {(conteudo) => (
        <>
          <CorpoDoCofre
            conteudo={conteudo}
            enviando={enviando}
            aoFechar={() => {
              setEnviando('nao');
            }}
            aoGuardar={() => {
              simular();
              setEnviando('nao');
            }}
          />
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
