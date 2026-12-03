import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DialogoComMotivo } from '../componentes/DialogoSimples.tsx';
import { TabelaDeVisitas } from '../componentes/TabelaDeVisitas.tsx';

export const prancheta = 'T-260' as const;

export function TelaVisitas() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.visitas);
  const [abrindo, setAbrindo] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  const fechar = () => {
    setAbrindo('nao');
  };
  return (
    <PaginaDaAba
      sobretitulo="T-260"
      titulo="Visitas e relatórios"
      leitura={leitura}
      acoes={
        <Botao
          onClick={() => {
            setAbrindo('sim');
          }}
        >
          + Nova visita
        </Botao>
      }
    >
      {(conteudo) => (
        <>
          <TabelaDeVisitas visitas={conteudo.visitas} />
          {abrindo === 'sim' ? (
            <DialogoComMotivo
              titulo="Nova visita"
              rotuloDoCampo="Assunto da visita"
              textoDoBotao="Agendar visita"
              exigeMotivo="sim"
              mensagemDaFalta="Informe o assunto"
              aoFechar={fechar}
              aoConfirmar={() => {
                simular();
                fechar();
              }}
            />
          ) : null}
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
