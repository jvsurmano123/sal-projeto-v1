import type { FalhaDeConexao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { AvisoDeAcesso } from './AvisoDeAcesso';
import { CabecalhoDeAcesso } from './MolduraDeAcesso';

export function FalhaAoConferirAcesso(props: {
  readonly erro: FalhaDeConexao;
  readonly aoTentarDeNovo: () => void;
  readonly aoAbrirCampo?: (() => void) | undefined;
}) {
  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <CabecalhoDeAcesso titulo="Não deu para conferir o seu acesso">Nada foi alterado na sua conta.</CabecalhoDeAcesso>
      {props.erro.codigo === 'sem_conexao' ? (
        <AvisoDeAcesso tom="offline" titulo="Sem sinal">
          Conferir o acesso precisa de internet. Confira a conexão e tente de novo.
        </AvisoDeAcesso>
      ) : (
        <AvisoDeAcesso tom="perigo" titulo="O servidor não respondeu">
          Tente de novo em alguns minutos.
        </AvisoDeAcesso>
      )}
      {props.aoAbrirCampo === undefined ? null : (
        <>
          <p className="text-base">O que você lançou no campo continua guardado neste aparelho.</p>
          <Botao onClick={props.aoAbrirCampo} className="h-14 w-full justify-center text-base md:h-12">
            Abrir o campo
          </Botao>
        </>
      )}
      <Botao
        variante="secundario"
        onClick={props.aoTentarDeNovo}
        className="h-14 w-full justify-center text-base md:h-12"
      >
        Tentar novamente
      </Botao>
    </div>
  );
}
