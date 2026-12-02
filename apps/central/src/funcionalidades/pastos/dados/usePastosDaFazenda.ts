import type { PastosDaFazenda } from '@central/aplicacao';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { useCallback, useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';

export type LeituraDosPastos =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'sem_permissao' }
  | { readonly tipo: 'falhou'; readonly falha: 'sem_sinal' | 'erro' }
  | { readonly tipo: 'pronta'; readonly usuario: UsuarioParaAutorizar; readonly pastos: PastosDaFazenda };

type CasosDeUso = ReturnType<typeof useCasosDeUso>;

const RECUSAS = new Set(['sem_vinculo_com_a_fazenda', 'acao_fora_do_perfil', 'retiro_fora_do_escopo']);

function falhou(codigo: string): LeituraDosPastos {
  if (RECUSAS.has(codigo)) return { tipo: 'sem_permissao' };
  return { tipo: 'falhou', falha: codigo === 'sem_conexao' ? 'sem_sinal' : 'erro' };
}

async function lerPastos(casos: CasosDeUso, fazendaId: string): Promise<LeituraDosPastos> {
  const usuario = await casos.lerUsuarioNaFazenda(fazendaId);
  if (!usuario.ok) return falhou(usuario.erro.codigo);
  const pastos = await casos.consultarPastos({ usuario: usuario.valor, fazendaId });
  if (!pastos.ok) return falhou(pastos.erro.codigo);
  return { tipo: 'pronta', usuario: usuario.valor, pastos: pastos.valor };
}

export function usePastosDaFazenda(fazendaId: string) {
  const casos = useCasosDeUso();
  const [leitura, setLeitura] = useState<LeituraDosPastos>({ tipo: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    lerPastos(casos, fazendaId).then(
      (lida) => {
        if (ativo) setLeitura(lida);
      },
      () => {
        if (ativo) setLeitura({ tipo: 'falhou', falha: 'erro' });
      },
    );
    return () => {
      ativo = false;
    };
  }, [casos, fazendaId, tentativa]);

  const recarregar = useCallback(() => {
    setTentativa((anterior) => anterior + 1);
  }, []);
  const tentarDeNovo = useCallback(() => {
    setLeitura({ tipo: 'carregando' });
    setTentativa((anterior) => anterior + 1);
  }, []);
  return { leitura, recarregar, tentarDeNovo };
}
