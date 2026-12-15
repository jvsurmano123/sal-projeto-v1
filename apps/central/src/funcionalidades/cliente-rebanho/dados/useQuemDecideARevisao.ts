import type { EventoDoRebanhoDaTelaDeRebanho } from '@central/aplicacao';
import { conferirRevisaoDoLancamento, type UsuarioParaAutorizar } from '@central/dominio';
import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type PodeDecidirARevisao = (evento: EventoDoRebanhoDaTelaDeRebanho) => boolean;

type UsuarioLido = { readonly fazendaId: string; readonly usuario: UsuarioParaAutorizar | null };

const NINGUEM: PodeDecidirARevisao = () => false;

export function useQuemDecideARevisao(fazendaId: string): PodeDecidirARevisao {
  const { lerUsuarioNaFazenda } = useCasosDeUso();
  const [lido, setLido] = useState<UsuarioLido | null>(null);
  useEffect(() => {
    let vigente = true;
    void lerUsuarioNaFazenda(fazendaId).then((resultado) => {
      if (vigente) setLido({ fazendaId, usuario: resultado.ok ? resultado.valor : null });
    });
    return () => {
      vigente = false;
    };
  }, [lerUsuarioNaFazenda, fazendaId]);
  const usuario = lido?.fazendaId === fazendaId ? lido.usuario : null;
  if (usuario === null) return NINGUEM;
  return (evento) => conferirRevisaoDoLancamento({ usuario, fazendaId, autorId: evento.autorId }).ok;
}
