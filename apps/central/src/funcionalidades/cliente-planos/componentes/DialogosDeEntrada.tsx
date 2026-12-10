import type { CategoriaDoPlanoDaTelaDePlanos, EntradaDaTelaDePlanos, SistemaDaTelaDePlanos } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';
import { decimal, pesoDeSaida, saidaParaAbate } from './calculosDeEntrada.ts';

export type DadosDaEntrada = {
  readonly categoriaId: string;
  readonly sistemaId: string;
  readonly data: string;
  readonly cabecas: number;
  readonly dias: number;
  readonly saida: string;
  readonly pesoMedioKg: number | null;
};

type Rascunho = {
  readonly categoriaId: string;
  readonly sistemaId: string;
  readonly data: string;
  readonly cabecas: string;
  readonly dias: string;
  readonly peso: string;
  readonly gmd: string;
};

type Mudar = (novo: Partial<Rascunho>) => void;

function Rodape(props: { readonly aoFechar: () => void; readonly aoConfirmar: () => void; readonly rotulo: string }) {
  return (
    <>
      <Botao variante="secundario" onClick={props.aoFechar}>
        Cancelar
      </Botao>
      <Botao onClick={props.aoConfirmar}>{props.rotulo}</Botao>
    </>
  );
}

function diasPadraoDoSistema(sistemas: readonly SistemaDaTelaDePlanos[], id: string) {
  return sistemas.find((sistema) => sistema.id === id)?.diasPadrao ?? null;
}

function diasEfetivos(rascunho: Rascunho, padrao: number | null) {
  return rascunho.dias === '' ? padrao : decimal(rascunho.dias);
}

function pesoInformado(texto: string): number | null | undefined {
  if (texto.trim() === '') return null;
  const peso = decimal(texto);
  return Number.isFinite(peso) && peso > 0 ? peso : undefined;
}

function validar(rascunho: Rascunho, padrao: number | null): DadosDaEntrada | string {
  const dias = diasEfetivos(rascunho, padrao);
  const saida = dias === null ? undefined : saidaParaAbate(rascunho.data, dias);
  const cabecas = decimal(rascunho.cabecas);
  if (saida === undefined || dias === null) return 'Informe a data de entrada (dd/mm/aaaa) e os dias de terminação.';
  if (rascunho.categoriaId === '') return 'Escolha a categoria da entrada (lista Máxima).';
  if (!Number.isFinite(cabecas) || cabecas < 1) return 'Informe quantas cabeças entram (mínimo 1).';
  const pesoMedioKg = pesoInformado(rascunho.peso);
  if (pesoMedioKg === undefined) return 'O peso médio de entrada, se informado, precisa ser maior que zero.';
  return {
    categoriaId: rascunho.categoriaId,
    sistemaId: rascunho.sistemaId,
    data: rascunho.data,
    cabecas,
    dias,
    saida,
    pesoMedioKg,
  };
}

function textoDaSaida(rascunho: Rascunho, padrao: number | null) {
  const dias = diasEfetivos(rascunho, padrao);
  const saida = dias === null ? undefined : saidaParaAbate(rascunho.data, dias);
  if (saida === undefined || dias === null) return undefined;
  const { kg, arrobas } = pesoDeSaida(decimal(rascunho.peso), decimal(rascunho.gmd), dias);
  if (rascunho.peso === '' || rascunho.gmd === '' || !Number.isFinite(kg)) return `Saída para abate: ${saida}`;
  const arrobasTexto = arrobas.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `Saída para abate: ${saida} · ≈ ${Math.round(kg).toLocaleString('pt-BR')} kg (${arrobasTexto} @)`;
}

function CamposDeIdentificacao(props: {
  readonly valor: Rascunho;
  readonly sistemas: readonly SistemaDaTelaDePlanos[];
  readonly categorias: readonly CategoriaDoPlanoDaTelaDePlanos[];
  readonly aoMudar: Mudar;
}) {
  const ativos = props.sistemas.filter((sistema) => sistema.ativo === 'sim');
  return (
    <>
      <Seletor
        rotulo="Categoria"
        valor={props.valor.categoriaId}
        aoMudar={(categoriaId) => {
          props.aoMudar({ categoriaId });
        }}
        opcoes={props.categorias.map((categoria) => ({ valor: categoria.id, rotulo: categoria.nome }))}
      />
      <Seletor
        rotulo="Sistema de terminação"
        valor={props.valor.sistemaId}
        aoMudar={(sistemaId) => {
          props.aoMudar({ sistemaId });
        }}
        opcoes={ativos.map((sistema) => ({ valor: sistema.id, rotulo: sistema.nome }))}
      />
      <CampoDeTexto
        rotulo="Data de entrada (dd/mm/aaaa)"
        value={props.valor.data}
        onChange={(evento) => {
          props.aoMudar({ data: evento.target.value });
        }}
      />
      <NumeroComUnidade
        rotulo="Cabeças"
        unidade="cab"
        inputMode="numeric"
        value={props.valor.cabecas}
        onChange={(evento) => {
          props.aoMudar({ cabecas: evento.target.value });
        }}
      />
    </>
  );
}

