import { BotaoSair, usePapeisDaSessao } from '../../acesso';
import { CAMINHOS_DA_MAXIMA, LinkComoBotao } from '../../casca';
import { Cartao } from '../../comum';
import type { PerfilDoConsultor } from '../tipos.ts';

export function CartaoDaIdentidade({ perfil }: { readonly perfil: PerfilDoConsultor }) {
  const papeis = usePapeisDaSessao();
  return (
    <Cartao>
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-full bg-accent font-semibold text-accent-foreground"
        >
          {perfil.iniciais}
        </span>
        <div className="flex flex-col text-sm">
          <span className="font-semibold">{perfil.nome}</span>
          <span className="text-muted-foreground">
            {perfil.funcao} · papéis: {papeis.join(', ')}
          </span>
        </div>
      </div>
    </Cartao>
  );
}

export function CartaoDaConta({ perfil }: { readonly perfil: PerfilDoConsultor }) {
  return (
    <Cartao titulo="Conta">
      <p className="text-sm text-muted-foreground">
        {perfil.pendentes === null ? '' : `${String(perfil.pendentes)} lançamentos aguardando envio. `}
        Sair não apaga o que está guardado no aparelho.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <LinkComoBotao para={CAMINHOS_DA_MAXIMA.agentes}>Agentes conectados</LinkComoBotao>
        <BotaoSair />
      </div>
    </Cartao>
  );
}
