import { limparCodigoDeReserva } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState, type SyntheticEvent } from 'react';
import type { EnvioDoCodigo } from '../dados/useSegundaConfirmacao';
import { AvisoDoCodigo } from './AvisoDoCodigo';
import { CampoDoCodigo } from './CampoDoCodigo';
import {
  AcoesDaSegundaConfirmacao,
  BOTAO_PRINCIPAL,
  CabecalhoDaSegundaConfirmacao,
  LINK_DE_TEXTO,
} from './CabecalhoDaSegundaConfirmacao';

export const ERRO_DO_CODIGO_DE_RESERVA_INCOMPLETO =
  'Digite as 10 letras e números do código de reserva (ex.: K7M2P-9X4QR).';

export function FormularioDoCodigoDeReserva(props: {
  readonly envio: EnvioDoCodigo;
  readonly aoUsar: (codigo: string) => void;
  readonly aoVoltar: () => void;
}) {
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | undefined>(undefined);

  function enviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    const limpo = limparCodigoDeReserva(codigo);
    setErro(limpo === undefined ? ERRO_DO_CODIGO_DE_RESERVA_INCOMPLETO : undefined);
    if (limpo !== undefined) props.aoUsar(limpo);
  }

  return (
    <form noValidate onSubmit={enviar} className="flex grow flex-col gap-3.5">
      <CabecalhoDaSegundaConfirmacao titulo="Código de reserva">
        Sem o celular? Digite um dos 8 códigos de reserva que você guardou. Depois, ligue o app autenticador de novo com
        um QR code.
      </CabecalhoDaSegundaConfirmacao>
      {props.envio.tipo === 'recusado' ? <AvisoDoCodigo erro={props.envio.erro} tipo="reserva" /> : null}
      <CampoDoCodigo
        tipo="reserva"
        rotulo="Código de reserva"
        exibicaoDoRotulo="so_leitor_de_tela"
        valor={codigo}
        erro={erro}
        aoMudar={setCodigo}
      />
      <AcoesDaSegundaConfirmacao>
        <Botao
          type="submit"
          carregando={props.envio.tipo === 'enviando'}
          textoCarregando="Conferindo…"
          className={BOTAO_PRINCIPAL}
        >
          Usar código de reserva
        </Botao>
        <Botao variante="texto" onClick={props.aoVoltar} className={LINK_DE_TEXTO}>
          Voltar para o código do app
        </Botao>
      </AcoesDaSegundaConfirmacao>
    </form>
  );
}
