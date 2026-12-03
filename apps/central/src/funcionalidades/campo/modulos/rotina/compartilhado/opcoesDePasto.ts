import type { PacoteDoCampo } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import type { OpcaoDoSeletor } from './SeletorNativo.tsx';

export function opcoesDePasto(pacote: PacoteDoCampo, retiroId: string | null): ReadonlyArray<OpcaoDoSeletor> {
  return pacote.pastos
    .filter((pasto) => retiroId === null || pasto.retiroId === retiroId)
    .map(({ id, nome, areaHa }) => {
      const ocupado = pacote.lotes.some((lote) => lote.ativo && lote.pastoId === id);
      const partes = [nome, areaHa === null ? null : `${numero(areaHa)} ha`, ocupado ? 'com lote' : 'vazio'];
      return { valor: id, rotulo: partes.filter((parte) => parte !== null).join(' · ') };
    });
}
