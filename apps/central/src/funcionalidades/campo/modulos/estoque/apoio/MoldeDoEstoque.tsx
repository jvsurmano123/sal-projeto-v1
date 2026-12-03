import { Abas } from '@central/ui';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import type { SituacaoDoSalvar } from './useSalvarNoEstoque.ts';

export type AbaDoEstoque = 'entrada' | 'baixa' | 'contagem';

const TITULOS: Readonly<Record<AbaDoEstoque, { readonly titulo: string; readonly subtitulo: string }>> = {
  entrada: { titulo: 'Entrada de estoque', subtitulo: 'Chegou insumo na fazenda' },
  baixa: { titulo: 'Baixa de estoque', subtitulo: 'Saiu insumo do depósito' },
  contagem: { titulo: 'Contagem de estoque', subtitulo: 'Conte o que tem no depósito' },
};

const CAMINHOS: Readonly<Record<AbaDoEstoque, string>> = {
  entrada: 'estoque',
  baixa: 'estoque/baixa',
  contagem: 'estoque/contagem',
};

const ABAS_DO_CAMPO =
  '-mx-4 -mt-4 [&_[role=tab]]:h-13 [&_[role=tab]]:flex-1 [&_[role=tab]]:border-b-[3px] [&_[role=tab]]:p-0 [&_[role=tab]]:text-base [&_[role=tab]]:leading-5 [&_[role=tab]]:text-foreground [&_[role=tablist]]:bg-card [&_[role=tabpanel]]:px-4 [&_[role=tabpanel]]:pt-4';

export type PropsMoldeDoEstoque = {
  readonly aba: AbaDoEstoque;
  readonly contagemLiberada: boolean;
  readonly rodape?: ReactNode;
  readonly children: ReactNode;
};

export function ErroDoSalvar({ situacao }: { readonly situacao: SituacaoDoSalvar }) {
  if (situacao.tipo !== 'erro') return null;
  return (
    <p
      role="alert"
      className="border-l-[3px] border-status-danger bg-status-danger-soft p-3 text-base leading-5 font-semibold text-status-danger"
    >
      {situacao.mensagem}
    </p>
  );
}

export function MoldeDoEstoque({ aba, contagemLiberada, rodape, children }: PropsMoldeDoEstoque) {
  const navegar = useNavigate();
  const { fazendaId } = useFazendaNoCampo();
  return (
    <TelaDoCampo {...TITULOS[aba]} {...(rodape === undefined ? {} : { rodape })}>
      <div className={ABAS_DO_CAMPO}>
        <Abas
          rotulo="Tipo de lançamento do estoque"
          ativa={aba}
          abas={[
            { id: 'entrada', rotulo: 'Entrada' },
            { id: 'baixa', rotulo: 'Baixa' },
            { id: 'contagem', rotulo: 'Contagem', desabilitada: !contagemLiberada },
          ]}
          aoMudar={(id) => {
            const destino = id === 'baixa' || id === 'contagem' ? id : 'entrada';
            void navegar(`/campo/${fazendaId}/${CAMINHOS[destino]}`);
          }}
        >
          <div className="flex flex-col gap-4.5">{children}</div>
        </Abas>
      </div>
    </TelaDoCampo>
  );
}
