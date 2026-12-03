import type { ConviteAberto } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useCallback, useState, type SyntheticEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Entrada, useLeitura } from '../../comum';
import { CAMINHO_DE_ENTRAR, CAMINHOS_DE_EXEMPLO_DO_ACESSO } from '../caminhos';
import { AvisoDeAcesso } from '../componentes/AvisoDeAcesso';
import { useSenhaNova } from '../componentes/CamposDaSenhaNova';
import { EsperaDoAcesso } from '../componentes/EsperaDoAcesso';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import {
  textoDaValidade,
  textoDoAceiteRecusado,
  textoDoConviteRecusado,
  textoDoPapel,
  tokenDoConvite,
} from '../textos';

export const prancheta = 'T-005' as const;

const SECUNDARIO =
  'flex h-12 items-center justify-center border border-input bg-card text-sm font-medium text-foreground hover:border-foreground hover:bg-secondary';
const LINK = 'flex min-h-11 items-center justify-center text-sm font-medium text-primary hover:underline';

export function TelaPedirConvite() {
  const [colado, setColado] = useState('');
  const navegar = useNavigate();
  const token = tokenDoConvite(colado);
  return (
    <MolduraDeAcesso>
      <CabecalhoDeAcesso titulo="Falta o convite">
        Quem entra na Central é convidado pelo dono da fazenda ou pela Máxima.
      </CabecalhoDeAcesso>
      <div className="flex flex-col gap-4 pt-4 md:pt-0">
        <Entrada rotulo="Link ou código do convite" valor={colado} aoMudar={setColado} />
        <Botao
          className="h-12 justify-center"
          disabled={token === ''}
          onClick={() => {
            void navegar(`${CAMINHOS_DE_EXEMPLO_DO_ACESSO.convite}/${encodeURIComponent(token)}`);
          }}
        >
          Usar convite
        </Botao>
        <Cartao titulo="Não tem convite?">
          <p className="text-sm">Peça ao dono da fazenda ou à sua consultora da Máxima.</p>
        </Cartao>
        <Link to={CAMINHO_DE_ENTRAR} className={LINK}>
          Voltar para entrar
        </Link>
      </div>
    </MolduraDeAcesso>
  );
}

type Envio =
  { readonly tipo: 'parado' } | { readonly tipo: 'enviando' } | { readonly tipo: 'recusado'; readonly codigo: string };

function useAceitarConvite(token: string) {
  const { acesso, entrarNaCentral } = useCasosDeUso();
  const navegar = useNavigate();
  const [envio, setEnvio] = useState<Envio>({ tipo: 'parado' });
  const aceitar = async (nome: string, senha: string) => {
    setEnvio({ tipo: 'enviando' });
    const aceito = await acesso.convites.aceitar({ token, nome, senha });
    if (!aceito.ok) {
      setEnvio({ tipo: 'recusado', codigo: aceito.erro.codigo });
      return;
    }
    await entrarNaCentral({ email: aceito.valor.email, senha });
    void navegar('/', { replace: true });
  };
  return { envio, aceitar: (nome: string, senha: string) => void aceitar(nome, senha) };
}

function ConviteAberto({ convite, token }: { readonly convite: ConviteAberto; readonly token: string }) {
  const [nome, setNome] = useState('');
  const [erroDoNome, setErroDoNome] = useState<string | undefined>(undefined);
  const senhaNova = useSenhaNova();
  const { envio, aceitar } = useAceitarConvite(token);
  const enviar = (evento: SyntheticEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const semNome = nome.trim() === '' ? 'Escreva o seu nome.' : undefined;
    setErroDoNome(semNome);
    if (senhaNova.validar() && semNome === undefined) aceitar(nome, senhaNova.senha);
  };
  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-4">
      <CabecalhoDeAcesso titulo={`${convite.quemConvidou} convidou você`}>
        O convite não muda você de fazenda: se já está em outra, fale com o dono.
      </CabecalhoDeAcesso>
      <Cartao>
        <p className="text-sm text-muted-foreground">{convite.alvo.tipo === 'fazenda' ? 'Fazenda' : 'Região'}</p>
        <p className="font-semibold">{convite.lugar}</p>
        <p className="text-sm text-muted-foreground">Seu papel</p>
        <p className="font-semibold">{textoDoPapel(convite.alvo, convite.nomesDosRetiros)}</p>
        <p className="text-sm text-muted-foreground">
          Vale até {textoDaValidade(convite.expiraEm)} · só para {convite.emailMascarado}
        </p>
      </Cartao>
      <Entrada rotulo="Seu nome" autoComplete="name" valor={nome} erro={erroDoNome} aoMudar={setNome} />
      {senhaNova.campos}
      {envio.tipo === 'recusado' ? (
        <AvisoDeAcesso tom={envio.codigo === 'sem_conexao' ? 'offline' : 'perigo'} titulo="Não foi possível aceitar">
          {textoDoAceiteRecusado(envio.codigo)}
        </AvisoDeAcesso>
      ) : null}
      <Botao
        type="submit"
        className="h-12 justify-center"
        carregando={envio.tipo === 'enviando'}
        textoCarregando="Entrando…"
      >
        Aceitar e entrar
      </Botao>
      <Link to={CAMINHO_DE_ENTRAR} className={SECUNDARIO}>
        Não sou eu
      </Link>
    </form>
  );
}

function ConviteRecusado({ codigo }: { readonly codigo: string }) {
  return (
    <div className="flex flex-col gap-4">
      <CabecalhoDeAcesso titulo="Convite inválido">O convite não pode ser usado.</CabecalhoDeAcesso>
      <AvisoDeAcesso tom={codigo === 'sem_conexao' ? 'offline' : 'perigo'} titulo="Não foi possível usar o convite">
        {textoDoConviteRecusado(codigo)}
      </AvisoDeAcesso>
      <Link to={CAMINHOS_DE_EXEMPLO_DO_ACESSO.convite} className={LINK}>
        Digitar outro código
      </Link>
    </div>
  );
}

export function TelaConvite() {
  const { codigo = '' } = useParams();
  const { acesso } = useCasosDeUso();
  const { situacao } = useLeitura(useCallback(() => acesso.convites.abrir(codigo), [acesso, codigo]));
  return (
    <MolduraDeAcesso>
      {situacao.tipo === 'carregando' ? <EsperaDoAcesso /> : null}
      {situacao.tipo === 'pronta' ? <ConviteAberto convite={situacao.valor} token={codigo} /> : null}
      {situacao.tipo === 'falhou' ? <ConviteRecusado codigo={situacao.erro.codigo} /> : null}
    </MolduraDeAcesso>
  );
}
