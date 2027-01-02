import {
  acoesDoPreparo,
  autorizar,
  PALAVRA_DA_ACAO_NO_RELATORIO,
  type AcaoNoPreparoComEstado,
  type EstadoDaAcaoNoRelatorio,
  type PreparoDaVisita,
} from '@central/dominio';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { diaEMes } from '../rotina/compartilhado/dia.ts';
import { ICONE_A_FAZER, SeloDaRotina, type TomDoSelo } from '../rotina/compartilhado/SeloDaRotina.tsx';
import { DecisaoDaAcao } from './DecisaoDaAcao.tsx';
import { decisaoGuardada, type DecisaoGuardada } from './preparoNoCelular.ts';

const TOM: Readonly<Record<EstadoDaAcaoNoRelatorio, TomDoSelo>> = {
  cumprida: 'ok',
  feita_a_conferir: 'warning',
  aberta: 'informativo',
  vencida: 'danger',
};

const TEXTO_DA_DECISAO: Readonly<Record<DecisaoGuardada, string>> = {
  na_fila: 'Decisão guardada neste celular. Sobe quando tiver sinal.',
  em_revisao: 'Sua decisão foi para a revisão. Não precisa repetir.',
};

function AcaoCombinada({
  acao,
  visitaId,
}: {
  readonly acao: AcaoNoPreparoComEstado;
  readonly visitaId: string | null;
}) {
  const { campo, perfil, fazendaId } = useFazendaNoCampo();
  const { estado, motivo } = acao;
  const decisao = decisaoGuardada(campo.fila, acao.id);
  const podeDecidir =
    estado === 'feita_a_conferir' &&
    decisao === null &&
    autorizar(perfil.usuario, { tipo: 'validar_acao' }, { id: fazendaId }).ok;
  const reaberta = acao.situacao === 'aberta' && motivo !== null && motivo !== '';
  return (
    <li className="flex flex-col gap-2 border-t border-border pt-3">
      <p className="text-base leading-6 font-semibold break-words">{acao.titulo}</p>
      <p className="text-base leading-6">{`${acao.responsavel} · prazo ${diaEMes(acao.prazo)}`}</p>
      <p>
        <SeloDaRotina
          tom={TOM[estado]}
          palavra={PALAVRA_DA_ACAO_NO_RELATORIO[estado]}
          {...(estado === 'aberta' ? { icone: ICONE_A_FAZER } : {})}
        />
      </p>
      {reaberta ? <p className="text-base leading-6 break-words">{`Reaberta: ${motivo}`}</p> : null}
      {decisao === null ? null : (
        <p role="status" className="text-base leading-6">
          {TEXTO_DA_DECISAO[decisao]}
        </p>
      )}
      {podeDecidir ? <DecisaoDaAcao acao={acao} visitaId={visitaId} /> : null}
    </li>
  );
}

type Props = {
  readonly preparo: PreparoDaVisita;
  readonly visitaId: string | null;
  readonly geradasAgora: ReadonlyArray<string>;
};

export function AcoesDoPreparo({ preparo, visitaId, geradasAgora }: Props) {
  const { campo } = useFazendaNoCampo();
  const acoes = acoesDoPreparo(preparo, campo.hoje).filter(({ id }) => !geradasAgora.includes(id));
  if (!preparo.temVisitaAnterior && acoes.length === 0) return null;
  const tudoCumprido = acoes.every(({ estado }) => estado === 'cumprida');
  return (
    <section aria-label="O que ficou combinado" className="flex flex-col gap-3">
      <h3 className="font-body text-lg leading-6 font-semibold">O que ficou combinado</h3>
      {tudoCumprido ? <p className="text-base leading-6">Tudo o que foi combinado está cumprido.</p> : null}
      <ul className="flex flex-col gap-3">
        {acoes.map((acao) => (
          <AcaoCombinada key={acao.id} acao={acao} visitaId={visitaId} />
        ))}
      </ul>
    </section>
  );
}
