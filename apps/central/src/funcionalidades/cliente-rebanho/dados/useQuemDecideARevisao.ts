import type { EventoDoRebanhoDaTelaDeRebanho } from '@central/aplicacao';
import { conferirRevisaoDoLancamento, type UsuarioParaAutorizar } from '@central/dominio';
import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type PodeDecidirARevisao = (evento: EventoDoRebanhoDaTelaDeRebanho) => boolean;

const NINGUEM: PodeDecidirARevisao = () => false;

export function useQuemDecideARevisao(fazendaId: string): PodeDecidirARevisao {
  const { lerUsuarioNaFazenda } = useCasosDeUso();
  const [usuario, setUsuario] = useState<UsuarioParaAutorizar | null>(null);
  useEffect(() => {
    let vigente = true;
    setUsuario(null);
    void lerUsuarioNaFazenda(fazendaId).then((lido) => {
      if (vigente) setUsuario(lido.ok ? lido.valor : null);
    });
    return () => {
      vigente = false;
    };
  }, [lerUsuarioNaFazenda, fazendaId]);
  if (usuario === null) return NINGUEM;
  return (evento) => conferirRevisaoDoLancamento({ usuario, fazendaId, autorId: evento.autorId }).ok;
}
