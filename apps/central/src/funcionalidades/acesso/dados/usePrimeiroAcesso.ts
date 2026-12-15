import { emailInternoDoUsuario } from '@central/dominio';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import type { EstadoDoPrimeiroAcesso } from './estadoDoPrimeiroAcesso';

export type SituacaoDoPrimeiroAcesso =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'criando' }
  | { readonly tipo: 'recusado'; readonly codigo: string }
  | { readonly tipo: 'criada_sem_entrar' };

export function usePrimeiroAcesso(pedido: EstadoDoPrimeiroAcesso) {
  const { acesso, entrarNaCentral } = useCasosDeUso();
  const navegar = useNavigate();
  const [situacao, setSituacao] = useState<SituacaoDoPrimeiroAcesso>({ tipo: 'parado' });

  async function criar(novaSenha: string) {
    setSituacao({ tipo: 'criando' });
    const criada = await acesso.pessoasSemEmail.primeiroAcesso({
      usuario: pedido.usuario,
      codigo: pedido.codigo,
      novaSenha,
    });
    if (!criada.ok) {
      setSituacao({ tipo: 'recusado', codigo: criada.erro.codigo });
      return;
    }
    const entrou = await entrarNaCentral({ email: emailInternoDoUsuario(pedido.usuario), senha: novaSenha });
    if (!entrou.ok) {
      setSituacao({ tipo: 'criada_sem_entrar' });
      return;
    }
    void navegar(pedido.voltar, { replace: true });
  }

  return {
    situacao,
    criar: (novaSenha: string) => {
      void criar(novaSenha);
    },
  };
}
