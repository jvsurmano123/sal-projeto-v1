import { Botao } from '@central/ui';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { NumerosDaRetrospectiva } from '../componentes/NumerosDaRetrospectiva.tsx';

export const prancheta = 'T-273' as const;

export function TelaRetrospectiva() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.documentos.retrospectiva);
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-273"
      titulo="Retrospectiva anual"
      descricao={
        leitura.estado.tipo === 'pronta'
          ? `${leitura.estado.dados.fazenda} · ${String(leitura.estado.dados.ano)}`
          : undefined
      }
      leitura={leitura}
      acoes={
        <>
          <Botao variante="secundario" onClick={simular}>
            Gerar PDF
          </Botao>
          <Botao onClick={simular}>Entregar ao cliente</Botao>
        </>
      }
    >
      {(conteudo) => (
        <>
          <NumerosDaRetrospectiva conteudo={conteudo} />
          <Cartao titulo="Próximos passos">
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-5 text-foreground">
              {conteudo.proximosPassos.map((passo) => (
                <li key={passo}>{passo}</li>
              ))}
            </ol>
          </Cartao>
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
