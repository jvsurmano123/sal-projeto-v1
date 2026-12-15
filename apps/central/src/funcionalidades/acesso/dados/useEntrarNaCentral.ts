import { identificarQuemEntra, senhaPodeSerCodigoProvisorio, type AcessoACentral } from '@central/dominio';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import type { Credenciais, EstadoDoFormulario } from '../componentes/FormularioDeEntrar';

export type CodigoDoPrimeiroAcesso = { readonly usuario: string; readonly codigo: string };

export function useEntrarNaCentral(
  aoEntrar: (acesso: AcessoACentral) => void,
  aoPedirPrimeiroAcesso: (pedido: CodigoDoPrimeiroAcesso) => void,
) {
  const { entrarNaCentral } = useCasosDeUso();
  const [estado, setEstado] = useState<EstadoDoFormulario>({ tipo: 'pronto' });

  async function entrar({ entrada, senha }: Credenciais) {
    setEstado({ tipo: 'entrando' });
    const quem = identificarQuemEntra(entrada);
    const resultado = await entrarNaCentral({ email: quem.email, senha });
    if (resultado.ok) {
      setEstado({ tipo: 'pronto' });
      aoEntrar(resultado.valor);
      return;
    }
    if (
      quem.tipo === 'usuario' &&
      resultado.erro.codigo === 'credenciais_invalidas' &&
      senhaPodeSerCodigoProvisorio(quem, senha)
    ) {
      setEstado({ tipo: 'pronto' });
      aoPedirPrimeiroAcesso({ usuario: quem.usuario, codigo: senha });
      return;
    }
    setEstado({ tipo: 'recusado', erro: resultado.erro });
  }

  return {
    estado,
    entrar: (credenciais: Credenciais) => {
      void entrar(credenciais);
    },
  };
}
