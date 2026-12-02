import type { AcessoACentral } from '@central/dominio';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { caminhoDeVolta, motivoDeEntrar, type MotivoDeEntrar } from '../caminhos';
import { AcessoPeloAppAtual } from '../componentes/AcessoPeloAppAtual';
import { FormularioDeEntrar } from '../componentes/FormularioDeEntrar';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import { useEntrarNaCentral } from '../dados/useEntrarNaCentral';
import { useSairDaCentral } from '../dados/useSairDaCentral';

export const prancheta = 'T-002' as const;

function CabecalhoDeEntrar({ motivo }: { readonly motivo: MotivoDeEntrar | undefined }) {
  return motivo === 'sessao_expirada' ? (
    <CabecalhoDeAcesso titulo="Precisamos confirmar que é você">
      Sua sessão terminou. Para proteger as fazendas, entre de novo: você volta para a mesma página.
    </CabecalhoDeAcesso>
  ) : (
    <CabecalhoDeAcesso titulo="Entrar na Central">
      Use o e-mail e a senha que você já usa no app atual.
    </CabecalhoDeAcesso>
  );
}

export function TelaEntrar({ enderecoDoAppAtual }: { readonly enderecoDoAppAtual: string }) {
  const [parametros] = useSearchParams();
  const navegar = useNavigate();
  const [acesso, setAcesso] = useState<AcessoACentral | undefined>(undefined);
  const { estado, entrar } = useEntrarNaCentral((recebido) => {
    if (recebido.tipo === 'liberado') {
      void navegar(caminhoDeVolta(parametros), { replace: true });
      return;
    }
    setAcesso(recebido);
  });
  const { situacao: saida, sair } = useSairDaCentral();

  return (
    <MolduraDeAcesso>
      {acesso?.tipo === 'pelo_app_atual' ? (
        <AcessoPeloAppAtual enderecoDoAppAtual={enderecoDoAppAtual} saida={saida} aoSair={sair} />
      ) : (
        <div className="flex flex-col gap-5 md:gap-6">
          <CabecalhoDeEntrar motivo={motivoDeEntrar(parametros)} />
          <FormularioDeEntrar estado={estado} aoEntrar={entrar} />
        </div>
      )}
    </MolduraDeAcesso>
  );
}
