import { sucesso, type Resultado } from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import {
  conferirAjuste,
  paraATela,
  type AjusteDoPastoConferido,
  type ComandoDeAjustarParametrosDoPasto,
  type ErroDoAjusteDoPasto,
} from '../ajusteDoPasto.ts';
import type { ChaveReutilizada, LeitorDoPadraoDoPasto, RepositorioDeCadastroDoNucleo } from '../portasDoCadastro.ts';

export type DependenciasDeAjustarParametrosDoPasto = {
  readonly cadastro: Pick<RepositorioDeCadastroDoNucleo, 'lerPasto' | 'guardarParametrosDoPasto'>;
  readonly padroes: LeitorDoPadraoDoPasto;
  readonly relogio: Relogio;
};

export function criarAjustarParametrosDoPasto(dependencias: DependenciasDeAjustarParametrosDoPasto) {
  return async function ajustarParametrosDoPasto(
    comando: ComandoDeAjustarParametrosDoPasto,
  ): Promise<Resultado<AjusteDoPastoConferido, ErroDoAjusteDoPasto | ChaveReutilizada>> {
    const conferido = await conferirAjuste(dependencias, comando);
    if (!conferido.ok) return conferido;
    const guardado = await dependencias.cadastro.guardarParametrosDoPasto({
      fazendaId: comando.fazendaId,
      pastoId: comando.pastoId,
      forrageiraId: comando.forrageiraId,
      fracaoDaAreaEfetiva: conferido.valor.fracaoDaAreaEfetiva,
      ajuste: conferido.valor.ajuste,
      autorId: comando.usuario.id,
      ajustadoEm: dependencias.relogio.agora(),
    });
    return guardado.ok ? sucesso(paraATela(conferido.valor)) : guardado;
  };
}
