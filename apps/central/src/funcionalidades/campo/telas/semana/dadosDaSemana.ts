import type { CampoNoAparelho, FazendaDoPerfil } from '@central/aplicacao';
import { pacoteBaixado } from '@central/dominio';
import { useCallback, useEffect, useState } from 'react';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { usePerfilDoCampo } from '../PortaoDoCampo.tsx';

export type FazendaNoCelular = {
  readonly id: string;
  readonly nome: string;
  readonly baixadaEm: string | null;
  readonly proximaVisita: { readonly dia: string; readonly objetivo: string } | null;
};

function proximaVisita(campo: CampoNoAparelho): FazendaNoCelular['proximaVisita'] {
  const visita = (campo.foto.consultor?.agenda ?? [])
    .filter(({ dia, situacao }) => dia >= campo.hoje && situacao === 'agendada')
    .toSorted((a, b) => a.dia.localeCompare(b.dia))[0];
  return visita === undefined ? null : { dia: visita.dia, objetivo: visita.objetivo };
}

function noCelular(fazenda: FazendaDoPerfil, campo: CampoNoAparelho | null): FazendaNoCelular {
  const baixada = campo !== null && pacoteBaixado(campo.foto);
  return {
    id: fazenda.id,
    nome: fazenda.nome,
    baixadaEm: baixada ? campo.baixadoEm : null,
    proximaVisita: campo === null ? null : proximaVisita(campo),
  };
}

export function useFazendasNoCelular(): ReadonlyArray<FazendaNoCelular> | null {
  const { fazendas } = usePerfilDoCampo();
  const { lerCampo, observarCampo } = useCasosDoCampo();
  const [lidas, setLidas] = useState<ReadonlyArray<FazendaNoCelular> | null>(null);
  useEffect(() => {
    let ativo = true;
    const ler = () => {
      void Promise.all(fazendas.map(async (fazenda) => noCelular(fazenda, await lerCampo(fazenda.id)))).then(
        (novas) => {
          if (ativo) setLidas(novas);
        },
      );
    };
    ler();
    const parar = observarCampo(ler);
    return () => {
      ativo = false;
      parar();
    };
  }, [fazendas, lerCampo, observarCampo]);
  return lidas;
}

export type Baixando =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'baixando'; readonly atual: number; readonly total: number }
  | { readonly tipo: 'feito'; readonly falharam: ReadonlyArray<string> };

export function useBaixarFazendas() {
  const { sincronizarCampo } = useCasosDoCampo();
  const { usuario } = usePerfilDoCampo();
  const [estado, setEstado] = useState<Baixando>({ tipo: 'parado' });
  const baixar = useCallback(
    async (fazendas: ReadonlyArray<FazendaDoPerfil>) => {
      const falharam: string[] = [];
      for (const [posicao, fazenda] of fazendas.entries()) {
        setEstado({ tipo: 'baixando', atual: posicao + 1, total: fazendas.length });
        const resultado = await sincronizarCampo({ fazendaId: fazenda.id, usuario });
        if (!resultado.ok) falharam.push(fazenda.nome);
      }
      setEstado({ tipo: 'feito', falharam });
    },
    [sincronizarCampo, usuario],
  );
  return { estado, baixar };
}

export function fusoDoCelular(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
