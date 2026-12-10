import { Botao } from '@central/ui';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { baixarPlanilhaXlsx } from '../../comum/exportacao/planilha.ts';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { abasDaPlanilhaDoEstoque, NOME_DA_PLANILHA_DO_ESTOQUE } from '../componentes/planilhaDoEstoque.ts';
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
  readonly avisar: (mensagem: string | null) => void;
  readonly origem: OrigemDaLeitura;
}) {
  const { vePreco } = usePermissoes();
  const { estoque } = props;
  const [gerando, setGerando] = useState<'sim' | 'nao'>('nao');
  const exportar = () => {
    if (props.origem !== 'banco') {
      props.avisar('Indisponível: esta tela está com dados de exemplo. A planilha só sai de dados do banco.');
      return;
    }
    props.avisar(null);
    setGerando('sim');
    void baixarPlanilhaXlsx(NOME_DA_PLANILHA_DO_ESTOQUE, abasDaPlanilhaDoEstoque(estoque))
      .then(() => {
        props.avisar('Planilha do estoque gerada.');
      })
      .catch(() => {
        props.avisar('Não foi possível gerar a planilha agora. Tente de novo.');
      })
      .finally(() => {
        setGerando('nao');
      });
  };
  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Botao variante="secundario" disabled={gerando === 'sim'} aria-busy={gerando === 'sim'} onClick={exportar}>
          <Download aria-hidden="true" className="size-4" />
          Exportar planilha
        </Botao>
      </div>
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
    >
      {(estoque, origem) => <CorpoDoEstoque estoque={estoque} aviso={aviso} avisar={setAviso} origem={origem} />}
    </TelaDaFazenda>
  );
}
