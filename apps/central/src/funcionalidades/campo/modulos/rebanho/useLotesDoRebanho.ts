import { autorizar, lotesACaminhoNosRetiros, type LoteACaminho, type LoteDoCampo } from '@central/dominio';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { lotesDoRetiro } from './apoioDoRebanho.ts';

export type LotesDoRebanho = {
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly partindo: ReadonlyArray<LoteACaminho>;
  readonly chegando: ReadonlyArray<LoteACaminho>;
  readonly retiroNome: string | null;
};

export function useLotesDoRebanho(): LotesDoRebanho {
  const { perfil, fazendaId, campo, retiroId } = useFazendaNoCampo();
  const permitidos = campo.foto.retiros.filter(
    ({ id }) => autorizar(perfil.usuario, { tipo: 'lancar_rebanho', retiroId: id }, { id: fazendaId }).ok,
  );
  const ids = permitidos.map(({ id }) => id);
  const unico = permitidos.length === 1 ? permitidos[0] : undefined;
  const escolhido = retiroId !== null && ids.includes(retiroId) ? retiroId : (unico?.id ?? null);
  const { partindo, chegando } = lotesACaminhoNosRetiros(campo.foto, escolhido === null ? ids : [escolhido]);
  const idsPartindo = partindo.map(({ loteId }) => loteId);
  return {
    lotes: lotesDoRetiro(campo.foto, ids, escolhido).filter(({ id }) => !idsPartindo.includes(id)),
    partindo,
    chegando,
    retiroNome: permitidos.find(({ id }) => id === escolhido)?.nome ?? null,
  };
}
