import type { SituacaoDoTermo } from '@central/dominio';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura, type ErroDaLeitura } from '../../comum';
import { CAMINHO_DE_ENTRAR } from '../caminhos';
import { ConteudoDoTermo } from '../componentes/ConteudoDoTermo';
import { EsperaDoAcesso } from '../componentes/EsperaDoAcesso';
import { FalhaAoConferirAcesso } from '../componentes/FalhaAoConferirAcesso';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';

export const prancheta = 'T-006' as const;

const LINK = 'flex min-h-11 items-center justify-center text-sm font-medium text-primary hover:underline';

function useSituacaoDoTermo() {
  const { acesso } = useCasosDeUso();
  return useLeitura(acesso.termo.lerSituacao);
}

function Falha({ erro, aoTentar }: { readonly erro: ErroDaLeitura; readonly aoTentar: () => void }) {
  return (
    <FalhaAoConferirAcesso
      erro={erro.codigo === 'sem_conexao' ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' }}
      aoTentarDeNovo={aoTentar}
    />
  );
}

function textoDoAceite(situacao: SituacaoDoTermo): string {
  if (situacao.tipo !== 'aceito') return 'Não há termo publicado.';
  const dia = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(situacao.aceitoEm),
  );
  return `Você aceitou a versão ${String(situacao.versao)} em ${dia}. Se o termo mudar, pedimos de novo.`;
}

export function PortaoDoTermo({ children }: { readonly children: ReactNode }) {
  const { situacao, atualizar } = useSituacaoDoTermo();
  if (situacao.tipo === 'pronta' && situacao.valor.tipo !== 'pendente') return children;
  return (
    <MolduraDeAcesso>
      {situacao.tipo === 'carregando' ? <EsperaDoAcesso /> : null}
      {situacao.tipo === 'falhou' ? <Falha erro={situacao.erro} aoTentar={atualizar} /> : null}
      {situacao.tipo === 'pronta' && situacao.valor.tipo === 'pendente' ? (
        <ConteudoDoTermo termo={situacao.valor.termo} aoAceitar={atualizar} />
      ) : null}
    </MolduraDeAcesso>
  );
}

export function TelaTermoDeUso() {
  const { situacao, atualizar } = useSituacaoDoTermo();
  const navegar = useNavigate();
  return (
    <MolduraDeAcesso>
      {situacao.tipo === 'carregando' ? <EsperaDoAcesso /> : null}
      {situacao.tipo === 'falhou' ? (
        <div className="flex flex-col gap-4">
          <Falha erro={situacao.erro} aoTentar={atualizar} />
          <Link to={CAMINHO_DE_ENTRAR} className={LINK}>
            Entrar na Central
          </Link>
        </div>
      ) : null}
      {situacao.tipo === 'pronta' && situacao.valor.tipo === 'pendente' ? (
        <ConteudoDoTermo
          termo={situacao.valor.termo}
          aoAceitar={() => {
            void navegar('/', { replace: true });
          }}
        />
      ) : null}
      {situacao.tipo === 'pronta' && situacao.valor.tipo !== 'pendente' ? (
        <div className="flex flex-col gap-4">
          <CabecalhoDeAcesso titulo="Termo de uso">{textoDoAceite(situacao.valor)}</CabecalhoDeAcesso>
          <Link to="/" className={LINK}>
            Continuar
          </Link>
        </div>
      ) : null}
    </MolduraDeAcesso>
  );
}
