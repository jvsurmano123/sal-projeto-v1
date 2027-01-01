import { Check, ChevronRight, Download, X } from 'lucide-react';
import { Link } from 'react-router';
import { diaCurto } from '../../componentes/formatos.ts';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { sacosPorExtenso } from './apoio/numeros.ts';
import { EstadoSemRetiro } from './apoio/EstadoSemRetiro.tsx';
import { ResumoDaRota } from './apoio/ResumoDaRota.tsx';
import { deuProblema, estaNoAparelho, foiLancada, useRotaDoRetiro, type ItemDaRota } from './apoio/useRotaDoRetiro.ts';
import { cn } from '@central/ui';
import { FORA_DOS_NUMEROS } from './apoio/textosDoCochoJaLancado.ts';
import { caminhoDaParada, chaveDaParada } from './apoio/caminhoDaParada.ts';

export const prancheta = 'T-512' as const;

const MARCA = 'flex size-8 shrink-0 items-center justify-center rounded-full text-base font-bold';

type PropsDaMarca = { readonly item: ItemDaRota; readonly posicao: number; readonly proxima: boolean };

function Marca({ item, posicao, proxima }: PropsDaMarca) {
  if (!foiLancada(item)) {
    return (
      <span className={cn(MARCA, 'border-2', proxima ? 'border-primary text-primary' : 'border-foreground')}>
        {posicao}
      </span>
    );
  }
  if (deuProblema(item)) {
    return (
      <span className={cn(MARCA, 'bg-status-danger text-primary-foreground')}>
        <X aria-label="Falha no envio" size={16} strokeWidth={3} />
      </span>
    );
  }
  if (estaNoAparelho(item)) {
    return (
      <span className={cn(MARCA, 'bg-status-offline text-primary-foreground')}>
        <Download aria-label="Salvo no aparelho" size={16} strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <span className={cn(MARCA, 'bg-status-ok text-primary-foreground')}>
      <Check aria-label="Enviado" size={16} strokeWidth={3} />
    </span>
  );
}

function descricao({ parada, situacao }: ItemDaRota): string {
  if (parada.lancamentoId !== null) {
    const sacos = sacosPorExtenso(parada.sacosLancados ?? 0);
    if (situacao === 'recusado' || situacao === 'rejeitado') return `${sacos} · falha no envio · ver`;
    return situacao === 'aguardando_envio' ? `${sacos} · salvo no aparelho` : `${sacos} · enviado`;
  }
  if (parada.instrucao.tipo === 'sacos')
    return `${sacosPorExtenso(parada.instrucao.sacos)} de ${parada.suplemento.nome}`;
  return parada.instrucao.tipo === 'sem_plano' ? 'sem plano · lançar livre' : 'sem peso do saco · peça o cadastro';
}

type PropsDaLinha = {
  readonly item: ItemDaRota;
  readonly posicao: number;
  readonly proxima: boolean;
  readonly para: string;
};

function LinhaDaRota({ item, posicao, proxima, para }: PropsDaLinha) {
  return (
    <Link
      to={para}
      className={cn(
        'flex items-center gap-3 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground',
        proxima ? 'min-h-18 border-2 border-primary bg-card px-3' : 'min-h-15 border-b border-border',
      )}
    >
      <Marca item={item} posicao={posicao} proxima={proxima} />
      <span className="flex min-w-0 grow flex-col">
        {proxima ? (
          <span className="text-base leading-4 font-semibold tracking-widest text-primary uppercase">Próxima</span>
        ) : null}
        <span className="text-base leading-5 font-semibold">{`${item.parada.cocho.nome} · ${item.parada.lote.nome}`}</span>
        <span className={cn('text-base leading-5', deuProblema(item) && 'font-semibold text-status-danger')}>
          {descricao(item)}
        </span>
        {item.foraDosNumeros ? <span className="text-base leading-5 text-foreground">{FORA_DOS_NUMEROS}</span> : null}
      </span>
      {proxima ? (
        <ChevronRight aria-hidden="true" size={22} strokeWidth={2.5} className="shrink-0 text-primary" />
      ) : null}
    </Link>
  );
}

export function TelaRotaDoDia() {
  const rota = useRotaDoRetiro();
  const { fazendaId, campo } = useFazendaNoCampo();
  const voltar = `/campo/${fazendaId}/distribuicao`;
  if (rota.tipo !== 'pronta') {
    return (
      <TelaDoCampo titulo="Rota do dia" voltarPara={voltar}>
        <EstadoSemRetiro motivo={rota.tipo} />
      </TelaDoCampo>
    );
  }
  const proxima = rota.itens.findIndex((item) => !foiLancada(item));
  return (
    <TelaDoCampo titulo="Rota do dia" subtitulo={`${rota.retiroNome} · ${diaCurto(rota.dia)}`} voltarPara={voltar}>
      <ResumoDaRota itens={rota.itens} />
      <h2 className="font-body text-base leading-5 font-semibold tracking-widest uppercase">Na ordem da rota</h2>
      <ol className="-mt-2 flex flex-col">
        {rota.itens.map((item, indice) => {
          const anterior = rota.itens[indice - 1]?.parada.cocho.pastoId;
          const pasto = campo.foto.pastos.find(({ id }) => id === item.parada.cocho.pastoId)?.nome;
          return (
            <li key={chaveDaParada(item.parada)}>
              {anterior === item.parada.cocho.pastoId ? null : (
                <p className="mt-2 bg-secondary px-1 py-1 text-base leading-5 font-semibold tracking-widest uppercase">
                  {pasto ?? 'Pasto'}
                </p>
              )}
              <LinhaDaRota
                item={item}
                posicao={indice + 1}
                proxima={indice === proxima}
                para={caminhoDaParada(voltar, item.parada)}
              />
            </li>
          );
        })}
      </ol>
    </TelaDoCampo>
  );
}
