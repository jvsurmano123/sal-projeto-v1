import { ArrowLeftRight, CircleMinus, CirclePlus, FileText, Scale, Shuffle, type LucideIcon } from 'lucide-react';
import { TileDoCampo } from '../../../componentes/TileDoCampo.tsx';

type Acao = { readonly chave: string; readonly rotulo: string; readonly icone: LucideIcon; readonly caminho: string };

const ACOES: ReadonlyArray<Acao> = [
  { chave: 'nascimento', rotulo: 'Nascimento', icone: CirclePlus, caminho: 'nascimento' },
  { chave: 'morte', rotulo: 'Morte', icone: CircleMinus, caminho: 'morte' },
  { chave: 'transferencia', rotulo: 'Transferência', icone: ArrowLeftRight, caminho: 'transferencia' },
  { chave: 'pesagem', rotulo: 'Pesagem', icone: Scale, caminho: 'pesagem' },
  { chave: 'desmama', rotulo: 'Desmama e categoria', icone: Shuffle, caminho: 'desmama' },
  { chave: 'comercio', rotulo: 'Compra, venda e abate', icone: FileText, caminho: 'compra-venda-abate' },
];

export type PropsAcoesDoRebanho = {
  readonly base: string;
  readonly comComercio: boolean;
  readonly sugestoes: number;
};

export function AcoesDoRebanho({ base, comComercio, sugestoes }: PropsAcoesDoRebanho) {
  const visiveis = ACOES.filter(({ chave }) => chave !== 'comercio' || comComercio);
  return (
    <nav aria-label="Lançamentos do rebanho" className="grid grid-cols-2 gap-2">
      {visiveis.map(({ chave, rotulo, icone, caminho }) => (
        <TileDoCampo
          key={chave}
          rotulo={rotulo}
          icone={icone}
          para={`${base}/${caminho}`}
          {...(chave === 'desmama' ? { contador: { quantidade: sugestoes, atrasado: false } } : {})}
        />
      ))}
    </nav>
  );
}
