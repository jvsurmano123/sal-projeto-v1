import type { CodigosDeReserva } from '@central/aplicacao';
import type { EtapaDoSegundoFator } from '@central/dominio';
import { useState } from 'react';
import { ConfigurarAutenticador } from '../componentes/ConfigurarAutenticador';
import { FormularioDoCodigo } from '../componentes/FormularioDoCodigo';
import { FormularioDoCodigoDeReserva } from '../componentes/FormularioDoCodigoDeReserva';
import { GuardarCodigosDeReserva } from '../componentes/GuardarCodigosDeReserva';
import { useCodigosDeReserva } from '../dados/useCodigosDeReserva';
import { useConfiguracaoDoAutenticador } from '../dados/useConfiguracaoDoAutenticador';
import { useSegundaConfirmacao, type EnvioDoCodigo } from '../dados/useSegundaConfirmacao';

export const prancheta = 'T-004' as const;

type Passo =
  | { readonly tipo: 'configurar' }
  | { readonly tipo: 'pedir_codigo' }
  | { readonly tipo: 'codigo_de_reserva' }
  | { readonly tipo: 'guardar_codigos'; readonly codigos: CodigosDeReserva };

function PassoDeConfigurar(props: {
  readonly envio: EnvioDoCodigo;
  readonly aoConfirmar: (fatorId: string, codigo: string) => void;
}) {
  const { leitura, tentarDeNovo } = useConfiguracaoDoAutenticador();
  return (
    <ConfigurarAutenticador
      leitura={leitura}
      envio={props.envio}
      aoTentarDeNovo={tentarDeNovo}
      aoConfirmar={props.aoConfirmar}
    />
  );
}

function PassoDeGuardarCodigos(props: { readonly codigos: CodigosDeReserva; readonly aoContinuar: () => void }) {
  const { codigos, geracao, gerarDeNovo } = useCodigosDeReserva(props.codigos);
  return (
    <GuardarCodigosDeReserva
      codigos={codigos}
      geracao={geracao}
      aoGerarDeNovo={gerarDeNovo}
      aoContinuar={props.aoContinuar}
    />
  );
}

export function TelaSegundaConfirmacao(props: {
  readonly etapa: EtapaDoSegundoFator;
  readonly aoConfirmar: () => void;
  readonly aoPedirNovoLogin: () => void;
}) {
  const [passo, setPasso] = useState<Passo>({ tipo: props.etapa });
  const confirmacao = useSegundaConfirmacao(props.aoPedirNovoLogin);

  function irPara(proximo: Passo) {
    confirmacao.limparAviso();
    setPasso(proximo);
  }

  switch (passo.tipo) {
    case 'configurar':
      return (
        <PassoDeConfigurar
          envio={confirmacao.envio}
          aoConfirmar={(fatorId, codigo) => {
            confirmacao.confirmarConfiguracao(fatorId, codigo, (codigos) => {
              irPara({ tipo: 'guardar_codigos', codigos });
            });
          }}
        />
      );
    case 'pedir_codigo':
      return (
        <FormularioDoCodigo
          envio={confirmacao.envio}
          aoConfirmar={(codigo, aparelho) => {
            confirmacao.confirmarCodigo(codigo, aparelho, props.aoConfirmar);
          }}
          aoUsarCodigoDeReserva={() => {
            irPara({ tipo: 'codigo_de_reserva' });
          }}
        />
      );
    case 'codigo_de_reserva':
      return (
        <FormularioDoCodigoDeReserva
          envio={confirmacao.envio}
          aoUsar={(codigo) => {
            confirmacao.usarCodigoDeReserva(codigo, () => {
              irPara({ tipo: 'configurar' });
            });
          }}
          aoVoltar={() => {
            irPara({ tipo: 'pedir_codigo' });
          }}
        />
      );
    case 'guardar_codigos':
      return <PassoDeGuardarCodigos codigos={passo.codigos} aoContinuar={props.aoConfirmar} />;
  }
}
