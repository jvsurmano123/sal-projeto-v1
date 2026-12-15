export type AcessoParaEnviar = {
  readonly enderecoDoApp: string;
  readonly nomeDeUsuario?: string | undefined;
};

export function textoDoAcessoPeloWhatsApp({ enderecoDoApp, nomeDeUsuario }: AcessoParaEnviar): string {
  const usuario = nomeDeUsuario === undefined ? 'o seu nome de usuário' : `o usuário ${nomeDeUsuario}`;
  return `Seu acesso à Central Máxima: abra ${enderecoDoApp} e entre com ${usuario}. O código provisório eu passo para você em separado.`;
}

export function linkDoAcessoPeloWhatsApp(acesso: AcessoParaEnviar): string {
  return `https://wa.me/?text=${encodeURIComponent(textoDoAcessoPeloWhatsApp(acesso))}`;
}
