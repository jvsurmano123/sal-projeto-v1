import { RESPOSTAS_DO_ROTEIRO, type ComandoDaVisita, type ItemDoRoteiro, type Visita } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Cartao, Entrada, lerDecimal, TextoLongo } from '../../comum';

export type EnviarNaVisita = (comando: ComandoDaVisita) => void;
type Props = { readonly visita: Visita; readonly aoEnviar: EnviarNaVisita };

const ROTULO = { ok: '✓ Ok', atencao: '! Atenção', problema: '✕ Problema' } as const;

function FormularioDoKm(props: {
  readonly titulo: string;
  readonly rotulo: string;
  readonly acao: string;
  readonly aoConfirmar: (km: number) => void;
}) {
  const [texto, setTexto] = useState('');
  const km = lerDecimal(texto);
  return (
    <Cartao titulo={props.titulo} className="max-w-[560px]">
      <Entrada rotulo={props.rotulo} inputMode="decimal" valor={texto} aoMudar={setTexto} />
      <p className="text-sm text-muted-foreground">GPS e foto do painel ainda não são gravados.</p>
      <Botao
        className="h-14"
        disabled={km === null}
        onClick={() => {
          if (km !== null) props.aoConfirmar(km);
        }}
      >
        {props.acao}
      </Botao>
    </Cartao>
  );
}

export function Chegada({ aoEnviar }: Props) {
  return (
    <FormularioDoKm
      titulo="Chegada"
      rotulo="Km inicial do veículo"
      acao="Fazer check-in"
      aoConfirmar={(kmInicial) => {
        aoEnviar({ tipo: 'fazer_checkin', kmInicial });
      }}
    />
  );
}

export function Saida({ aoEnviar }: Props) {
  return (
    <FormularioDoKm
      titulo="Saída"
      rotulo="Km final do veículo"
      acao="Fazer check-out"
      aoConfirmar={(kmFinal) => {
        aoEnviar({ tipo: 'fazer_checkout', kmFinal });
      }}
    />
  );
}

type ItemProps = {
  readonly item: ItemDoRoteiro;
  readonly aoMudar: (item: ItemDoRoteiro) => void;
  readonly aoGerarAcao: (titulo: string) => void;
};

function ItemDaVisita({ item, aoMudar, aoGerarAcao }: ItemProps) {
  return (
    <li className="flex flex-col gap-3 border border-border bg-card p-4">
      <p className="font-semibold">{item.item}</p>
      <div role="group" aria-label={`Resposta de ${item.item}`} className="grid grid-cols-3">
        {RESPOSTAS_DO_ROTEIRO.map((resposta) => (
          <button
            key={resposta}
            type="button"
            aria-pressed={item.resposta === resposta}
            onClick={() => {
              aoMudar({ ...item, resposta });
            }}
            className={`min-h-12 border border-input px-2 text-sm font-medium ${item.resposta === resposta ? 'bg-foreground text-background' : 'bg-card'}`}
          >
            {ROTULO[resposta]}
          </button>
        ))}
      </div>
      <TextoLongo
        rotulo="Observação"
        valor={item.observacao}
        linhas={2}
        aoMudar={(observacao) => {
          aoMudar({ ...item, observacao });
        }}
      />
      {item.resposta === 'problema' || item.resposta === 'atencao' ? (
        <Botao
          variante="secundario"
          onClick={() => {
            aoGerarAcao(item.item);
          }}
        >
          Gerar ação
        </Botao>
      ) : null}
    </li>
  );
}

export function RoteiroDaVisita(props: Props & { readonly aoGerarAcao: (titulo: string) => void }) {
  const [roteiro, setRoteiro] = useState(props.visita.roteiro);
  const feitos = roteiro.filter(({ resposta }) => resposta !== null).length;
  const mudado = JSON.stringify(roteiro) !== JSON.stringify(props.visita.roteiro);
  return (
    <section className="flex max-w-[560px] flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-titulo-2 font-semibold">Roteiro</h2>
        <p className="font-semibold tabular-nums">
          {feitos} de {roteiro.length}
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {roteiro.map((item, posicao) => (
          <ItemDaVisita
            key={item.item}
            item={item}
            aoGerarAcao={props.aoGerarAcao}
            aoMudar={(novo) => {
              setRoteiro(roteiro.map((atual, indice) => (indice === posicao ? novo : atual)));
            }}
          />
        ))}
      </ul>
      <Botao
        disabled={!mudado}
        onClick={() => {
          props.aoEnviar({ tipo: 'salvar_roteiro', roteiro });
        }}
      >
        Salvar roteiro
      </Botao>
      {mudado ? <p className="text-sm">Há respostas que ainda não foram salvas.</p> : null}
    </section>
  );
}
