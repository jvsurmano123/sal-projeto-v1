import { useState } from 'react';
import { diaDoPacote } from '../componentes/prontidao.ts';
import { useFazendaNoCampo } from './fazendaNoCampo.tsx';
import type { EstadoDoEnvio } from './useSincronizacao.ts';

type Tentativa = {
  readonly tipo: EstadoDoEnvio['tipo'];
  readonly resultado: 'falhou' | 'sem_falha';
  readonly baixadoEmAntes: string;
};

function proximaTentativa(anterior: Tentativa, tipo: EstadoDoEnvio['tipo'], baixadoEm: string): Tentativa {
  if (tipo === 'falhou') return { ...anterior, tipo, resultado: 'falhou' };
  if (tipo === 'parado') return { ...anterior, tipo, resultado: 'sem_falha' };
  const baixouDepois = anterior.baixadoEmAntes !== baixadoEm;
  return { tipo, resultado: baixouDepois ? 'sem_falha' : anterior.resultado, baixadoEmAntes: baixadoEm };
}

export function useFalhaAoBaixar() {
  const { campo, envio } = useFazendaNoCampo();
  const { baixadoEm } = campo;
  const [tentativa, setTentativa] = useState<Tentativa>(() => ({
    tipo: envio.tipo,
    resultado: envio.tipo === 'falhou' && diaDoPacote(campo) !== campo.hoje ? 'falhou' : 'sem_falha',
    baixadoEmAntes: baixadoEm,
  }));
  if (tentativa.tipo !== envio.tipo) setTentativa(proximaTentativa(tentativa, envio.tipo, baixadoEm));
  return {
    falhou: tentativa.resultado === 'falhou' && tentativa.baixadoEmAntes === baixadoEm,
    esquecerFalha: () => {
      setTentativa((atual) => ({ ...atual, resultado: 'sem_falha' }));
    },
  };
}
