import type { LoteDaFazendaDaTelaDeNutricao, SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade, cn } from '@central/ui';
import { useState, type SyntheticEvent } from 'react';
import { inteiro } from './formatar.ts';
import type { PedidoDeNovoSuplemento } from '../tiposDaFormula.ts';

type LeituraDoFormulario = { readonly pedido: PedidoDeNovoSuplemento | null; readonly aviso: string | null };

function textoDoCampo(formulario: FormData, campo: string): string {
  const valor = formulario.get(campo);
  return typeof valor === 'string' ? valor.trim() : '';
}

function numeroDoCampo(formulario: FormData, campo: string): number {
  const valor = formulario.get(campo);
  return typeof valor === 'string' ? Number(valor) : Number.NaN;
}

function lotesDoCampo(formulario: FormData): ReadonlyArray<string> {
  return formulario.getAll('lotes').filter((lote): lote is string => typeof lote === 'string');
}

function lerPedido(formulario: FormData): LeituraDoFormulario {
  const nome = textoDoCampo(formulario, 'nome');
  const consumoReferenciaGramas = numeroDoCampo(formulario, 'consumoReferenciaGramas');
  const lotes = lotesDoCampo(formulario);
  if (nome === '') return { pedido: null, aviso: 'Dê um nome ao suplemento.' };
  if (!Number.isFinite(consumoReferenciaGramas) || consumoReferenciaGramas < 1) {
    return { pedido: null, aviso: 'Informe o consumo de referência em g/cab/dia.' };
  }
  if (lotes.length === 0) {
    return { pedido: null, aviso: 'Escolha pelo menos um lote que usa a fórmula.' };
  }
  return { pedido: { nome, consumoReferenciaGramas, lotes }, aviso: null };
}

function SeletorDeLotes(props: {
  readonly lotes: readonly LoteDaFazendaDaTelaDeNutricao[];
  readonly iniciais: readonly string[];
  readonly id: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={props.id} className="text-[13px] leading-4 font-medium text-foreground">
        Lotes que usam
      </label>
      <select
        id={props.id}
        name="lotes"
        multiple
        defaultValue={[...props.iniciais]}
        className="h-24 border border-input bg-card px-3 py-2 text-sm text-foreground"
      >
        {props.lotes.map((lote) => (
          <option key={lote.id} value={lote.id}>
            {lote.nome}
          </option>
        ))}
      </select>
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Escolha pelo menos um lote; o suplemento entra nas instruções de cocho dele.
      </p>
    </div>
  );
}

export function NovoSuplemento(props: {
  readonly consumoPadrao: number;
  readonly lotesDaFazenda: readonly LoteDaFazendaDaTelaDeNutricao[];
  readonly lotesIniciais: readonly string[];
  readonly gravando: 'sim' | 'nao';
  readonly aoCriar: (pedido: PedidoDeNovoSuplemento) => void;
}) {
  const [aviso, setAviso] = useState<string | null>(null);
  const enviar = (evento: SyntheticEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const lido = lerPedido(new FormData(evento.currentTarget));
    setAviso(lido.aviso);
    if (lido.pedido !== null) props.aoCriar(lido.pedido);
  };
  return (
    <form
      aria-label="Novo suplemento"
      className="flex flex-col gap-3 border border-border bg-card p-4 lg:p-6"
      onSubmit={enviar}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <CampoDeTexto name="nome" rotulo="Nome do suplemento" placeholder="Ex.: Recria 150 g" className="grow" />
        <NumeroComUnidade
          name="consumoReferenciaGramas"
          rotulo="Consumo de referência"
          unidade="g/cab/dia"
          defaultValue={String(props.consumoPadrao)}
        />
        <Botao
          type="submit"
          variante="secundario"
          carregando={props.gravando === 'sim'}
          textoCarregando="Criando"
          className="h-11 justify-center lg:h-10"
        >
          + Criar
        </Botao>
      </div>
      <SeletorDeLotes id="lotes-do-novo-suplemento" lotes={props.lotesDaFazenda} iniciais={props.lotesIniciais} />
      {aviso === null ? null : (
        <p role="alert" className="text-sm leading-5 font-medium text-destructive">
          {aviso}
        </p>
      )}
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
