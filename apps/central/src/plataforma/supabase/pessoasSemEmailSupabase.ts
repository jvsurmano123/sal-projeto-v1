import type { CanalDasPessoasSemEmail } from '@central/aplicacao';
import {
  esquemaDaNovaSenhaProvisoriaGerada,
  esquemaDaPessoaSemEmailCriada,
  esquemaDoPrimeiroAcessoConcluido,
} from '@central/contratos';
import { sucesso } from '@central/dominio';
import { chamar, type ChamadorDeFuncao } from './chamadaDeFuncao.ts';

export function criarCanalDasPessoasSemEmail(
  cliente: ChamadorDeFuncao,
  idDoAparelho: () => string,
): CanalDasPessoasSemEmail {
  return {
    criar: async ({ fazendaId, nome, nomeDeUsuario, perfil, retiros }) => {
      const usuario = nomeDeUsuario?.trim() ?? '';
      const corpo = {
        fazendaId,
        nome,
        perfil,
        retiros: [...retiros],
        ...(usuario === '' ? {} : { nomeDeUsuario: usuario }),
      };
      const feito = await chamar(cliente, { funcao: 'criar-pessoa-sem-email', corpo }, esquemaDaPessoaSemEmailCriada);
      return feito.ok ? sucesso({ nomeDeUsuario: feito.valor.nomeDeUsuario, codigo: feito.valor.codigo }) : feito;
    },
    primeiroAcesso: async ({ usuario, codigo, novaSenha }) => {
      const corpo = { usuario: usuario.trim(), codigo, novaSenha, aparelhoId: idDoAparelho() };
      const feito = await chamar(cliente, { funcao: 'primeiro-acesso', corpo }, esquemaDoPrimeiroAcessoConcluido);
      return feito.ok ? sucesso(null) : feito;
    },
    gerarNovaSenhaProvisoria: async ({ fazendaId, usuarioId }) => {
      const corpo = { fazendaId, usuarioId };
      const feito = await chamar(
        cliente,
        { funcao: 'gerar-nova-senha-provisoria', corpo },
        esquemaDaNovaSenhaProvisoriaGerada,
      );
      return feito.ok ? sucesso({ codigo: feito.valor.codigo }) : feito;
    },
  };
}
