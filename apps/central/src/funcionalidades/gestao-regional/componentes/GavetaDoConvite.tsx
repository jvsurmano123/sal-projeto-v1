import type { PapelNaEquipeMaxima } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState, type SyntheticEvent } from 'react';
import { Entrada, Escolha, Gaveta } from '../../comum';
import type { PessoasDaEquipeMaximaDeExemplo } from '../tipos.ts';
import { papelDaEquipeMaximaPedeRegiao, ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA } from './acoesDaEquipeMaxima.ts';
import { papeisQuePossoConvidar, regioesDoConvite } from './convitesDaEquipeMaxima.ts';

export type PedidoDoConviteDaEquipe = {
  readonly nome: string;
  readonly email: string;
  readonly papel: PapelNaEquipeMaxima;
  readonly regiaoId: string;
};

const FORMATO_DO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function erroDoPedido(pedido: PedidoDoConviteDaEquipe): string | undefined {
  if (pedido.nome.trim() === '') return 'Escreva o nome da pessoa.';
  if (!FORMATO_DO_EMAIL.test(pedido.email.trim())) return 'Escreva um e-mail válido.';
  if (papelDaEquipeMaximaPedeRegiao(pedido.papel) && pedido.regiaoId === '') return 'Escolha a região.';
  return undefined;
}

function CamposDoConvite(props: {
  readonly equipe: PessoasDaEquipeMaximaDeExemplo;
  readonly pedido: PedidoDoConviteDaEquipe;
  readonly aoMudar: (mudanca: Partial<PedidoDoConviteDaEquipe>) => void;
}) {
  const { pedido, aoMudar } = props;
  const papeis = papeisQuePossoConvidar(props.equipe);
  return (
    <>
      <Entrada
        rotulo="Nome"
        valor={pedido.nome}
        aoMudar={(nome) => {
          aoMudar({ nome });
        }}
      />
      <Entrada
        rotulo="E-mail"
        type="email"
        valor={pedido.email}
        aoMudar={(email) => {
          aoMudar({ email });
        }}
      />
      <Escolha
        rotulo="Papel"
        valor={pedido.papel}
        opcoes={papeis.map((valor) => ({ valor, rotulo: ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA[valor] }))}
        aoMudar={(valor) => {
          const papel = papeis.find((possivel) => possivel === valor);
          if (papel !== undefined) aoMudar({ papel });
        }}
      />
      {papelDaEquipeMaximaPedeRegiao(pedido.papel) ? (
        <Escolha
          rotulo="Região"
          valor={pedido.regiaoId}
          opcoes={regioesDoConvite(props.equipe).map(({ id, nome }) => ({ valor: id, rotulo: nome }))}
          aoMudar={(regiaoId) => {
            aoMudar({ regiaoId });
          }}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Diretoria, diretoria técnica e suporte ficam sem região.</p>
      )}
    </>
  );
}

export function GavetaDoConvite(props: {
  readonly equipe: PessoasDaEquipeMaximaDeExemplo;
  readonly envio: 'parado' | 'enviando';
  readonly recusa: string | null;
  readonly aoEnviar: (pedido: PedidoDoConviteDaEquipe) => void;
  readonly aoFechar: () => void;
}) {
  const [pedido, setPedido] = useState<PedidoDoConviteDaEquipe>({
    nome: '',
    email: '',
    papel: 'consultor',
    regiaoId: regioesDoConvite(props.equipe)[0]?.id ?? '',
  });
  const [erro, setErro] = useState<string | undefined>(undefined);
  const enviar = (evento: SyntheticEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const encontrado = erroDoPedido(pedido);
    setErro(encontrado);
    if (encontrado === undefined) props.aoEnviar(pedido);
  };
  return (
    <Gaveta titulo="Convidar para a equipe" aoFechar={props.aoFechar}>
      <form noValidate onSubmit={enviar} className="flex flex-col gap-4">
        <CamposDoConvite
          equipe={props.equipe}
          pedido={pedido}
          aoMudar={(mudanca) => {
            setPedido((atual) => ({ ...atual, ...mudanca }));
          }}
        />
        <p className="text-[13px] leading-5 text-muted-foreground">
          O link vale 7 dias e vai por e-mail. Se a pessoa já tem conta na Central, ela entra com a própria senha.
        </p>
        {erro === undefined ? null : <p className="text-sm text-destructive">{erro}</p>}
        {props.recusa === null ? null : (
          <p role="alert" className="text-sm text-destructive">
            {props.recusa}
          </p>
        )}
        <div>
          <Botao type="submit" carregando={props.envio === 'enviando'} textoCarregando="Convidando…">
            Convidar
          </Botao>
        </div>
      </form>
    </Gaveta>
  );
}
