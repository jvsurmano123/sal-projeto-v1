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
import { caminhoDaParada, chaveDaParada } from './apoio/caminhoDaParada.ts';

export const prancheta = 'T-512' as const;

const MARCA = 'flex size-9 shrink-0 items-center justify-center rounded-full text-base font-bold';

function Marca({ item, posicao }: { readonly item: ItemDaRota; readonly posicao: number }) {
  if (!foiLancada(item)) {
    return <span className={cn(MARCA, 'border-2 border-foreground bg-card')}>{posicao}</span>;
  }
  if (deuProblema(item)) {
    return (
      <span className={cn(MARCA, 'bg-status-danger text-primary-foreground')}>
        <X aria-label="Falha no envio" size={20} />
      </span>
    );
  }
  if (estaNoAparelho(item)) {
    return (
      <span className={cn(MARCA, 'bg-status-offline text-primary-foreground')}>
        <Download aria-label="Salvo no aparelho" size={20} />
      </span>
    );
  }
  return (
    <span className={cn(MARCA, 'bg-status-ok text-primary-foreground')}>
      <Check aria-label="Enviado" size={20} />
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

export function TelaRotaDoDia() {
  const rota = useRotaDoRetiro();
  const { fazendaId } = useFazendaNoCampo();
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
      <h2 className="text-base leading-5 font-semibold tracking-wider uppercase">Na ordem da rota</h2>
      <ol className="flex flex-col">
        {rota.itens.map((item, indice) => (
          <li key={chaveDaParada(item.parada)}>
            <Link
              to={caminhoDaParada(voltar, item.parada)}
              className={cn(
                'flex min-h-16 items-center gap-3 border-b border-border px-1 py-3 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground',
                indice === proxima && 'border-2 border-primary bg-card px-3',
              )}
            >
              <Marca item={item} posicao={indice + 1} />
              <span className="flex min-w-0 grow flex-col">
                {indice === proxima ? (
                  <span className="text-base leading-5 font-semibold tracking-wider text-primary uppercase">
                    Próxima
                  </span>
                ) : null}
                <span className="text-lg leading-6 font-semibold">{`${item.parada.cocho.nome} · ${item.parada.lote.nome}`}</span>
                <span className={cn('text-base leading-5', deuProblema(item) && 'font-semibold text-status-danger')}>
                  {descricao(item)}
                </span>
              </span>
              <ChevronRight aria-hidden="true" size={20} className="shrink-0 text-primary" />
            </Link>
          </li>
        ))}
      </ol>
    </TelaDoCampo>
  );
}
