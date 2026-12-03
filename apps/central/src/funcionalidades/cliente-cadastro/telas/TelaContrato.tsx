import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { CorpoDoContrato } from '../componentes/CorpoDoContrato.tsx';

export const prancheta = 'T-282' as const;

export function TelaContrato() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.contrato);
  return (
    <PaginaDaAba sobretitulo="T-282" titulo="Contrato" leitura={leitura}>
      {(conteudo) => <CorpoDoContrato conteudo={conteudo} />}
    </PaginaDaAba>
  );
}
