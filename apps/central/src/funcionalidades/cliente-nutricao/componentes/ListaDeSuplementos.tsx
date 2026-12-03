import type { SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade, cn } from '@central/ui';
import { inteiro } from './formatar.ts';

export function NovoSuplemento(props: { readonly consumoPadrao: number; readonly aoCriar: () => void }) {
  return (
    <form
      aria-label="Novo suplemento"
      className="flex flex-col gap-3 border border-border bg-card p-4 lg:flex-row lg:items-end lg:p-6"
      onSubmit={(evento) => {
        evento.preventDefault();
        props.aoCriar();
      }}
    >
      <CampoDeTexto rotulo="Nome do suplemento" placeholder="Ex.: Recria 150 g" className="grow" />
      <NumeroComUnidade rotulo="Consumo de referência" unidade="g/cab/dia" defaultValue={String(props.consumoPadrao)} />
      <Botao type="submit" variante="secundario" className="h-11 justify-center lg:h-10">
        + Criar
      </Botao>
    </form>
  );
}

function Linha(props: {
  readonly suplemento: SuplementoDaTelaDeNutricao;
  readonly selecionado: 'sim' | 'nao';
  readonly aoSelecionar: () => void;
  readonly aoExcluir: () => void;
}) {
  const { suplemento } = props;
  return (
    <tr
      aria-selected={props.selecionado === 'sim'}
      className={cn('border-t border-border', props.selecionado === 'sim' && 'bg-secondary')}
    >
      <td className={cn('px-3 py-3', props.selecionado === 'sim' && 'border-l-3 border-l-primary font-semibold')}>
        {suplemento.nome}
      </td>
      <td className="px-3 text-right tabular-nums">{inteiro(suplemento.referenciaGramas)} g/cab/dia</td>
      <td className="px-3">v{suplemento.versao}</td>
      <td className="px-3">
        {suplemento.lotes.length} {suplemento.lotes.length === 1 ? 'lote' : 'lotes'}
      </td>
      <td className="px-3 text-right whitespace-nowrap">
        <Botao
          variante="texto"
          aria-label={`Fórmula de ${suplemento.nome}`}
          className="h-11 lg:h-10"
          onClick={props.aoSelecionar}
        >
          Fórmula
        </Botao>
        <Botao
          variante="texto"
          aria-label={`Editar ${suplemento.nome}`}
          className="h-11 lg:h-10"
          onClick={props.aoSelecionar}
        >
          Editar
        </Botao>
        <Botao
          variante="texto"
          aria-label={`Mais ações de ${suplemento.nome}`}
          className="h-11 lg:h-10"
          onClick={props.aoExcluir}
        >
          ···
        </Botao>
      </td>
    </tr>
  );
}

export function ListaDeSuplementos(props: {
  readonly suplementos: readonly SuplementoDaTelaDeNutricao[];
  readonly selecionadoId: string;
  readonly aoSelecionar: (id: string) => void;
  readonly aoExcluir: (suplemento: SuplementoDaTelaDeNutricao) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto border border-border bg-card">
        <table aria-label="Suplementos" className="w-full border-collapse text-left text-sm leading-5">
          <thead className="bg-secondary text-xs leading-4">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-semibold">
                Suplemento
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                Referência
              </th>
              <th scope="col" className="px-3 py-2.5 font-semibold">
                Versão
              </th>
              <th scope="col" className="px-3 py-2.5 font-semibold">
                Lotes
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                Ações
              </th>
            </tr>
          </thead>
          <tbody>
            {props.suplementos.map((suplemento) => (
              <Linha
                key={suplemento.id}
                suplemento={suplemento}
                selecionado={suplemento.id === props.selecionadoId ? 'sim' : 'nao'}
                aoSelecionar={() => {
                  props.aoSelecionar(suplemento.id);
                }}
                aoExcluir={() => {
                  props.aoExcluir(suplemento);
                }}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        &quot;···&quot; = Excluir suplemento (pede confirmação; não pode excluir se algum PAN publicado usa).
      </p>
    </div>
  );
}
