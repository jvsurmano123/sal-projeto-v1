import type { CodigosDeReserva } from '@central/aplicacao';
import type { GeracaoDosCodigos } from '../dados/useCodigosDeReserva';
import { Botao } from '@central/ui';
import { AvisoDeAcesso } from './AvisoDeAcesso';
import {
  AcoesDaSegundaConfirmacao,
  BOTAO_PRINCIPAL,
  CabecalhoDaSegundaConfirmacao,
} from './CabecalhoDaSegundaConfirmacao';

function ListaDeCodigos({ codigos }: { readonly codigos: ReadonlyArray<string> }) {
  return (
    <ol aria-label="Códigos de reserva" className="grid grid-cols-2 gap-px border border-border bg-border">
      {codigos.map((codigo) => (
        <li
          key={codigo}
          className="bg-card px-3 py-2.5 text-center text-base leading-6 font-semibold tracking-[0.05em] text-foreground tabular-nums"
        >
          {codigo}
        </li>
      ))}
    </ol>
  );
}

export function GuardarCodigosDeReserva(props: {
  readonly codigos: CodigosDeReserva;
  readonly geracao: GeracaoDosCodigos;
  readonly aoGerarDeNovo: () => void;
  readonly aoContinuar: () => void;
}) {
  return (
    <div className="flex grow flex-col gap-3.5">
      <CabecalhoDaSegundaConfirmacao titulo="Guarde os códigos de reserva">
        App autenticador ligado. Se perder o celular, cada código abaixo entra uma vez no lugar do app.
      </CabecalhoDaSegundaConfirmacao>
      {props.codigos.tipo === 'gerados' ? (
        <>
          <ListaDeCodigos codigos={props.codigos.codigos} />
          <p className="bg-secondary px-3 py-2.5 text-[13px] leading-[18px] text-muted-foreground">
            Eles aparecem só agora. Anote ou imprima e guarde longe do celular.
          </p>
        </>
      ) : (
        <>
          <AvisoDeAcesso tom="perigo" titulo="Não deu para gerar os códigos de reserva">
            O app autenticador já está ligado. Tente gerar os códigos de novo para ter como entrar se perder o celular.
          </AvisoDeAcesso>
          <Botao
            variante="secundario"
            carregando={props.geracao === 'gerando'}
            textoCarregando="Gerando…"
            onClick={props.aoGerarDeNovo}
            className={BOTAO_PRINCIPAL}
          >
            Gerar os códigos de novo
          </Botao>
        </>
      )}
      <AcoesDaSegundaConfirmacao>
        <Botao onClick={props.aoContinuar} className={BOTAO_PRINCIPAL}>
          {props.codigos.tipo === 'gerados' ? 'Já guardei os códigos' : 'Continuar sem os códigos'}
        </Botao>
      </AcoesDaSegundaConfirmacao>
    </div>
  );
}
