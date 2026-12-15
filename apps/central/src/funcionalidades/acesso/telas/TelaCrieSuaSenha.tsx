import { Botao } from '@central/ui';
import { useEffect, useState, type SyntheticEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { CAMINHO_DE_ENTRAR } from '../caminhos';
import { AvisoDeAcesso } from '../componentes/AvisoDeAcesso';
import { useSenhaNova } from '../componentes/CamposDaSenhaNova';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import { lerEstadoDoPrimeiroAcesso, type EstadoDoPrimeiroAcesso } from '../dados/estadoDoPrimeiroAcesso';
import { usePrimeiroAcesso, type SituacaoDoPrimeiroAcesso } from '../dados/usePrimeiroAcesso';

export const prancheta = 'T-002' as const;

const LINK = 'flex min-h-11 items-center justify-center text-sm font-medium text-primary hover:underline';
const BOTAO = 'h-14 w-full justify-center text-base md:h-12';

export const TEXTO_DO_PRIMEIRO_ACESSO_RECUSADO =
  'Usuário ou código não confere, ou é preciso esperar alguns minutos. Confira com o dono da fazenda.';

function AvisoDoPrimeiroAcesso({ situacao }: { readonly situacao: SituacaoDoPrimeiroAcesso }) {
  if (situacao.tipo === 'criada_sem_entrar') {
    return (
      <p role="status" className="border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm leading-5">
        Senha criada. Volte para entrar e use o nome de usuário com a senha nova.
      </p>
    );
  }
  if (situacao.tipo !== 'recusado') return null;
  if (situacao.codigo === 'sem_conexao') {
    return (
      <AvisoDeAcesso tom="offline" titulo="Sem sinal">
        Criar a senha precisa de internet. Confira a conexão e tente de novo.
      </AvisoDeAcesso>
    );
  }
  if (situacao.codigo === 'senha_fraca') {
    return (
      <AvisoDeAcesso tom="perigo" titulo="Senha fraca">
        Escolha outra senha, mais longa e difícil de adivinhar.
      </AvisoDeAcesso>
    );
  }
  return (
    <AvisoDeAcesso tom="perigo" titulo="Não deu para criar a senha">
      {TEXTO_DO_PRIMEIRO_ACESSO_RECUSADO}
    </AvisoDeAcesso>
  );
}

function FormularioDoPrimeiroAcesso({ pedido }: { readonly pedido: EstadoDoPrimeiroAcesso }) {
  const senhaNova = useSenhaNova();
  const { situacao, criar } = usePrimeiroAcesso(pedido);
  const enviar = (evento: SyntheticEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (senhaNova.validar()) criar(senhaNova.senha);
  };
  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-4">
      <AvisoDoPrimeiroAcesso situacao={situacao} />
      <p className="text-sm leading-5 text-foreground">
        Usuário <span className="font-semibold">{pedido.usuario}</span>
      </p>
      {senhaNova.campos}
      <Botao
        type="submit"
        className={BOTAO}
        disabled={situacao.tipo === 'criada_sem_entrar'}
        carregando={situacao.tipo === 'criando'}
        textoCarregando="Criando…"
      >
        Criar a senha e entrar
      </Botao>
    </form>
  );
}

export function TelaCrieSuaSenha() {
  const local = useLocation();
  const navegar = useNavigate();
  const [pedido] = useState(() => lerEstadoDoPrimeiroAcesso(local.state));
  useEffect(() => {
    if (local.state !== null) void navegar(local.pathname, { replace: true, state: null });
  }, [local.pathname, local.state, navegar]);
  if (pedido === undefined) return <Navigate replace to={CAMINHO_DE_ENTRAR} />;
  return (
    <MolduraDeAcesso>
      <div className="flex flex-col gap-5 md:gap-6">
        <CabecalhoDeAcesso titulo="Crie sua senha">
          É o seu primeiro acesso. Escolha uma senha só sua: o código provisório deixa de valer.
        </CabecalhoDeAcesso>
        <FormularioDoPrimeiroAcesso pedido={pedido} />
        <Link replace to={CAMINHO_DE_ENTRAR} className={LINK}>
          Voltar para entrar
        </Link>
      </div>
    </MolduraDeAcesso>
  );
}
