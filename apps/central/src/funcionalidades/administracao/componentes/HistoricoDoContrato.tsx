import type { ContratoLido } from '@central/aplicacao';
import {
  contratoHistoricoDosValores,
  contratoMensalidadeNoDia,
  contratoReajusteAgendado,
  sucesso,
  type ContratoValorVersionado,
} from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { textoDoDia, textoEmReais, useLeitura } from '../../comum';
import type { VisaoDoValor } from '../valorSoDaDiretoria.ts';
import { PdfsDoContrato } from './PdfsDoContrato.tsx';

function useHistoricoDoContrato(contratoId: string) {
  const { gestao } = useCasosDeUso();
  return useLeitura(
    useCallback(async () => {
      const ler = gestao.lerHistoricoDoContrato;
      if (ler === undefined) return sucesso(null);
      return ler(contratoId);
    }, [gestao, contratoId]),
  );
}

function textoDaVigencia(valor: ContratoValorVersionado): string {
  return valor.vigenteDesde === null ? 'desde o início' : `desde ${textoDoDia(valor.vigenteDesde)}`;
}

function ValoresDoContrato(props: {
  readonly valores: ReadonlyArray<ContratoValorVersionado>;
  readonly hoje: string;
  readonly inicio: string;
}) {
  const { valores, hoje, inicio } = props;
  const historico = contratoHistoricoDosValores(valores).toReversed();
  const vigente = contratoMensalidadeNoDia(valores, hoje < inicio ? inicio : hoje);
  const agendado = contratoReajusteAgendado(valores, hoje);
  return (
    <section aria-label="Histórico do valor" className="flex flex-col gap-2">
      <h3 className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Histórico do valor
      </h3>
      <p className="text-sm text-foreground">
        Vale hoje:{' '}
        <span className="font-semibold tabular-nums">
          {vigente === null ? 'sem valor' : `${textoEmReais(vigente)} por mês`}
        </span>
      </p>
      {agendado === null || agendado.vigenteDesde === null ? null : (
        <SeloDeStatus
          estado="info"
          palavra={`Reajuste para ${textoEmReais(agendado.mensalidade)} a partir de ${textoDoDia(agendado.vigenteDesde)}`}
        />
      )}
      {historico.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem valor guardado.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
              <th scope="col" className="px-3 py-2 text-left">
                Versão
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Mensalidade
              </th>
              <th scope="col" className="px-3 py-2 text-left">
                Vigência
              </th>
            </tr>
          </thead>
          <tbody>
            {historico.map((valor) => (
              <tr key={valor.versao} className="border-b border-border">
                <td className="px-3 py-2 tabular-nums">v{valor.versao}</td>
                <td className="px-3 py-2 text-right tabular-nums">{textoEmReais(valor.mensalidade)}</td>
                <td className="px-3 py-2">{textoDaVigencia(valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function HistoricoDoContrato({
  contrato,
  hoje,
  visao,
}: {
  readonly contrato: ContratoLido;
  readonly hoje: string;
  readonly visao: VisaoDoValor;
}) {
  const leitura = useHistoricoDoContrato(contrato.id);
  const { situacao } = leitura;
  if (situacao.tipo === 'carregando') {
    return (
      <div role="status" aria-busy="true" className="h-24 animate-pulse bg-secondary motion-reduce:animate-none">
        <span className="sr-only">Carregando o histórico do contrato</span>
      </div>
    );
  }
  if (situacao.tipo === 'falhou') {
    return (
      <p role="alert" className="text-sm text-foreground">
        Não deu para ler o histórico do contrato.{' '}
        <button type="button" className="font-medium text-primary underline" onClick={leitura.atualizar}>
          Tentar de novo
        </button>
      </p>
    );
  }
  if (situacao.valor === null) return null;
  return (
    <>
      {visao === 'com_valor' ? (
        <ValoresDoContrato valores={situacao.valor.valores} hoje={hoje} inicio={contrato.inicio} />
      ) : null}
      <PdfsDoContrato contratoId={contrato.id} arquivos={situacao.valor.arquivos} aoEnviar={leitura.atualizar} />
    </>
  );
}