function CamposDePeso(props: { readonly valor: Rascunho; readonly padrao: number | null; readonly aoMudar: Mudar }) {
  return (
    <>
      <NumeroComUnidade
        rotulo="Dias de terminação"
        unidade="dias"
        inputMode="numeric"
        estimado={props.valor.dias === '' && props.padrao !== null}
        placeholder={props.padrao === null ? '' : `padrão do sistema: ${String(props.padrao)}`}
        value={props.valor.dias}
        onChange={(evento) => {
          props.aoMudar({ dias: evento.target.value });
        }}
      />
      <NumeroComUnidade
        rotulo="Peso médio de entrada"
        unidade="kg"
        inputMode="decimal"
        value={props.valor.peso}
        onChange={(evento) => {
          props.aoMudar({ peso: evento.target.value });
        }}
      />
      <NumeroComUnidade
        rotulo="GMD esperado"
        unidade="kg/dia"
        inputMode="decimal"
        value={props.valor.gmd}
        onChange={(evento) => {
          props.aoMudar({ gmd: evento.target.value });
        }}
      />
    </>
  );
}

function rascunhoInicial(
  inicial: EntradaDaTelaDePlanos | undefined,
  sistemas: readonly SistemaDaTelaDePlanos[],
  categorias: readonly CategoriaDoPlanoDaTelaDePlanos[],
): Rascunho {
  const primeiro = sistemas.find((sistema) => sistema.ativo === 'sim')?.id ?? '';
  const primeiraCategoria = categorias[0]?.id ?? '';
  if (inicial === undefined)
    return { categoriaId: primeiraCategoria, sistemaId: primeiro, data: '', cabecas: '', dias: '', peso: '', gmd: '' };
  return {
    categoriaId: inicial.categoriaId ?? primeiraCategoria,
    sistemaId: inicial.sistemaId,
    data: inicial.data,
    cabecas: String(inicial.cabecas),
    dias: String(inicial.dias),
    peso: inicial.pesoMedioKg === undefined || inicial.pesoMedioKg === null ? '' : String(inicial.pesoMedioKg),
    gmd: '',
  };
}

export function DialogoDeEntrada(props: {
  readonly sistemas: readonly SistemaDaTelaDePlanos[];
  readonly categorias: readonly CategoriaDoPlanoDaTelaDePlanos[];
  readonly inicial: EntradaDaTelaDePlanos | undefined;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (entrada: DadosDaEntrada) => void;
}) {
  const [rascunho, setRascunho] = useState<Rascunho>(rascunhoInicial(props.inicial, props.sistemas, props.categorias));
  const [erro, setErro] = useState<string | undefined>();
  const padrao = diasPadraoDoSistema(props.sistemas, rascunho.sistemaId);
  const mudar: Mudar = (novo) => {
    setRascunho((atual) => ({ ...atual, ...novo }));
  };
  const confirmar = () => {
    const resultado = validar(rascunho, padrao);
    if (typeof resultado === 'string') setErro(resultado);
    else props.aoConfirmar(resultado);
  };
  const saida = textoDaSaida(rascunho, padrao);
  return (
    <Dialogo
      forma="modal"
      titulo={props.inicial === undefined ? 'Nova entrada' : 'Editar entrada'}
      aoFechar={props.aoFechar}
      rodape={<Rodape aoFechar={props.aoFechar} aoConfirmar={confirmar} rotulo="Adicionar ao rascunho" />}
    >
      <p className="text-sm text-muted-foreground">Entra no rascunho do Plano Tático. Vale depois de publicar.</p>
      <CamposDeIdentificacao valor={rascunho} sistemas={props.sistemas} categorias={props.categorias} aoMudar={mudar} />
      <CamposDePeso valor={rascunho} padrao={padrao} aoMudar={mudar} />
      {saida === undefined ? null : (
        <p className="border-l-4 border-status-info bg-status-info-soft px-3 py-2 text-sm font-semibold text-status-info">
          {saida}
        </p>
      )}
      {erro === undefined ? null : (
        <p role="alert" className="text-[13px] text-destructive">
          {erro}
        </p>
      )}
    </Dialogo>
  );
}

export function DialogoDeRealizada(props: {
  readonly entrada: EntradaDaTelaDePlanos;
  readonly nomeDoSistema: string;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (cabecasReais: number) => void;
}) {
  const [data, setData] = useState(props.entrada.data);
  const [cabecas, setCabecas] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const confirmar = () => {
    const total = decimal(cabecas);
    if (!Number.isFinite(total) || total < 1) setErro('Informe quantas cabeças entraram (mínimo 1).');
    else props.aoConfirmar(total);
  };
  return (
    <Dialogo
      forma="modal"
      titulo="Marcar como realizada"
      aoFechar={props.aoFechar}
      rodape={<Rodape aoFechar={props.aoFechar} aoConfirmar={confirmar} rotulo="Marcar realizada" />}
    >
      <p className="text-sm text-muted-foreground">
        Planejado: {props.entrada.data} · {props.entrada.cabecas} cab · {props.nomeDoSistema}
      </p>
      <CampoDeTexto
        rotulo="Data de entrada real (dd/mm/aaaa)"
        value={data}
        onChange={(evento) => {
          setData(evento.target.value);
        }}
      />
      <NumeroComUnidade
        rotulo="Cabeças reais"
        unidade="cab"
        inputMode="numeric"
        value={cabecas}
        erro={erro}
        onChange={(evento) => {
          setCabecas(evento.target.value);
        }}
      />
    </Dialogo>
  );
}
