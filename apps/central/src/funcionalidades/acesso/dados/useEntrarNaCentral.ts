import type { AcessoACentral } from '@central/dominio';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import type { Credenciais, EstadoDoFormulario } from '../componentes/FormularioDeEntrar';

export function useEntrarNaCentral(aoEntrar: (acesso: AcessoACentral) => void) {
  const { entrarNaCentral } = useCasosDeUso();
  const [estado, setEstado] = useState<EstadoDoFormulario>({ tipo: 'pronto' });

  async function entrar(credenciais: Credenciais) {
    setEstado({ tipo: 'entrando' });
    const resultado = await entrarNaCentral(credenciais);
    if (!resultado.ok) {
      setEstado({ tipo: 'recusado', erro: resultado.erro });
      return;
    }
    setEstado({ tipo: 'pronto' });
    aoEntrar(resultado.valor);
  }

  return {
    estado,
    entrar: (credenciais: Credenciais) => {
      void entrar(credenciais);
    },
  };
}
