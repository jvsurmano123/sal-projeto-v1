import type { ErroDaSegundaConfirmacao } from '@central/aplicacao';
import { LIMITE_DE_CODIGOS_ERRADOS } from '@central/dominio';
import { AvisoDeAcesso } from './AvisoDeAcesso';
import type { TipoDoCodigo } from './CampoDoCodigo';

function tentativasRestantes(errosSeguidos: number): string {
  const restantes = LIMITE_DE_CODIGOS_ERRADOS - errosSeguidos;
  return restantes === 1
    ? 'Resta 1 tentativa antes de pedir para entrar de novo.'
    : `Restam ${String(restantes)} tentativas antes de pedir para entrar de novo.`;
}

const COMO_RESOLVER: Record<TipoDoCodigo, { readonly titulo: string; readonly texto: string }> = {
  autenticador: {
    titulo: 'Código errado',
    texto:
      'Abra o app autenticador, confira o código da Central Máxima e digite antes que ele troque (a cada 30 segundos).',
  },
  reserva: {
    titulo: 'Código de reserva errado',
    texto: 'Confira se digitou um dos 8 códigos que você guardou. Cada código vale uma vez só.',
  },
};

export function AvisoDoCodigo({
  erro,
  tipo,
}: {
  readonly erro: ErroDaSegundaConfirmacao;
  readonly tipo: TipoDoCodigo;
}) {
  switch (erro.codigo) {
    case 'codigo_errado':
      return (
        <AvisoDeAcesso tom="perigo" titulo={COMO_RESOLVER[tipo].titulo}>
          {COMO_RESOLVER[tipo].texto} {tentativasRestantes(erro.errosSeguidos)}
        </AvisoDeAcesso>
      );
    case 'sem_conexao':
      return (
        <AvisoDeAcesso tom="offline" titulo="Sem sinal para confirmar">
          Confirmar o código precisa de internet. Confira a conexão e tente de novo.
        </AvisoDeAcesso>
      );
    case 'falha_no_servidor':
      return (
        <AvisoDeAcesso tom="perigo" titulo="Não deu para confirmar agora">
          O servidor não respondeu. Tente de novo em alguns minutos.
        </AvisoDeAcesso>
      );
    case 'codigo_incompleto':
    case 'novo_login':
      return null;
  }
}
