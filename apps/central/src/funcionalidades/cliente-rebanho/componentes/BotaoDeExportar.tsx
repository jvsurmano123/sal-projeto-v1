import type { DadosDaTela } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { baixarPlanilhaXlsx, type AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';

export type OrigemDosDados = DadosDaTela<unknown>['origem'];

export function BotaoDeExportar(props: {
  readonly nome: string;
  readonly origem: OrigemDosDados;
  readonly linhas: number;
  readonly abas: () => ReadonlyArray<AbaDaPlanilha>;
}) {
  const [gerando, setGerando] = useState<'sim' | 'nao'>('nao');
  const [falha, setFalha] = useState<'sim' | 'nao'>('nao');
  const bloqueado = props.origem !== 'real' || props.linhas === 0;
  const exportar = () => {
    setFalha('nao');
    setGerando('sim');
    void baixarPlanilhaXlsx(props.nome, props.abas())
      .catch(() => {
        setFalha('sim');
      })
      .finally(() => {
        setGerando('nao');
      });
  };
  return (
    <div className="flex flex-col items-start gap-1">
      <Botao
        variante="secundario"
        disabled={bloqueado || gerando === 'sim'}
        aria-busy={gerando === 'sim'}
        onClick={exportar}
      >
        <Download aria-hidden="true" className="size-4" />
        {gerando === 'sim' ? 'Gerando planilha…' : 'Exportar planilha'}
      </Botao>
      {falha === 'sim' ? (
        <p role="alert" className="text-[13px] leading-[18px] text-destructive">
          Não foi possível gerar a planilha agora. Tente de novo.
        </p>
      ) : null}
    </div>
  );
}
