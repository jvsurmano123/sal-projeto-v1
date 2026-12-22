import type { LeitorDaGestao } from '@central/aplicacao';
import { sucesso, type RelatorioLido, type Resultado, type UsuarioParaAutorizar, type Visita } from '@central/dominio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import type { ErroDaLeitura, SituacaoDaLeitura } from '../../comum';

export type VisitaComRelatorio = {
  readonly tipo: 'em_partes';
  readonly visita: Visita;
  readonly lido: RelatorioLido;
  readonly usuario: UsuarioParaAutorizar;
};

export type VisitaAberta = VisitaComRelatorio | { readonly tipo: 'servidor_antigo'; readonly visita: Visita } | null;

type LerUsuario = (fazendaId: string) => Promise<Resultado<UsuarioParaAutorizar, ErroDaLeitura>>;

async function abrirVisita(
  gestao: Pick<LeitorDaGestao, 'lerVisita' | 'lerRelatorioDaVisita'>,
  lerUsuario: LerUsuario,
  id: string,
): Promise<Resultado<VisitaAberta, ErroDaLeitura>> {
  const [visita, lido] = await Promise.all([gestao.lerVisita(id), gestao.lerRelatorioDaVisita?.(id) ?? sucesso(null)]);
  if (!visita.ok) return visita;
  if (visita.valor === null) return sucesso(null);
  if (!lido.ok) return lido;
  if (lido.valor === null) return sucesso({ tipo: 'servidor_antigo', visita: visita.valor });
  const usuario = await lerUsuario(visita.valor.fazendaId);
  if (!usuario.ok) return usuario;
  return sucesso({
    tipo: 'em_partes',
    visita: lido.valor.fontes.visita,
    lido: lido.valor,
    usuario: usuario.valor,
  });
}

type Guardada = { readonly id: string; readonly situacao: SituacaoDaLeitura<VisitaAberta> };

export function useVisitaAberta(id: string) {
  const { gestao, lerUsuarioNaFazenda } = useCasosDeUso();
  const [guardada, setGuardada] = useState<Guardada>({ id, situacao: { tipo: 'carregando' } });
  const pedido = useRef(0);
  const reler = useCallback(async (): Promise<VisitaAberta> => {
    pedido.current += 1;
    const atual = pedido.current;
    const aberta = await abrirVisita(gestao, lerUsuarioNaFazenda, id);
    if (atual === pedido.current) {
      setGuardada((anterior) => {
        if (aberta.ok) return { id, situacao: { tipo: 'pronta', valor: aberta.valor } };
        const jaAberta = anterior.id === id && anterior.situacao.tipo === 'pronta' && anterior.situacao.valor !== null;
        return jaAberta ? anterior : { id, situacao: { tipo: 'falhou', erro: aberta.erro } };
      });
    }
    return aberta.ok ? aberta.valor : null;
  }, [gestao, lerUsuarioNaFazenda, id]);
  useEffect(() => {
    void Promise.resolve().then(reler);
    return () => {
      pedido.current += 1;
    };
  }, [reler]);
  const atualizar = useCallback(() => {
    void reler();
  }, [reler]);
  const situacao: SituacaoDaLeitura<VisitaAberta> = guardada.id === id ? guardada.situacao : { tipo: 'carregando' };
  return { situacao, atualizar, reler };
}
