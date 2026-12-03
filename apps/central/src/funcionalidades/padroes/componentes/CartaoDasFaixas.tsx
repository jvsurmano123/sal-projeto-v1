import type { FaixasDeLotacaoInformadas } from '@central/dominio';
import { CircleCheck, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react';
import { CampoDecimal } from './CampoDecimal.tsx';
import type { PropsDoEditorDeParametros } from './CartaoDaOferta.tsx';
import { Cartao, CabecalhoDoCartao } from './Cartao.tsx';
import { dePercentual, emPercentual, formatarNumero } from './formatos.ts';
import { MENSAGEM_DAS_FAIXAS } from './validacaoDoRascunho.ts';

type PropsDaFatia = {
  readonly icone: LucideIcon;
  readonly texto: string;
  readonly classes: string;
};

function FatiaDaRegua({ icone: Icone, texto, classes }: PropsDaFatia) {
  return (
    <span
      className={`flex basis-0 items-center gap-1.5 border-t-3 px-3 text-[13px] leading-[18px] font-semibold ${classes}`}
    >
      <Icone aria-hidden="true" className="size-4 shrink-0" />
      {texto}
    </span>
  );
}

function ReguaDasFaixas({ faixas }: { readonly faixas: FaixasDeLotacaoInformadas }) {
  return (
    <div className="flex h-10 shrink-0" aria-hidden="true">
      <FatiaDaRegua
        icone={CircleCheck}
        texto={`Na meta · até ${formatarNumero(emPercentual(faixas.limiteDoVerde))}%`}
        classes="grow-[100] border-status-ok bg-status-ok-soft text-status-ok"
      />
      <FatiaDaRegua
        icone={TriangleAlert}
        texto="Atenção"
        classes="grow-[44] border-status-warning bg-status-warning-soft text-status-warning"
      />
      <FatiaDaRegua
        icone={CircleX}
        texto="Crítico · acima"
        classes="grow-[56] border-status-danger bg-status-danger-soft text-status-danger"
      />
    </div>
  );
}

export function CartaoDasFaixas(props: PropsDoEditorDeParametros & { readonly faixasInvalidas: 'sim' | 'nao' }) {
  const { faixasDeLotacao: faixas } = props.parametros;
  const base = props.base?.faixasDeLotacao;
  const mudarFaixas = (novas: FaixasDeLotacaoInformadas) => {
    props.aoMudar({ ...props.parametros, faixasDeLotacao: novas });
  };
  return (
    <Cartao rotulo="Faixas de lotação">
      <CabecalhoDoCartao titulo="Faixas de lotação">
        Carga ÷ suporte de cada pasto, retiro e fazenda. Vale para o semáforo e para os alertas (D-912).
      </CabecalhoDoCartao>
      <ReguaDasFaixas faixas={faixas} />
      <div className="flex gap-4">
        <CampoDecimal
          rotulo="Na meta até"
          unidade="% do suporte"
          casas={0}
          valor={emPercentual(faixas.limiteDoVerde)}
          situacao={base === undefined || base.limiteDoVerde === faixas.limiteDoVerde ? 'igual' : 'alterado'}
          desabilitado={props.desabilitado}
          aoMudar={(valor) => {
            mudarFaixas({ ...faixas, limiteDoVerde: dePercentual(valor) });
          }}
        />
        <CampoDecimal
          rotulo="Atenção até"
          unidade="% do suporte"
          casas={0}
          valor={emPercentual(faixas.limiteDoAmarelo)}
          situacao={base === undefined || base.limiteDoAmarelo === faixas.limiteDoAmarelo ? 'igual' : 'alterado'}
          desabilitado={props.desabilitado}
          erro={props.faixasInvalidas === 'sim' ? MENSAGEM_DAS_FAIXAS : undefined}
          aoMudar={(valor) => {
            mudarFaixas({ ...faixas, limiteDoAmarelo: dePercentual(valor) });
          }}
        />
      </div>
      <p className="text-xs leading-4 text-muted-foreground tabular-nums">
        Até {formatarNumero(emPercentual(faixas.limiteDoVerde))}% do suporte: Na meta. Até{' '}
        {formatarNumero(emPercentual(faixas.limiteDoAmarelo))}%: Atenção. Acima disso: Crítico.
      </p>
    </Cartao>
  );
}
