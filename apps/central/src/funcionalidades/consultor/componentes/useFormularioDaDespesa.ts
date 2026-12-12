import { useState } from 'react';
import type { ClienteDaDespesa, LancamentoDeDespesa, VisitaDaDespesa } from '../tipos.ts';
import {
  clientesDoDia,
  diaCurto,
  diaIsoDe,
  formularioDoLancamento,
  formularioInicial,
  parteNova,
  partesSugeridas,
  valorDoFormulario,
  visitasDoDia,
  type DespesaDoFormulario,
  type Formulario,
  type ParteDoFormulario,
} from './formularioDaDespesa.ts';
import {
  despesaDoFormulario,
  errosDaDespesa,
  podeSalvarDespesa,
  type ErrosDoFormulario,
} from './validacaoDaDespesa.ts';

type PropsDaGaveta = {
  readonly visitas: ReadonlyArray<VisitaDaDespesa>;
  readonly clientes: ReadonlyArray<ClienteDaDespesa>;
  readonly hoje: string;
  readonly valorPorKm: number | null;
  readonly corrigindo: LancamentoDeDespesa | null;
};

export type EstadoDaGaveta = {
  readonly formulario: Formulario;
  readonly foto: string | null;
  readonly visita: VisitaDaDespesa | undefined;
  readonly clientesDoDia: ReadonlyArray<ClienteDaDespesa>;
  readonly valor: number | null;
  readonly ajustou: boolean;
  readonly erros: ErrosDoFormulario;
};

function mudancaDeVisita(
  visitas: ReadonlyArray<VisitaDaDespesa>,
  formulario: Formulario,
  visitaId: string,
): Partial<Formulario> {
  const escolhida = visitas.find(({ id }) => id === visitaId);
  if (escolhida === undefined) return { visita: '' };
  return {
    visita: escolhida.id,
    dia: diaCurto(escolhida.dia),
    km: escolhida.km === null ? formulario.km : String(escolhida.km).replace('.', ','),
  };
}

function partesComClienteNovo(
  clientes: ReadonlyArray<ClienteDaDespesa>,
  formulario: Formulario,
  valor: number | null,
): ReadonlyArray<ParteDoFormulario> | null {
  const usado = formulario.partes.map(({ clienteId }) => clienteId);
  const cliente = clientes.find(({ id }) => !usado.includes(id));
  if (cliente === undefined || valor === null) return null;
  return [...formulario.partes, parteNova(cliente, formulario.partes, valor)];
}

function formularioDeInicio({ corrigindo, valorPorKm }: PropsDaGaveta): Formulario {
  return corrigindo === null ? formularioInicial(valorPorKm) : formularioDoLancamento(corrigindo, valorPorKm);
}

function fotoGuardadaDe({ corrigindo }: PropsDaGaveta): string | null {
  return corrigindo === null || corrigindo.categoria === 'km' ? null : corrigindo.fotoRef;
}

export function useFormularioDaDespesa(props: PropsDaGaveta) {
  const [formulario, setFormulario] = useState<Formulario>(() => formularioDeInicio(props));
  const [foto, setFoto] = useState<string | null>(null);
  const fotoRef = fotoGuardadaDe(props);
  const [tentou, setTentou] = useState(false);
  const mudar = (parte: Partial<Formulario>) => {
    setFormulario((atual) => ({ ...atual, ...parte }));
  };
  const diaIso = diaIsoDe(formulario.dia, props.hoje);
  const visita = visitasDoDia(props.visitas, diaIso).find(({ id }) => id === formulario.visita);
  const valores = valorDoFormulario(formulario);
  const entrada = { formulario, foto, fotoRef, padraoPorKm: props.valorPorKm, diaIso };
  const erros = tentou ? errosDaDespesa(entrada) : {};
  const atualizarVisita = (visitaId: string) => {
    mudar(mudancaDeVisita(props.visitas, formulario, visitaId));
  };
  const sugerir = () => {
    mudar({ partes: partesSugeridas(valores.valor, clientesDoDia(props.visitas, diaIso)) });
  };
  const adicionar = () => {
    const partes = partesComClienteNovo(props.clientes, formulario, valores.valor);
    if (partes !== null) mudar({ partes });
  };
  const mudarParte = (indice: number, parte: Partial<ParteDoFormulario>) => {
    mudar({
      partes: formulario.partes.map((atual, posicao) => (posicao === indice ? { ...atual, ...parte } : atual)),
    });
  };
  const removerParte = (indice: number) => {
    mudar({ partes: formulario.partes.filter((_, posicao) => posicao !== indice) });
  };
  const salvar = (aoSalvar: (despesa: DespesaDoFormulario) => void) => {
    setTentou(true);
    if (diaIso === null || !podeSalvarDespesa(entrada)) return;
    aoSalvar(despesaDoFormulario({ ...entrada, visita, diaIso }));
  };
  const ajustou = valores.valorPorKm !== null && props.valorPorKm !== null && valores.valorPorKm !== props.valorPorKm;
  return {
    formulario,
    foto,
    reciboGuardado: foto === null && fotoRef !== null ? ('sim' as const) : ('nao' as const),
    trocarFoto: setFoto,
    visita,
    clientesDoDia: clientesDoDia(props.visitas, diaIso),
    valor: valores.valor,
    ajustou,
    erros,
    mudar,
    atualizarVisita,
    sugerir,
    adicionar,
    mudarParte,
    removerParte,
    salvar,
  };
}
