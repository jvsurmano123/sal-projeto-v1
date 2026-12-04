import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { FormularioDaVisita } from '../../rotina/index.ts';
import { TabelaDeVisitas } from '../componentes/TabelaDeVisitas.tsx';

export const prancheta = 'T-260' as const;

export function TelaVisitas() {
  const { paginaDoCliente, gestao } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.visitas);
  const [abrindo, setAbrindo] = useState<'sim' | 'nao'>('nao');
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
            <FormularioDaVisita
              dia={gestao.hoje()}
              fazendaId={leitura.fazendaId}
              aoFechar={fechar}
              aoGravar={() => {
                fechar();
                leitura.tentarDeNovo();
              }}
            />
          ) : null}
        </>
      )}
    </PaginaDaAba>
  );
}
