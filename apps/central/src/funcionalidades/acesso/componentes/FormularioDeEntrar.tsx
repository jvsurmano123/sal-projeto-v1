import { Botao } from '@central/ui';
import type { ErroDeEntrarComEmail } from '@central/aplicacao';
import { useState, type SyntheticEvent } from 'react';
import { AvisoDeAcesso } from './AvisoDeAcesso';
import { CampoDeEntrada } from './CampoDeEntrada';
import { erroDaEntrada, erroDaSenha } from './validacao';

export type EstadoDoFormulario =
  | { readonly tipo: 'pronto' }
  | { readonly tipo: 'entrando' }
  | { readonly tipo: 'recusado'; readonly erro: ErroDeEntrarComEmail };

export type Credenciais = { readonly entrada: string; readonly senha: string };

type ErrosDosCampos = { readonly entrada?: string | undefined; readonly senha?: string | undefined };

export function AvisoDeEntrar({ erro }: { readonly erro: ErroDeEntrarComEmail }) {
  switch (erro.codigo) {
    case 'credenciais_invalidas':
      return (
        <AvisoDeAcesso tom="perigo" titulo="Usuário, e-mail ou senha errados">
          A senha do app atual não vale na Central. Se é a sua primeira vez aqui, use o link do convite ou o código
          provisório que o dono da fazenda passou.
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
  const [entrada, setEntrada] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<ErrosDosCampos>({});

  function enviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    const encontrados = { entrada: erroDaEntrada(entrada), senha: erroDaSenha(senha) };
    setErros(encontrados);
    if (encontrados.entrada === undefined && encontrados.senha === undefined) props.aoEntrar({ entrada, senha });
  }

  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-5 md:gap-6">
      {props.estado.tipo === 'recusado' ? <AvisoDeEntrar erro={props.estado.erro} /> : null}
      <CampoDeEntrada
        tipo="texto"
        rotulo="E-mail ou usuário"
        name="usuario"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        value={entrada}
        erro={erros.entrada}
        onChange={(evento) => {
          setEntrada(evento.target.value);
        }}
        onBlur={() => {
          setErros({ ...erros, entrada: erroDaEntrada(entrada) });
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
