import { Botao } from '@central/ui';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { QuadroDasCompras, TabelaDosSaldos, reaisInteiros } from '../componentes/TabelasDoEstoque.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { OrigemDaLeitura } from '../portas.ts';
import type { EstoqueDaFazenda } from '../tipos.ts';

export const prancheta = 'T-405' as const;

function Desembolso({ estoque, vePreco }: { readonly estoque: EstoqueDaFazenda; readonly vePreco: 'sim' | 'nao' }) {
  if (vePreco === 'nao') return <>Desembolso {estoque.desembolsoPeriodo}: sem acesso a valores</>;
  if (estoque.desembolsoEstimado === null) return <>Desembolso {estoque.desembolsoPeriodo}: sem base</>;
  return (
    <>
      Desembolso {estoque.desembolsoPeriodo}{' '}
      <span className="font-semibold text-foreground">≈ {reaisInteiros(estoque.desembolsoEstimado)}</span>
    </>
  );
}

function CorpoDoEstoque(props: {
  readonly estoque: EstoqueDaFazenda;
  readonly aviso: string | null;
  readonly origem: OrigemDaLeitura;
}) {
  const { vePreco } = usePermissoes();
  const { estoque } = props;
  return (
    <>
      <AvisoDeExemplo mensagem={props.aviso} origem={props.origem} />
      <QuadroDasCompras
        compras={estoque.compras}
        projecao={estoque.projecao}
        desembolso={<Desembolso estoque={estoque} vePreco={vePreco ? 'sim' : 'nao'} />}
        vePreco={vePreco ? 'sim' : 'nao'}
      />
      <TabelaDosSaldos saldos={estoque.saldos} vePreco={vePreco ? 'sim' : 'nao'} />
    </>
  );
}

export function TelaEstoque() {
  const { exemplos } = useCasosDeUso();
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerEstoque}
      area="Operação"
      titulo="Estoque e próximas compras"
      descricao="Quanto tem, quanto dura e quando comprar. A projeção não faz pedido: só avisa."
      acaoDoCabecalho={
        <Botao
          variante="secundario"
          onClick={() => {
            setAviso('A exportação da planilha ainda não está disponível.');
          }}
        >
          <Download aria-hidden="true" className="size-4" />
          Exportar planilha
        </Botao>
      }
    >
      {(estoque, origem) => <CorpoDoEstoque estoque={estoque} aviso={aviso} origem={origem} />}
    </TelaDaFazenda>
  );
}
