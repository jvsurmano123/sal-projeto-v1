import type { IndiceDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import { Botao, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Cartao } from '../../cliente/index.ts';
import { decimal } from './formatar.ts';

function texto(valor: number) {
  return Number.isInteger(valor) ? String(valor) : decimal(valor, 1);
}

function Legenda({ indice, valor }: { readonly indice: IndiceDaProjecaoDaTelaDeRebanho; readonly valor: number }) {
  const ajustado = valor !== indice.sugerido;
  return (
    <span className="text-xs leading-4 text-muted-foreground">
      {ajustado ? `sugerido ≈ ${texto(indice.sugerido)}% · ajustado` : 'sugerido (não alterado)'}
    </span>
  );
}

export function IndicesDaProjecao(props: { readonly indices: readonly IndiceDaProjecaoDaTelaDeRebanho[] }) {
  const [valores, setValores] = useState<Readonly<Record<string, number>>>(() =>
    Object.fromEntries(props.indices.map((indice) => [indice.id, indice.valor])),
  );
  return (
    <Cartao
      titulo="Índices sugeridos pelos últimos 12 meses, ajustáveis"
      acao={
        <Botao
          variante="texto"
          onClick={() => {
            setValores(Object.fromEntries(props.indices.map((indice) => [indice.id, indice.sugerido])));
          }}
        >
          Voltar todos ao sugerido
        </Botao>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {props.indices.map((indice) => {
          const valor = valores[indice.id] ?? indice.valor;
          return (
            <div key={indice.id} className="flex flex-col gap-1.5">
              <NumeroComUnidade
                rotulo={indice.rotulo}
                unidade={indice.sufixo}
                estimado={valor === indice.sugerido}
                value={texto(valor)}
                onChange={(evento) => {
                  const lido = Number(evento.target.value.replace(',', '.'));
                  setValores({ ...valores, [indice.id]: Number.isNaN(lido) ? 0 : lido });
                }}
              />
              <Legenda indice={indice} valor={valor} />
            </div>
          );
        })}
      </div>
    </Cartao>
  );
}
