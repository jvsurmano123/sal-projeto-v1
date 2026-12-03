import { TAMANHO_MINIMO_DA_SENHA } from '@central/dominio';
import { useState } from 'react';
import { CampoDeEntrada } from './CampoDeEntrada';

type Erros = { readonly senha?: string | undefined; readonly confirmacao?: string | undefined };

export function erroDaSenhaNova(senha: string): string | undefined {
  return senha.length < TAMANHO_MINIMO_DA_SENHA
    ? `A senha precisa de pelo menos ${String(TAMANHO_MINIMO_DA_SENHA)} caracteres.`
    : undefined;
}

export function erroDaConfirmacao(senha: string, confirmacao: string): string | undefined {
  return senha === confirmacao ? undefined : 'As duas senhas não são iguais. Digite de novo.';
}

export function useSenhaNova() {
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erros, setErros] = useState<Erros>({});
  const validar = () => {
    const encontrados = { senha: erroDaSenhaNova(senha), confirmacao: erroDaConfirmacao(senha, confirmacao) };
    setErros(encontrados);
    return encontrados.senha === undefined && encontrados.confirmacao === undefined;
  };
  const campos = (
    <>
      <CampoDeEntrada
        tipo="senha"
        rotulo="Senha nova"
        name="senha-nova"
        autoComplete="new-password"
        value={senha}
        erro={erros.senha}
        onChange={(evento) => {
          setSenha(evento.target.value);
        }}
        onBlur={() => {
          setErros({ ...erros, senha: erroDaSenhaNova(senha) });
        }}
      />
      <CampoDeEntrada
        tipo="senha"
        rotulo="Repita a senha"
        name="confirmacao"
        autoComplete="new-password"
        value={confirmacao}
        erro={erros.confirmacao}
        onChange={(evento) => {
          setConfirmacao(evento.target.value);
        }}
      />
    </>
  );
  return { senha, validar, campos };
}
