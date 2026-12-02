import { limparCodigoDoAutenticador } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState, type SyntheticEvent } from 'react';
import type { AparelhoNaConfirmacao, EnvioDoCodigo } from '../dados/useSegundaConfirmacao';
import { AvisoDoCodigo } from './AvisoDoCodigo';
import { CampoDoCodigo } from './CampoDoCodigo';
import {
  AcoesDaSegundaConfirmacao,
  BOTAO_PRINCIPAL,
  CabecalhoDaSegundaConfirmacao,
  LINK_DE_TEXTO,
} from './CabecalhoDaSegundaConfirmacao';

export const ERRO_DO_CODIGO_INCOMPLETO = 'Digite os 6 números que aparecem no app autenticador.';

export function FormularioDoCodigo(props: {
  readonly envio: EnvioDoCodigo;
  readonly aoConfirmar: (codigo: string, aparelho: AparelhoNaConfirmacao) => void;
  readonly aoUsarCodigoDeReserva: () => void;
}) {
  const [codigo, setCodigo] = useState('');
  const [confiar, setConfiar] = useState(false);
  const [erro, setErro] = useState<string | undefined>(undefined);

  function enviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    const limpo = limparCodigoDoAutenticador(codigo);
    setErro(limpo === undefined ? ERRO_DO_CODIGO_INCOMPLETO : undefined);
    if (limpo !== undefined) props.aoConfirmar(limpo, confiar ? 'confiar_por_30_dias' : 'so_desta_vez');
  }

  return (
    <form noValidate onSubmit={enviar} className="flex grow flex-col gap-3.5">
      <CabecalhoDaSegundaConfirmacao titulo="Segunda confirmação">
        Como você acessa muitas fazendas, pedimos o código do app autenticador (Google Authenticator, Authy…).
      </CabecalhoDaSegundaConfirmacao>
      {props.envio.tipo === 'recusado' ? <AvisoDoCodigo erro={props.envio.erro} tipo="autenticador" /> : null}
      <CampoDoCodigo
        tipo="autenticador"
        rotulo="Código do app autenticador"
        exibicaoDoRotulo="so_leitor_de_tela"
        valor={codigo}
        erro={erro}
        aoMudar={setCodigo}
      />
      <label className="flex min-h-11 items-center gap-2 text-sm leading-[18px] text-muted-foreground">
        <input
          type="checkbox"
          checked={confiar}
          onChange={(evento) => {
            setConfiar(evento.target.checked);
          }}
          className="size-4 shrink-0 accent-primary"
        />
        Confiar neste aparelho por 30 dias
      </label>
      <p className="bg-secondary px-3 py-2.5 text-[13px] leading-[18px] text-muted-foreground">
        Primeira vez? Mostramos um QR code para ligar o app e 8 códigos de reserva para guardar.
      </p>
      <AcoesDaSegundaConfirmacao>
        <Botao
          type="submit"
          carregando={props.envio.tipo === 'enviando'}
          textoCarregando="Confirmando…"
          className={BOTAO_PRINCIPAL}
        >
          Confirmar
        </Botao>
        <Botao variante="texto" onClick={props.aoUsarCodigoDeReserva} className={LINK_DE_TEXTO}>
          Usar um código de reserva
        </Botao>
      </AcoesDaSegundaConfirmacao>
    </form>
  );
}
