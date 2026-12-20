import type { SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao, SeloDeStatus } from '@central/ui';
import { Link } from 'react-router';
import { Cartao, Seletor } from '../../cliente/index.ts';
import { formatarKgPorT, inteiro, somaDaFormulaConfere, somar } from './formatar.ts';
import type { LinhaDaFormula } from '../tiposDaFormula.ts';

function LinhaDoIngrediente(props: {
  readonly linha: LinhaDaFormula;
  readonly referenciaGramas: number | undefined;
  readonly aoMudar: (nome: string, kgPorT: number) => void;
  readonly aoRemover?: ((nome: string) => void) | undefined;
}) {
  const { linha } = props;
  return (
    <tr className="border-t border-border">
      <td className="px-3 py-1.5">
        {linha.nome}
        {linha.origem === 'catalogo' ? <span className="text-xs text-muted-foreground"> · catálogo Máxima</span> : null}
      </td>
      <td className="px-3 text-right">
        <input
          type="number"
          min={0}
          step="any"
          aria-label={`kg/t de ${linha.nome}`}
          value={linha.kgPorT}
          onChange={(evento) => {
            props.aoMudar(linha.nome, Number(evento.target.value));
          }}
          className="h-9 w-20 border border-input bg-card px-2 text-right tabular-nums"
        />
      </td>
      {props.referenciaGramas === undefined ? null : (
        <td className="px-3 text-right tabular-nums">{inteiro((props.referenciaGramas * linha.kgPorT) / 1000)}</td>
      )}
      {props.aoRemover === undefined ? null : (
        <td className="px-3 text-right">
          <Botao
            variante="texto"
            className="h-9"
            aria-label={`Remover ${linha.nome}`}
            onClick={() => props.aoRemover?.(linha.nome)}
          >
            Remover
          </Botao>
        </td>
      )}
    </tr>
  );
}

