import {
  codigoProvisorioValido,
  conferirPerfilERetiros,
  falha,
  normalizarNomeDeUsuario,
  sucesso,
  sugerirNomeDeUsuario,
  TAMANHO_MINIMO_DA_SENHA,
  validarNomeDeUsuario,
} from '@central/dominio';
import type {
  CanalDasPessoasSemEmail,
  PedidoDaPessoaSemEmailNaFazenda,
  PedidoDoPrimeiroAcessoPeloApp,
} from '../acesso/portas.ts';

export const CODIGO_PROVISORIO_EM_MEMORIA = '482913';
export const NOVO_CODIGO_PROVISORIO_EM_MEMORIA = '615204';

export type PessoasSemEmailEmMemoria = {
  readonly criadas: PedidoDaPessoaSemEmailNaFazenda[];
  readonly primeirosAcessos: PedidoDoPrimeiroAcessoPeloApp[];
  readonly novasSenhas: { readonly fazendaId: string; readonly usuarioId: string }[];
  readonly semEmail: ReadonlyArray<string>;
};

export function criarPessoasSemEmailEmMemoria(semEmail: ReadonlyArray<string> = []): PessoasSemEmailEmMemoria {
  return { criadas: [], primeirosAcessos: [], novasSenhas: [], semEmail };
}

function criarEmMemoria(criadas: PedidoDaPessoaSemEmailNaFazenda[]): CanalDasPessoasSemEmail['criar'] {
  return (pedido) => {
    const conferido = conferirPerfilERetiros(pedido.perfil, pedido.retiros);
    if (!conferido.ok) return Promise.resolve(conferido);
    const nome = validarNomeDeUsuario(pedido.nomeDeUsuario ?? sugerirNomeDeUsuario(pedido.nome));
    if (!nome.ok) return Promise.resolve(nome);
    if (criadas.some((criada) => criada.nomeDeUsuario === nome.valor)) {
      return Promise.resolve(falha({ codigo: 'usuario_em_uso' }));
    }
    criadas.push({ ...pedido, nomeDeUsuario: nome.valor });
    return Promise.resolve(sucesso({ nomeDeUsuario: nome.valor, codigo: CODIGO_PROVISORIO_EM_MEMORIA }));
  };
}

export function criarCanalDasPessoasSemEmailEmMemoria(memoria: PessoasSemEmailEmMemoria): CanalDasPessoasSemEmail {
  return {
    criar: criarEmMemoria(memoria.criadas),
    primeiroAcesso: (pedido) => {
      const valido =
        pedido.codigo === CODIGO_PROVISORIO_EM_MEMORIA &&
        codigoProvisorioValido(pedido.codigo) &&
        pedido.novaSenha.length >= TAMANHO_MINIMO_DA_SENHA;
      if (!valido) return Promise.resolve(falha({ codigo: 'primeiro_acesso_recusado' }));
      memoria.primeirosAcessos.push({ ...pedido, usuario: normalizarNomeDeUsuario(pedido.usuario) });
      return Promise.resolve(sucesso(null));
    },
    gerarNovaSenhaProvisoria: (pedido) => {
      if (!memoria.semEmail.includes(pedido.usuarioId)) {
        return Promise.resolve(falha({ codigo: 'pessoa_nao_encontrada' }));
      }
      memoria.novasSenhas.push(pedido);
      return Promise.resolve(sucesso({ codigo: NOVO_CODIGO_PROVISORIO_EM_MEMORIA }));
    },
  };
}
