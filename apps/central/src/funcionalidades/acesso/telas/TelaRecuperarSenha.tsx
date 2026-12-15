import { Botao } from '@central/ui';
import { useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CAMINHO_DE_ENTRAR, CAMINHOS_DA_SENHA } from '../caminhos';
import { AvisoDeAcesso } from '../componentes/AvisoDeAcesso';
import { CampoDeEntrada } from '../componentes/CampoDeEntrada';
import { useSenhaNova } from '../componentes/CamposDaSenhaNova';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import { erroDoEmail } from '../componentes/validacao';

export const prancheta = 'T-002' as const;

const LINK = 'flex min-h-11 items-center justify-center text-sm font-medium text-primary hover:underline';
const BOTAO = 'h-14 w-full justify-center text-base md:h-12';

type Pedido = 'parado' | 'enviando' | 'enviado' | 'sem_conexao';

function enderecoDaNovaSenha(): string {
  return `${window.location.origin}${CAMINHOS_DA_SENHA.nova}`;
}

export function TelaEsqueciASenha() {
  const { acesso } = useCasosDeUso();
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState<string | undefined>(undefined);
  const [pedido, setPedido] = useState<Pedido>('parado');
  const enviar = (evento: SyntheticEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const encontrado = erroDoEmail(email);
    setErro(encontrado);
    if (encontrado !== undefined) return;
    setPedido('enviando');
    void acesso.conta.pedirLinkDeNovaSenha(email, enderecoDaNovaSenha()).then((feito) => {
      setPedido(feito.ok ? 'enviado' : 'sem_conexao');
    });
  };
  return (
    <MolduraDeAcesso>
      <form noValidate onSubmit={enviar} className="flex flex-col gap-5 md:gap-6">
        <CabecalhoDeAcesso titulo="Criar uma senha nova">
          Informe o e-mail da sua conta. Mandamos um link para você criar outra senha.
        </CabecalhoDeAcesso>
        <p className="border-l-3 border-status-info bg-status-info-soft p-3 text-sm leading-5">
          Entra com nome de usuário, sem e-mail? Peça ao dono da fazenda uma nova senha provisória. Depois, entre com o
          usuário e o código novo.
        </p>
        {pedido === 'enviado' ? (
          <p role="status" className="border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm leading-5">
            Se este e-mail tiver conta na Central, o link chega em alguns minutos. Confira também o spam. O link vale
            uma vez só.
          </p>
        ) : null}
        {pedido === 'sem_conexao' ? (
          <AvisoDeAcesso tom="offline" titulo="Sem sinal">
            Pedir o link precisa de internet. Confira a conexão e tente de novo.
          </AvisoDeAcesso>
        ) : null}
        <CampoDeEntrada
          tipo="email"
          rotulo="E-mail"
          name="email"
          autoComplete="username"
          value={email}
          erro={erro}
          onChange={(evento) => {
            setEmail(evento.target.value);
          }}
        />
        <Botao type="submit" className={BOTAO} carregando={pedido === 'enviando'} textoCarregando="Enviando…">
          Enviar o link
        </Botao>
        <Link to={CAMINHO_DE_ENTRAR} className={LINK}>
          Voltar para entrar
        </Link>
      </form>
    </MolduraDeAcesso>
  );
}

type Troca = 'parada' | 'trocando' | 'trocada' | 'sem_sessao' | 'recusada' | 'sem_conexao';

const AVISO_DA_TROCA: Readonly<Partial<Record<Troca, { readonly titulo: string; readonly texto: string }>>> = {
  sem_sessao: { titulo: 'O link venceu', texto: 'O link vale uma vez só e por pouco tempo. Peça outro.' },
  recusada: { titulo: 'Senha recusada', texto: 'Escolha outra senha, mais longa e diferente da anterior.' },
  sem_conexao: { titulo: 'Sem sinal', texto: 'Trocar a senha precisa de internet. Tente de novo quando conectar.' },
};

function trocaRecusada(codigo: string): Troca {
  if (codigo === 'sem_conexao' || codigo === 'sem_sessao') return codigo;
  return 'recusada';
}

export function FormularioDaSenhaNova() {
  const { acesso } = useCasosDeUso();
  const senhaNova = useSenhaNova();
  const [troca, setTroca] = useState<Troca>('parada');
  const enviar = (evento: SyntheticEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (!senhaNova.validar()) return;
    setTroca('trocando');
    void acesso.conta.trocarSenha(senhaNova.senha).then((feito) => {
      setTroca(feito.ok ? 'trocada' : trocaRecusada(feito.erro.codigo));
    });
  };
  const aviso = AVISO_DA_TROCA[troca];
  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-4">
      {aviso === undefined ? null : (
        <AvisoDeAcesso tom={troca === 'sem_conexao' ? 'offline' : 'perigo'} titulo={aviso.titulo}>
          {aviso.texto}
        </AvisoDeAcesso>
      )}
      {troca === 'trocada' ? (
        <p role="status" className="border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm leading-5">
          Senha trocada. Use a senha nova da próxima vez que entrar.
        </p>
      ) : null}
      {senhaNova.campos}
      <Botao type="submit" className={BOTAO} carregando={troca === 'trocando'} textoCarregando="Trocando…">
        Trocar a senha
      </Botao>
    </form>
  );
}

export function TelaNovaSenha() {
  return (
    <MolduraDeAcesso>
      <div className="flex flex-col gap-5 md:gap-6">
        <CabecalhoDeAcesso titulo="Escolha a senha nova">
          Pelo menos 8 caracteres. Depois, a equipe Máxima ainda confirma com o app autenticador.
        </CabecalhoDeAcesso>
        <FormularioDaSenhaNova />
        <Link to="/" className={LINK}>
          Entrar na Central
        </Link>
        <Link to={CAMINHOS_DA_SENHA.esqueci} className={LINK}>
          Pedir outro link
        </Link>
      </div>
    </MolduraDeAcesso>
  );
}
