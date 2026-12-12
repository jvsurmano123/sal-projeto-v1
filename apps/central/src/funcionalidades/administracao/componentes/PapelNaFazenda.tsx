import { PERFIL_DO_ADMIN_DA_FAZENDA, type PerfilDoConviteDaFazenda } from '@central/dominio';
import { ROTULO_DO_PERFIL_CONVIDAVEL } from '../../acesso';
import { Escolha, Marcador } from '../../comum';

export type RetiroDaFazenda = { readonly id: string; readonly nome: string };

export const AVISO_DO_ADMIN_DA_FAZENDA =
  'O admin vira dono da fazenda: vê os valores em R$, aprova os pedidos e cuida da equipe.';

export function perfilInicialDaLista(perfis: ReadonlyArray<PerfilDoConviteDaFazenda>): PerfilDoConviteDaFazenda {
  return perfis.find((perfil) => perfil === 'vaqueiro') ?? perfis[0] ?? 'vaqueiro';
}

export function EscolhaDoPapelNaFazenda(props: {
  readonly perfis: ReadonlyArray<PerfilDoConviteDaFazenda>;
  readonly valor: PerfilDoConviteDaFazenda;
  readonly aoMudar: (perfil: PerfilDoConviteDaFazenda) => void;
}) {
  const opcoes = props.perfis.map((perfil) => ({ valor: perfil, rotulo: ROTULO_DO_PERFIL_CONVIDAVEL[perfil] }));
  return (
    <>
      <Escolha
        rotulo="Papel"
        valor={props.valor}
        opcoes={opcoes}
        aoMudar={(valor) => {
          const escolhido = props.perfis.find((perfil) => perfil === valor);
          if (escolhido !== undefined) props.aoMudar(escolhido);
        }}
      />
      {props.valor === PERFIL_DO_ADMIN_DA_FAZENDA ? (
        <p className="text-sm text-muted-foreground">{AVISO_DO_ADMIN_DA_FAZENDA}</p>
      ) : null}
    </>
  );
}

export function RetirosDaPessoa(props: {
  readonly legenda: string;
  readonly retiros: ReadonlyArray<RetiroDaFazenda>;
  readonly marcados: ReadonlyArray<string>;
  readonly aoMudar: (marcados: ReadonlyArray<string>) => void;
}) {
  if (props.retiros.length === 0) return null;
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="pb-1 text-sm font-semibold">{props.legenda}</legend>
      {props.retiros.map(({ id, nome }) => (
        <Marcador
          key={id}
          rotulo={nome}
          checked={props.marcados.includes(id)}
          aoMudar={(marcado) => {
            const outros = props.marcados.filter((retiro) => retiro !== id);
            props.aoMudar(marcado ? [...outros, id] : outros);
          }}
        />
      ))}
    </fieldset>
  );
}
