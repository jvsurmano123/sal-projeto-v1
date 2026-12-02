import type { PastoDaLista } from '@central/aplicacao';
import type { ClassificacaoDeLotacao, OrigemDoPeso, RelacaoCargaSuporte } from '@central/dominio';
import { SeloDeStatus, type EstadoDoSelo } from '@central/ui';
import { Lock } from 'lucide-react';
import { diaEMes, numero } from './formatos.ts';

const PERCENTUAL = 100;

const ESTADO_DA_FAIXA: Readonly<Record<ClassificacaoDeLotacao['faixa'], EstadoDoSelo>> = {
  verde: 'ok',
  amarelo: 'warning',
  vermelho: 'danger',
};

const PALAVRA_DA_FAIXA: Readonly<Record<ClassificacaoDeLotacao['faixa'], string>> = {
  verde: 'Dentro',
  amarelo: 'Atenção',
  vermelho: 'Acima',
};

export function SeloDaFaixa(props: {
  readonly classificacao: ClassificacaoDeLotacao;
  readonly relacao: RelacaoCargaSuporte;
  readonly origem?: OrigemDoPeso;
  readonly complemento?: string;
}) {
  const { faixa } = props.classificacao;
  const valor = props.relacao.situacao === 'calculada' ? `${numero(props.relacao.valor * PERCENTUAL)}%` : 'sem suporte';
  const prefixo = props.origem === 'estimado' ? '≈ ' : '';
  return (
    <SeloDeStatus
      estado={ESTADO_DA_FAIXA[faixa]}
      palavra={`${prefixo}${PALAVRA_DA_FAIXA[faixa]} · ${valor}${props.complemento ?? ''}`}
    />
  );
}

export function SeloDoPasto({ pasto }: { readonly pasto: PastoDaLista }) {
  const { lotacao } = pasto;
  if (lotacao.situacao === 'sem_parametros') return <SeloDeStatus estado="estimated" palavra="A revisar" />;
  switch (lotacao.lotacao.situacao) {
    case 'vedado':
      return (
        <SeloDeStatus
          estado="offline"
          icone={Lock}
          palavra={pasto.vedadoAte === undefined ? 'Vedado' : `Vedado até ${diaEMes(pasto.vedadoAte)}`}
        />
      );
    case 'vazio':
      return <span className="text-sm leading-5 text-muted-foreground">Sem gado</span>;
    case 'ocupado':
      return (
        <SeloDaFaixa
          classificacao={lotacao.lotacao.classificacao}
          relacao={lotacao.lotacao.relacao}
          origem={lotacao.lotacao.carga.origem}
        />
      );
  }
}
