import type { PacoteDoCampo, TratoDoCampo } from '@central/dominio';
import { BotaoDeCampo, NumeroComUnidade } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import { aFalta } from '../compartilhado/aFalta.ts';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { NUMERO_DE_CAMPO } from '../compartilhado/classes.ts';
import { ICONE_A_FAZER, SeloDaRotina } from '../compartilhado/SeloDaRotina.tsx';
import { useBaixaDeTrato } from './useBaixaDeTrato.ts';

type Props = { readonly pacote: PacoteDoCampo; readonly trato: TratoDoCampo };

function SituacaoDoTrato({ falta, feita }: { readonly falta: number; readonly feita: number }) {
  if (falta <= 0) return <SeloDaRotina tom="ok" palavra="Feito" />;
  if (feita > 0) return <SeloDaRotina tom="warning" palavra="Parcial" />;
  return <SeloDaRotina tom="informativo" palavra="A fazer" icone={ICONE_A_FAZER} />;
}

export function CartaoDeTrato({ pacote, trato }: Props) {
  const baixa = useBaixaDeTrato(pacote, trato);
  const insumo = pacote.insumos.find(({ id }) => id === trato.insumoId)?.nome ?? 'Insumo';
  const pasto = pacote.pastos.find(({ id }) => id === trato.pastoId)?.nome ?? 'Pasto';
  return (
    <li className="flex flex-col gap-3 border-2 border-border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h2 className="text-lg leading-6 font-semibold">{trato.nome}</h2>
          <p className="text-base leading-5">{`Pasto ${pasto} · ${insumo} · ${numero(trato.doseKgHa, 1)} kg/ha`}</p>
        </div>
        <SituacaoDoTrato falta={baixa.falta} feita={baixa.feita} />
      </div>
      <dl className="grid grid-cols-2 gap-x-3 text-base tabular-nums">
        <dt>Planejado</dt>
        <dd className="text-right">{`${numero(trato.areaHa, 2)} ha · ${numero(trato.areaHa * trato.doseKgHa, 1)} kg`}</dd>
        <dt>Feito</dt>
        <dd className="text-right">{`${numero(baixa.feita, 2)} ha · ${numero(baixa.quilosFeitos, 1)} kg`}</dd>
      </dl>
      {baixa.falta <= 0 ? null : (
        <>
          <NumeroComUnidade
            rotulo={`Área feita em ${trato.nome}`}
            unidade="ha"
            value={baixa.areaTexto}
            onChange={(evento) => {
              baixa.mudarArea(evento.target.value);
            }}
            className={NUMERO_DE_CAMPO}
          />
          <NumeroComUnidade
            rotulo={`Quantidade usada em ${trato.nome}`}
            unidade="kg"
            value={baixa.quilosTexto}
            onChange={(evento) => {
              baixa.mudarQuilos(evento.target.value);
            }}
            className={NUMERO_DE_CAMPO}
          />
          <BotaoDeCampo
            aria-label={`Dar baixa em ${trato.nome}`}
            {...aFalta(baixa.oQueFalta)}
            carregando={baixa.estado.tipo === 'salvando'}
            onClick={baixa.darBaixa}
          >
            {`Dar baixa · ${numero(baixa.area ?? 0, 2)} ha`}
          </BotaoDeCampo>
          <AvisoDeErro estado={baixa.estado} />
        </>
      )}
    </li>
  );
}
