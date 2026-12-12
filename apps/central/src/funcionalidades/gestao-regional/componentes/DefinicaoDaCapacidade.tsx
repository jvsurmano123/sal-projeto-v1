import { LIMITES_DA_CAPACIDADE_E_CUSTO_HORA, podeAbrirArea, type TipoDaDefinicaoDaEquipe } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { usePapeisDaSessao } from '../../acesso';
import { AvisoDoEnvio, Entrada, lerDecimal, useEnvio } from '../../comum';

const ROTULO: Readonly<Record<TipoDaDefinicaoDaEquipe, string>> = {
  capacidade: 'Capacidade-alvo (h/mês)',
  custo_hora: 'Custo-hora (R$/h) · só diretoria',
};

const ACAO: Readonly<Record<TipoDaDefinicaoDaEquipe, string>> = {
  capacidade: 'Gravar capacidade',
  custo_hora: 'Gravar custo-hora',
};

function erroDoValor(tipo: TipoDaDefinicaoDaEquipe, texto: string): string | undefined {
  if (texto.trim() === '') return undefined;
  const valor = lerDecimal(texto);
  const { minimo, maximo } = LIMITES_DA_CAPACIDADE_E_CUSTO_HORA[tipo];
  if (valor === null || valor <= minimo || valor > maximo) {
    return `Informe um valor maior que ${String(minimo)} e até ${String(maximo)}.`;
  }
  return undefined;
}

function CampoDaDefinicao(props: {
  readonly consultorId: string;
  readonly tipo: TipoDaDefinicaoDaEquipe;
  readonly aoGravar: () => void;
}) {
  const { gestao } = useCasosDeUso();
  const envio = useEnvio(props.aoGravar);
  const [texto, setTexto] = useState('');
  const [vigenteDesde, setVigenteDesde] = useState('');
  const [tocado, setTocado] = useState(false);
  const canal = gestao.definirCapacidadeECustoHora;
  if (canal === undefined) return null;
  const erro = tocado ? erroDoValor(props.tipo, texto) : undefined;
  const valor = lerDecimal(texto);
  const pronto = valor !== null && erroDoValor(props.tipo, texto) === undefined && vigenteDesde !== '';
  return (
    <form
      className="flex flex-col gap-3 border-t border-border pt-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        if (!pronto) return;
        envio.enviar(canal, { id: props.consultorId, comando: { tipo: props.tipo, valor, vigenteDesde } });
      }}
    >
      <Entrada
        rotulo={ROTULO[props.tipo]}
        inputMode="decimal"
        valor={texto}
        erro={erro}
        aoMudar={setTexto}
        onBlur={() => {
          setTocado(true);
        }}
      />
      <Entrada rotulo="Vale a partir de" type="date" valor={vigenteDesde} aoMudar={setVigenteDesde} />
      <Botao type="submit" variante="secundario" disabled={!pronto || envio.situacao.tipo === 'enviando'}>
        {envio.situacao.tipo === 'enviando' ? 'Gravando…' : ACAO[props.tipo]}
      </Botao>
      <AvisoDoEnvio situacao={envio.situacao} />
    </form>
  );
}

export function DefinicaoDaCapacidade(props: { readonly consultorId: string; readonly aoGravar: () => void }) {
  const papeis = usePapeisDaSessao();
  const daDiretoria = papeis.includes('diretoria') || papeis.includes('diretoria_tecnica');
  if (!podeAbrirArea(papeis, 'gestao')) return null;
  return (
    <>
      <CampoDaDefinicao consultorId={props.consultorId} tipo="capacidade" aoGravar={props.aoGravar} />
      {daDiretoria ? (
        <CampoDaDefinicao
          consultorId={props.consultorId}
          tipo="custo_hora"

          aoGravar={props.aoGravar}
        />
      ) : null}
    </>
  );
}
