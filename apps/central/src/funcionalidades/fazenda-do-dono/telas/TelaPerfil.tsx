import type { PapelDaPessoaNaFazenda } from '@central/dominio';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { BotaoSair, CartaoDasPreferencias, CartaoDosAppsConectados } from '../../acesso';
import { Cartao } from '../../comum';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { OrigemDaLeitura } from '../portas.ts';
import type { PreferenciasDaPessoa } from '../tipos.ts';

export const prancheta = 'T-007' as const;

const NOME_DO_PAPEL: Readonly<Record<PapelDaPessoaNaFazenda, string>> = {
  dono_cliente: 'Dono',
  admin: 'Dono (admin)',
  gerente: 'Gerente',
  capataz: 'Capataz',
  vaqueiro: 'Vaqueiro',
  suplementador: 'Suplementador',
  leitura: 'Só leitura',
};

function textoDosPendentes(pendentes: number | null) {
  return pendentes === null ? '' : `${String(pendentes)} lançamentos aguardando envio. `;
}

function CorpoDoPerfil(props: { readonly preferencias: PreferenciasDaPessoa; readonly origem: OrigemDaLeitura }) {
  const { fazenda } = usePermissoes();
  return (
    <>
      <Cartao>
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-12 place-items-center rounded-full bg-accent font-semibold text-accent-foreground"
          >
            {props.preferencias.iniciais}
          </span>
          <p className="text-sm font-semibold">
            {NOME_DO_PAPEL[fazenda.papel]} · {fazenda.nome}
          </p>
        </div>
      </Cartao>
      <CartaoDasPreferencias origem={props.origem === 'banco' ? 'banco' : 'exemplo'} avisoNoCelular="esconder" />
      {props.origem === 'banco' ? <CartaoDosAppsConectados /> : null}
      <Cartao titulo="Conta">
        <p className="text-sm text-muted-foreground">
          {textoDosPendentes(props.preferencias.pendentes)}Sair não apaga o que está guardado no aparelho.
        </p>
        <div>
          <BotaoSair />
        </div>
      </Cartao>
    </>
  );
}

export function TelaPerfil() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda ler={exemplos.fazenda.lerPreferencias} area="Conta" titulo="Perfil e preferências">
      {(preferencias, origem) => <CorpoDoPerfil preferencias={preferencias} origem={origem} />}
    </TelaDaFazenda>
  );
}
