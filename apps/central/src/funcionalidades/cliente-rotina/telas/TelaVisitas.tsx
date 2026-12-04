import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { FormularioDaVisita } from '../../rotina/index.ts';
import { DialogoComMotivo } from '../componentes/DialogoSimples.tsx';
import { TabelaDeVisitas } from '../componentes/TabelaDeVisitas.tsx';

export const prancheta = 'T-260' as const;

export function TelaVisitas() {
  const { paginaDoCliente, gestao } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.visitas);
  const [abrindo, setAbrindo] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  const real = leitura.estado.tipo === 'pronta' && leitura.estado.origem === 'real';
  const fechar = () => {
    setAbrindo('nao');
  };
  const aoGravar = () => {
    fechar();
    leitura.tentarDeNovo();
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
          {abrindo === 'sim' && real ? (
            <FormularioDaVisita
              dia={gestao.hoje()}
              fazendaId={leitura.fazendaId}
              aoFechar={fechar}
              aoGravar={aoGravar}
            />
          ) : null}
          {abrindo === 'sim' && !real ? (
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
