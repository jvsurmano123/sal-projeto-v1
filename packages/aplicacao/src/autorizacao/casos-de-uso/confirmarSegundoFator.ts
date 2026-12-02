import { confiarNoAparelhoAte, falha, limparCodigoDoAutenticador, sucesso, type Resultado } from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { Autenticador, ConfiancaNoAparelho, SegundoFator } from '../portas.ts';
import { recusarCodigo, type ErroDaSegundaConfirmacao } from './codigoErrado.ts';

export type ComandoDeConfirmarSegundoFator = {
  readonly codigo: string;
  readonly confiarNoAparelho: boolean;
  readonly errosAnteriores: number;
};

export type DependenciasDeConfirmarSegundoFator = {
  readonly autenticador: Autenticador;
  readonly segundoFator: SegundoFator;
  readonly confianca: ConfiancaNoAparelho;
  readonly relogio: Relogio;
};

export function criarConfirmarSegundoFator(dependencias: DependenciasDeConfirmarSegundoFator) {
  return async function confirmarSegundoFator(
    comando: ComandoDeConfirmarSegundoFator,
  ): Promise<Resultado<null, ErroDaSegundaConfirmacao>> {
    const codigo = limparCodigoDoAutenticador(comando.codigo);
    if (codigo === undefined) return falha({ codigo: 'codigo_incompleto' });
    const sessao = await dependencias.autenticador.lerSessao();
    if (sessao.tipo !== 'ativa') return falha({ codigo: 'novo_login' });
    const estado = await dependencias.segundoFator.lerEstado();
    if (!estado.ok) return estado;
    if (estado.valor.fatorConfirmadoId === undefined) return falha({ codigo: 'falha_no_servidor' });
    const confirmacao = await dependencias.segundoFator.confirmarCodigo(estado.valor.fatorConfirmadoId, codigo);
    if (!confirmacao.ok) return recusarCodigo(confirmacao.erro, comando.errosAnteriores, dependencias.autenticador);
    if (comando.confiarNoAparelho) {
      dependencias.confianca.confiarAte(sessao.sessao.usuarioId, confiarNoAparelhoAte(dependencias.relogio.agora()));
    }
    return sucesso(null);
  };
}
