import type { ClasseDeTamanhoDeLote, PadraoDeManejoInformado } from '@central/dominio';
import { CelulaNumerica, estadoDaCelula } from './CelulaNumerica.tsx';
import { CabecalhoDoCartao } from './Cartao.tsx';
import { CLASSES_DE_TAMANHO, ROTULO_DA_CLASSE } from './mudancasDoPadrao.ts';
import { MENSAGEM_DA_CLASSE } from './validacaoDoRascunho.ts';

type Tamanhos = PadraoDeManejoInformado['tamanhoMaximoDeLote'];

const DESCRICAO_DA_CLASSE: Readonly<Record<ClasseDeTamanhoDeLote, readonly [string, string]>> = {
  bezerros: ['M', 'até 299 kg'],
  garrotes: ['M', '300 a 389 kg'],
  engorda: ['M', '390 kg ao abate'],
  bezerras: ['F', 'até 299 kg'],
  novilhas_vacas: ['F', '300 kg ao abate'],
};

const TITULO = 'text-xs leading-4 font-semibold text-muted-foreground';

type PropsDaTabelaDoTamanho = {
  readonly tamanhos: Tamanhos;
  readonly base: Tamanhos | undefined;
  readonly classeInvalida: ClasseDeTamanhoDeLote | undefined;
  readonly desabilitado: 'sim' | 'nao';
  readonly aoMudar: (tamanhos: Tamanhos) => void;
};

function LinhaDaClasse(props: PropsDaTabelaDoTamanho & { readonly classe: ClasseDeTamanhoDeLote }) {
  const { classe } = props;
  const [sexo, peso] = DESCRICAO_DA_CLASSE[classe];
  const estado = estadoDaCelula(
    props.tamanhos[classe],
    props.base?.[classe],
    props.classeInvalida === classe ? 'sim' : 'nao',
  );
  return (
    <div role="row" className="flex h-10 shrink-0 items-center border-t border-border px-6">
      <span role="rowheader" className="w-[150px] shrink-0 text-sm leading-5 font-semibold text-foreground">
        {ROTULO_DA_CLASSE[classe]}
      </span>
      <span role="cell" className="w-[60px] shrink-0 text-sm leading-5 text-foreground">
        {sexo}
      </span>
      <span role="cell" className="grow basis-0 text-sm leading-5 text-muted-foreground">
        {peso}
      </span>
      <span role="cell" className="flex w-[110px] shrink-0 justify-end">
        <CelulaNumerica
          rotulo={`${ROTULO_DA_CLASSE[classe]} · máximo de cabeças`}
          valor={props.tamanhos[classe]}
          casas={0}
          estado={estado}
          desabilitado={props.desabilitado}
          className="w-[110px] pr-2"
          aoMudar={(valor) => {
            props.aoMudar({ ...props.tamanhos, [classe]: valor });
          }}
        />
      </span>
    </div>
  );
}

export function TabelaDoTamanhoDeLote(props: PropsDaTabelaDoTamanho) {
  return (
    <section aria-label="Tamanho máximo de lote" className="flex grow basis-0 flex-col border border-border bg-card">
      <div className="px-6 pt-5 pb-4">
        <CabecalhoDoCartao titulo="Tamanho máximo de lote">
          A classe vem do sexo e do peso médio do próprio lote (D-918).
        </CabecalhoDoCartao>
      </div>
      <div role="table" aria-label="Máximo de cabeças por classe" className="flex flex-col">
        <div role="row" className="flex h-9 shrink-0 items-center bg-secondary px-6">
          <span role="columnheader" className={`w-[150px] shrink-0 ${TITULO}`}>
            Classe
          </span>
          <span role="columnheader" className={`w-[60px] shrink-0 ${TITULO}`}>
            Sexo
          </span>
          <span role="columnheader" className={`grow basis-0 ${TITULO}`}>
            Peso médio
          </span>
          <span role="columnheader" className={`w-[110px] shrink-0 text-right ${TITULO}`}>
            Máx. de cabeças
          </span>
        </div>
        {CLASSES_DE_TAMANHO.map((classe) => (
          <LinhaDaClasse key={classe} classe={classe} {...props} />
        ))}
        {props.classeInvalida === undefined ? null : (
          <p role="alert" className="border-t border-border px-6 py-3 text-[13px] leading-[18px] text-destructive">
            {ROTULO_DA_CLASSE[props.classeInvalida]}: {MENSAGEM_DA_CLASSE}
          </p>
        )}
      </div>
    </section>
  );
}
