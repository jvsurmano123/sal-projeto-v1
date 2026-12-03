import type { SanitarioDoLote } from '@central/dominio';
import { BotaoDeCampo, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { numero } from '../../../componentes/formatos.ts';
import { aFalta } from '../compartilhado/aFalta.ts';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { NUMERO_DE_CAMPO } from '../compartilhado/classes.ts';
import { lerNumero } from '../compartilhado/numeros.ts';
import { ICONE_A_FAZER, SeloDaRotina } from '../compartilhado/SeloDaRotina.tsx';
import { useLancar } from '../compartilhado/useLancar.ts';

type Props = { readonly linha: SanitarioDoLote; readonly produto: string };

function Situacao({ linha }: { readonly linha: SanitarioDoLote }) {
  switch (linha.situacao) {
    case 'feita':
      return <SeloDaRotina tom="ok" palavra="Feito" />;
    case 'parcial':
      return <SeloDaRotina tom="warning" palavra={`Parcial · faltam ${numero(linha.faltam)}`} />;
    case 'atrasada':
      return <SeloDaRotina tom="danger" palavra={`Atrasada · faltam ${numero(linha.faltam)}`} />;
    case 'a_fazer':
      return <SeloDaRotina tom="informativo" palavra="A fazer" icone={ICONE_A_FAZER} />;
  }
}

export function CartaoSanitario({ linha, produto }: Props) {
  const { item, lote, previstas, aplicadas, faltam } = linha;
  const { estado, enviar, reiniciar } = useLancar();
  const [texto, setTexto] = useState<string | null>(null);
  const cabecas = lerNumero(texto ?? String(faltam));
  const falta =
    cabecas === null || !Number.isInteger(cabecas) || cabecas <= 0
      ? 'Informe quantas cabeças'
      : cabecas > faltam
        ? `No máximo ${numero(faltam)} cabeças`
        : undefined;

  return (
    <li className="flex flex-col gap-3 border-2 border-border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h2 className="text-lg leading-6 font-semibold">{lote.nome}</h2>
          <p className="text-base leading-5">{`${produto} · ${String(item.dose)} ${item.unidade}/cab`}</p>
        </div>
        <Situacao linha={linha} />
      </div>
      <p className="text-base tabular-nums">{`${numero(aplicadas)} de ${numero(previstas)} cabeças feitas`}</p>
      {faltam === 0 ? null : (
        <>
          <NumeroComUnidade
            rotulo={`Cabeças em ${lote.nome}`}
            unidade="cab"
            inputMode="numeric"
            value={texto ?? String(faltam)}
            onChange={(evento) => {
              reiniciar();
              setTexto(evento.target.value);
            }}
            className={NUMERO_DE_CAMPO}
          />
          <BotaoDeCampo
            aria-label={`Dar baixa em ${lote.nome}`}
            {...aFalta(falta)}
            carregando={estado.tipo === 'salvando'}
            onClick={() => {
              if (cabecas === null) return;
              void enviar({ tipo: 'aplicacao_sanitaria', payload: { itemId: item.id, loteId: lote.id, cabecas } });
            }}
          >
            {`Dar baixa · ${numero(cabecas ?? 0)} cab`}
          </BotaoDeCampo>
          <AvisoDeErro estado={estado} />
        </>
      )}
    </li>
  );
}
