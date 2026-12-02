import { Botao } from '@central/ui';
import type { ErroDeEntrarComEmail } from '@central/aplicacao';
import { useState, type SyntheticEvent } from 'react';
import { AvisoDeAcesso } from './AvisoDeAcesso';
import { CampoDeEntrada } from './CampoDeEntrada';
import { erroDaSenha, erroDoEmail } from './validacao';

export type EstadoDoFormulario =
  | { readonly tipo: 'pronto' }
  | { readonly tipo: 'entrando' }
  | { readonly tipo: 'recusado'; readonly erro: ErroDeEntrarComEmail };

export type Credenciais = { readonly email: string; readonly senha: string };

type ErrosDosCampos = { readonly email?: string | undefined; readonly senha?: string | undefined };

export function AvisoDeEntrar({ erro }: { readonly erro: ErroDeEntrarComEmail }) {
  switch (erro.codigo) {
    case 'credenciais_invalidas':
      return (
        <AvisoDeAcesso tom="perigo" titulo="E-mail ou senha errados">
          Confira os dois e tente de novo. A senha é a mesma do app atual.
        </AvisoDeAcesso>
      );
    case 'sem_conexao':
      return (
        <AvisoDeAcesso tom="offline" titulo="Sem sinal para entrar">
          Entrar precisa de internet. Confira a conexão e tente de novo.
        </AvisoDeAcesso>
      );
    case 'falha_no_servidor':
      return (
        <AvisoDeAcesso tom="perigo" titulo="Não deu para entrar agora">
          O servidor não respondeu. Tente de novo em alguns minutos.
        </AvisoDeAcesso>
      );
  }
}

export function FormularioDeEntrar(props: {
  readonly estado: EstadoDoFormulario;
  readonly aoEntrar: (credenciais: Credenciais) => void;
}) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<ErrosDosCampos>({});

  function enviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    const encontrados = { email: erroDoEmail(email), senha: erroDaSenha(senha) };
    setErros(encontrados);
    if (encontrados.email === undefined && encontrados.senha === undefined) props.aoEntrar({ email, senha });
  }

  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-5 md:gap-6">
      {props.estado.tipo === 'recusado' ? <AvisoDeEntrar erro={props.estado.erro} /> : null}
      <CampoDeEntrada
        tipo="email"
        rotulo="E-mail"
        name="email"
        autoComplete="username"
        value={email}
        erro={erros.email}
        onChange={(evento) => {
          setEmail(evento.target.value);
        }}
        onBlur={() => {
          setErros({ ...erros, email: erroDoEmail(email) });
        }}
      />
      <CampoDeEntrada
        tipo="senha"
        rotulo="Senha"
        name="senha"
        autoComplete="current-password"
        value={senha}
        erro={erros.senha}
        onChange={(evento) => {
          setSenha(evento.target.value);
        }}
        onBlur={() => {
          setErros({ ...erros, senha: erroDaSenha(senha) });
        }}
      />
      <Botao
        type="submit"
        carregando={props.estado.tipo === 'entrando'}
        textoCarregando="Entrando…"
        className="h-14 w-full justify-center text-[17px] leading-[22px] font-semibold md:h-12 md:text-[15px] md:leading-5 md:font-medium"
      >
        Entrar
      </Botao>
    </form>
  );
}
