import type { ConfiguracaoDoAutenticador, FalhaDeConexao } from '@central/aplicacao';
import { limparCodigoDoAutenticador } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState, type SyntheticEvent } from 'react';
import type { LeituraDaConfiguracao } from '../dados/useConfiguracaoDoAutenticador';
import type { EnvioDoCodigo } from '../dados/useSegundaConfirmacao';
import { AvisoDeAcesso } from './AvisoDeAcesso';
import { AvisoDoCodigo } from './AvisoDoCodigo';
import { CampoDoCodigo } from './CampoDoCodigo';
import {
  AcoesDaSegundaConfirmacao,
  BOTAO_PRINCIPAL,
  CabecalhoDaSegundaConfirmacao,
} from './CabecalhoDaSegundaConfirmacao';
import { ERRO_DO_CODIGO_INCOMPLETO } from './FormularioDoCodigo';

const TAMANHO_DO_QR_CODE = 176;

function separarEmBlocos(segredo: string): string {
  return segredo.replace(/(.{4})(?=.)/g, '$1 ');
}

function QrCodeDoAutenticador({ configuracao }: { readonly configuracao: ConfiguracaoDoAutenticador }) {
  return (
    <div className="flex flex-col items-center gap-3 border border-border bg-card p-4">
      <img
        src={configuracao.qrCode}
        width={TAMANHO_DO_QR_CODE}
        height={TAMANHO_DO_QR_CODE}
        alt="QR code para ligar o app autenticador à Central Máxima"
        className="size-44 bg-card"
      />
      <p className="text-center text-[13px] leading-[18px] text-muted-foreground">
        Não consegue ler? Digite esta chave no app:
        <span className="mt-1 block font-semibold tracking-[0.05em] text-foreground tabular-nums select-all">
          {separarEmBlocos(configuracao.segredo)}
        </span>
      </p>
    </div>
  );
}

function EsperaDoQrCode() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col items-center gap-3 border border-border bg-card p-4">
      <span className="sr-only">Preparando o QR code…</span>
      <div aria-hidden className="size-44 animate-pulse bg-secondary [animation-duration:1.5s]" />
      <div aria-hidden className="h-9 w-full animate-pulse bg-secondary [animation-duration:1.5s]" />
    </div>
  );
}

function FalhaDoQrCode({
  erro,
  aoTentarDeNovo,
}: {
  readonly erro: FalhaDeConexao;
  readonly aoTentarDeNovo: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {erro.codigo === 'sem_conexao' ? (
        <AvisoDeAcesso tom="offline" titulo="Sem sinal">
          Ligar o app autenticador precisa de internet. Confira a conexão e tente de novo.
        </AvisoDeAcesso>
      ) : (
        <AvisoDeAcesso tom="perigo" titulo="Não deu para preparar o QR code">
          O servidor não respondeu. Tente de novo em alguns minutos.
        </AvisoDeAcesso>
      )}
      <Botao variante="secundario" onClick={aoTentarDeNovo} className={BOTAO_PRINCIPAL}>
        Tentar novamente
      </Botao>
    </div>
  );
}

export function ConfigurarAutenticador(props: {
  readonly leitura: LeituraDaConfiguracao;
  readonly envio: EnvioDoCodigo;
  readonly aoTentarDeNovo: () => void;
  readonly aoConfirmar: (fatorId: string, codigo: string) => void;
}) {
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | undefined>(undefined);
  const { leitura } = props;

  function enviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (leitura.tipo !== 'pronta') return;
    const limpo = limparCodigoDoAutenticador(codigo);
    setErro(limpo === undefined ? ERRO_DO_CODIGO_INCOMPLETO : undefined);
    if (limpo !== undefined) props.aoConfirmar(leitura.configuracao.fatorId, limpo);
  }

  return (
    <form noValidate onSubmit={enviar} className="flex grow flex-col gap-3.5">
      <CabecalhoDaSegundaConfirmacao titulo="Ligar o app autenticador">
        Como você acessa muitas fazendas, a Central pede um segundo código. Abra o app autenticador (Google
        Authenticator, Authy…) e leia o QR code com a câmera.
      </CabecalhoDaSegundaConfirmacao>
      {leitura.tipo === 'carregando' ? <EsperaDoQrCode /> : null}
      {leitura.tipo === 'falhou' ? <FalhaDoQrCode erro={leitura.erro} aoTentarDeNovo={props.aoTentarDeNovo} /> : null}
      {leitura.tipo === 'pronta' ? (
        <>
          <QrCodeDoAutenticador configuracao={leitura.configuracao} />
          {props.envio.tipo === 'recusado' ? <AvisoDoCodigo erro={props.envio.erro} tipo="autenticador" /> : null}
          <CampoDoCodigo
            tipo="autenticador"
            rotulo="Código de 6 números que aparece no app"
            exibicaoDoRotulo="visivel"
            valor={codigo}
            erro={erro}
            aoMudar={setCodigo}
          />
          <AcoesDaSegundaConfirmacao>
            <Botao
              type="submit"
              carregando={props.envio.tipo === 'enviando'}
              textoCarregando="Confirmando…"
              className={BOTAO_PRINCIPAL}
            >
              Confirmar
            </Botao>
          </AcoesDaSegundaConfirmacao>
        </>
      ) : null}
    </form>
  );
}
