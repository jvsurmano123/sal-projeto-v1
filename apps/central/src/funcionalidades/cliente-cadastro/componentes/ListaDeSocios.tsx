import { Botao } from '@central/ui';
import { useState } from 'react';
import { Seletor } from '../../cliente/index.ts';
import { Vazio } from '../../comum';
import type { EnvioDoSocio } from '../dados/useSociosDoCliente.ts';
import type { PessoaQuePodeSerSocia, SocioDoCadastro, SociosDoCliente } from '../portas.ts';

type Acoes = {
  readonly envio: EnvioDoSocio | null;
  readonly aoLigar: (socioId: string, usuarioId: string | null) => void;
};

function EscolhaDaPessoa(
  props: Acoes & { readonly socio: SocioDoCadastro; readonly pessoas: ReadonlyArray<PessoaQuePodeSerSocia> },
) {
  const [escolhida, setEscolhida] = useState('');
  const { socio } = props;
  if (props.pessoas.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma pessoa ativa das fazendas do cliente para ligar.</p>;
  }
  return (
    <div className="flex flex-wrap items-end gap-2">
      <Seletor
        rotulo={`Pessoa para ${socio.nome}`}
        valor={escolhida}
        opcoes={[
          { valor: '', rotulo: 'Escolha a pessoa' },
          ...props.pessoas.map(({ usuarioId, nome }) => ({ valor: usuarioId, rotulo: nome })),
        ]}
        aoMudar={setEscolhida}
      />
      <Botao
        aria-label={`Ligar ${socio.nome}`}
        disabled={escolhida === '' || props.envio !== null}
        carregando={props.envio?.socioId === socio.socioId}
        textoCarregando="Ligando…"
        onClick={() => {
          props.aoLigar(socio.socioId, escolhida);
        }}
      >
        Ligar
      </Botao>
    </div>
  );
}

function LinhaDoSocio(
  props: Acoes & { readonly socio: SocioDoCadastro; readonly pessoas: ReadonlyArray<PessoaQuePodeSerSocia> },
) {
  const { socio } = props;
  return (
    <li className="flex flex-col gap-3 border-t border-border px-4 py-3 first:border-t-0 md:flex-row md:items-end md:justify-between">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold text-foreground">{socio.nome}</span>
        <span className={`text-sm ${socio.pessoa === null ? 'text-muted-foreground' : 'text-foreground'}`}>
          {socio.pessoa === null ? 'Sem pessoa ligada' : `Ligado a ${socio.pessoa}`}
        </span>
      </div>
      {socio.usuarioId === null ? (
        <EscolhaDaPessoa {...props} />
      ) : (
        <Botao
          variante="secundario"
          aria-label={`Desligar ${socio.nome}`}
          disabled={props.envio !== null}
          carregando={props.envio?.socioId === socio.socioId}
          textoCarregando="Desligando…"
          onClick={() => {
            props.aoLigar(socio.socioId, null);
          }}
        >
          Desligar
        </Botao>
      )}
    </li>
  );
}

export function ListaDeSocios(props: Acoes & { readonly conteudo: SociosDoCliente }) {
  const { socios, pessoas } = props.conteudo;
  if (socios.length === 0) {
    return (
      <Vazio titulo="Nenhum sócio no cadastro">
        O cadastro do cliente ainda não tem nomes de sócios. Quando tiver, cada nome aparece aqui para ser ligado a uma
        pessoa.
      </Vazio>
    );
  }
  return (
    <ul aria-label="Sócios do cliente" className="border border-border bg-card">
      {socios.map((socio) => (
        <LinhaDoSocio key={socio.socioId} socio={socio} pessoas={pessoas} envio={props.envio} aoLigar={props.aoLigar} />
      ))}
    </ul>
  );
}
