import type { AcessoACentral } from '@central/dominio';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import {
  CAMINHOS_DA_SENHA,
  CAMINHOS_DE_EXEMPLO_DO_ACESSO,
  caminhoDeVolta,
  motivoDeEntrar,
  type MotivoDeEntrar,
} from '../caminhos';
import { AcessoPeloAppAtual } from '../componentes/AcessoPeloAppAtual';
import { FormularioDeEntrar } from '../componentes/FormularioDeEntrar';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import { useEntrarNaCentral } from '../dados/useEntrarNaCentral';
import { useSairDaCentral } from '../dados/useSairDaCentral';

export const prancheta = 'T-002' as const;

function CabecalhoDeEntrar({ motivo }: { readonly motivo: MotivoDeEntrar | undefined }) {
  switch (motivo) {
    case 'sessao_expirada':
      return (
        <CabecalhoDeAcesso titulo="Precisamos confirmar que é você">
          Sua sessão terminou. Para proteger as fazendas, entre de novo: você volta para a mesma página.
        </CabecalhoDeAcesso>
      );
    case 'codigos_errados':
      return (
        <CabecalhoDeAcesso titulo="Entre de novo">
          Foram 5 códigos errados seguidos. Para proteger as fazendas, entre de novo com o e-mail e a senha e confira o
          código no app autenticador.
        </CabecalhoDeAcesso>
      );
    case undefined:
      return (
        <CabecalhoDeAcesso titulo="Entrar na Central">
          Use o e-mail e a senha que você já usa no app atual.
        </CabecalhoDeAcesso>
      );
  }
}

export function TelaEntrar({
  enderecoDoAppAtual,
  fazendaNaCentral = 'desligada',
}: {
  readonly enderecoDoAppAtual: string;
  readonly fazendaNaCentral?: 'ligada' | 'desligada';
}) {
  const [parametros] = useSearchParams();
  const navegar = useNavigate();
  const [acesso, setAcesso] = useState<AcessoACentral | undefined>(undefined);
  const { estado, entrar } = useEntrarNaCentral((recebido) => {
    if (
      recebido.tipo === 'liberado' ||
      fazendaNaCentral === 'ligada' ||
      caminhoDeVolta(parametros).startsWith('/campo')
    ) {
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
          <Link
            to={CAMINHOS_DA_SENHA.esqueci}
            className="flex min-h-11 items-center justify-center text-sm font-medium text-primary hover:underline"
          >
            Esqueci a senha
          </Link>
          {fazendaNaCentral === 'ligada' ? (
            <Link
              to={CAMINHOS_DE_EXEMPLO_DO_ACESSO.celular}
              className="flex min-h-11 items-center justify-center text-sm font-medium text-primary hover:underline"
            >
              Entrar com celular
            </Link>
          ) : null}
        </div>
      )}
    </MolduraDeAcesso>
  );
}
