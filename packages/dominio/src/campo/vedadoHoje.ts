import { sucesso } from '../compartilhado/resultado.ts';
import { recusar, type AplicacaoNoPacote, type ContextoDoFato } from './apoio.ts';
import type { PayloadsDoCampo } from './lancamento.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';
import { realizadasQueSobrepoem, vedacaoPlanejadaDeHoje } from './vedacaoPlanejadaDoCampo.ts';

export function aplicarVedadoHoje(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['vedacao'],
  { dia, hoje }: ContextoDoFato,
): AplicacaoNoPacote {
  if (dia > hoje) return recusar('dia_no_futuro', 'diaFato');
  if (payload.inicio !== dia) return recusar('dia_fora_de_hoje', 'inicio');
  const planejada = vedacaoPlanejadaDeHoje(pacote, payload.pastoId, dia);
  if (planejada === undefined) return recusar('sem_vedacao_planejada', 'pastoId');
  if (payload.fim !== planejada.fim || payload.motivo !== planejada.motivo)
    return recusar('fora_da_vedacao_planejada', 'fim');
  if (realizadasQueSobrepoem(pacote, payload.pastoId, payload).length > 0)
    return recusar('vedacao_sobreposta', 'inicio');
  const realizada = {
    pastoId: payload.pastoId,
    inicio: dia,
    fim: planejada.fim,
    motivo: planejada.motivo,
    realizadoEm: dia,
  };
  return sucesso({ ...pacote, vedacoes: [...pacote.vedacoes, realizada] });
}