function Ingredientes(props: {
  readonly linhas: readonly LinhaDaFormula[];
  readonly referenciaGramas?: number;
  readonly aoMudar: (nome: string, kgPorT: number) => void;
  readonly aoRemover?: ((nome: string) => void) | undefined;
}) {
  const totalKg = somar(props.linhas.map((linha) => linha.kgPorT));
  const totalGramas = props.referenciaGramas === undefined ? null : (props.referenciaGramas * totalKg) / 1000;
  const status = somaDaFormulaConfere(totalKg) ? '✓' : '≠ 1.000 kg/t';
  return (
    <table aria-label="Ingredientes da fórmula" className="w-full border border-border text-left text-sm leading-5">
      <thead className="bg-secondary text-xs leading-4">
        <tr>
          <th scope="col" className="px-3 py-2 font-semibold">
            Ingrediente
          </th>
          <th scope="col" className="px-3 py-2 text-right font-semibold">
            kg/t
          </th>
          {totalGramas === null ? null : (
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              g/cab/dia
            </th>
          )}
          {props.aoRemover === undefined ? null : (
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              Ações
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {props.linhas.map((linha) => (
          <LinhaDoIngrediente
            key={linha.nome}
            linha={linha}
            referenciaGramas={props.referenciaGramas}
            aoMudar={props.aoMudar}
            aoRemover={props.aoRemover}
          />
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2 border-foreground font-semibold">
          <td className="px-3 py-2">Total</td>
          <td className="px-3 text-right tabular-nums">
            {formatarKgPorT(totalKg)}
            {totalGramas === null ? ` kg/t ${status}` : null}
          </td>
          {totalGramas === null ? null : (
            <td className="px-3 text-right tabular-nums">
              {inteiro(totalGramas)} {status}
            </td>
          )}
        </tr>
      </tfoot>
    </table>
  );
}

function VersoesDaFormula({ suplemento }: { readonly suplemento: SuplementoDaTelaDeNutricao }) {
  const [vigente, ...anteriores] = suplemento.versoes;
  return (
    <section aria-label="Versões" className="flex flex-col gap-1 text-sm leading-5">
      <h4 className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Versões (D-085)
      </h4>
      {vigente === undefined ? null : (
        <p>
          v{vigente.versao} · {vigente.quando}
          {vigente.motivo === '' ? '' : ` · ${vigente.motivo}`}
        </p>
      )}
      {anteriores.map((versao) => (
        <p key={versao.versao} className="text-muted-foreground">
          v{versao.versao} · {versao.quando}
          {versao.motivo === '' ? '' : ` · ${versao.motivo}`}
        </p>
      ))}
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Sacos batidos com a v{Math.max(1, suplemento.versao - 1)} continuam válidos até acabar (D-309).
      </p>
    </section>
  );
}

function LotesDaFormula(props: { readonly lotes: readonly string[]; readonly aoEscolher: () => void }) {
  return (
    <section aria-label="Lotes que usam" className="flex flex-col gap-1 text-sm leading-5">
      <h4 className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Lotes que usam
      </h4>
      <p>{props.lotes.join(' · ')}</p>
      <Botao variante="texto" className="self-start" onClick={props.aoEscolher}>
        Escolher lotes →
      </Botao>
    </section>
  );
}

export function PainelDaFormula(props: {
  readonly suplemento: SuplementoDaTelaDeNutricao;
  readonly linhas: readonly LinhaDaFormula[];
  readonly candidatos: readonly string[];
  readonly gravando: 'sim' | 'nao';
  readonly aoMudar: (nome: string, kgPorT: number) => void;
  readonly aoAdicionar: (nome: string) => void;
  readonly aoCancelar: () => void;
  readonly aoSalvar: () => void;
  readonly aoEscolherLotes: () => void;
}) {
  const { suplemento } = props;
  return (
    <Cartao>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-titulo-2 font-semibold">{suplemento.nome}</h3>
        <SeloDeStatus estado="ok" palavra={`v${String(suplemento.versao)} · vale desde ${suplemento.valeDesde}`} />
      </div>
      <Ingredientes linhas={props.linhas} referenciaGramas={suplemento.referenciaGramas} aoMudar={props.aoMudar} />
      {props.candidatos.length === 0 ? null : (
        <Seletor
          rotulo="+ Adicionar ingrediente do estoque"
          valor=""
          opcoes={[
            { valor: '', rotulo: 'Escolha um ingrediente' },
            ...props.candidatos.map((nome) => ({ valor: nome, rotulo: nome })),
          ]}
          aoMudar={(nome) => {
            if (nome !== '') props.aoAdicionar(nome);
          }}
        />
      )}
      <VersoesDaFormula suplemento={suplemento} />
      <LotesDaFormula lotes={suplemento.lotes} aoEscolher={props.aoEscolherLotes} />
      <div className="flex flex-wrap justify-end gap-2">
        <Botao variante="secundario" onClick={props.aoCancelar}>
          Cancelar
        </Botao>
        <Botao carregando={props.gravando === 'sim'} textoCarregando="Salvando" onClick={props.aoSalvar}>
          Salvar como v{suplemento.versao + 1}
        </Botao>
      </div>
    </Cartao>
  );
}

export function PainelDaPrimeiraFormula(props: {
  readonly linhas: readonly LinhaDaFormula[];
  readonly candidatos: readonly string[];
  readonly paraEstoque: string;
  readonly aoMudar: (nome: string, kgPorT: number) => void;
  readonly aoAdicionar: (nome: string) => void;
  readonly aoRemover: (nome: string) => void;
}) {
  return (
    <Cartao>
      <h3 className="font-display text-titulo-2 font-semibold">Primeira fórmula</h3>
      <p className="text-sm leading-5 text-muted-foreground">
        Informe os kg/t até somar 1.000 kg/t antes de clicar em + Criar.
      </p>
      {props.linhas.length === 0 && props.candidatos.length === 0 ? (
        <p role="status" className="text-sm leading-5 text-muted-foreground">
          Sem insumos ativos no estoque. Cadastre em{' '}
          <Link className="text-primary hover:underline" to={props.paraEstoque}>
            Estoque →
          </Link>
          .
        </p>
      ) : (
        <>
          <Ingredientes linhas={props.linhas} aoMudar={props.aoMudar} aoRemover={props.aoRemover} />
          {props.candidatos.length === 0 ? null : (
            <Seletor
              rotulo="+ Adicionar ingrediente do estoque"
              valor=""
              opcoes={[
                { valor: '', rotulo: 'Escolha um ingrediente' },
                ...props.candidatos.map((nome) => ({ valor: nome, rotulo: nome })),
              ]}
              aoMudar={props.aoAdicionar}
            />
          )}
        </>
      )}
    </Cartao>
  );
}
