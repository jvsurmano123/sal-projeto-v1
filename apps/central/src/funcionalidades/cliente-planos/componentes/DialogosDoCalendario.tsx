import type { CategoriaDoCalendarioDaTelaDePlanos } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';
import { MESES } from './GradeSanitaria.tsx';

export function DialogoDeCopiarMes(props: {
  readonly aoFechar: () => void;
  readonly aoConfirmar: (de: number, para: number) => void;
}) {
  const [de, setDe] = useState('0');
  const [para, setPara] = useState('1');
  const opcoes = MESES.map((mes, indice) => ({ valor: String(indice), rotulo: mes }));
  return (
    <Dialogo
      forma="modal"
      titulo="Copiar mês"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            onClick={() => {
              props.aoConfirmar(Number(de), Number(para));
            }}
          >
            Copiar para o rascunho
          </Botao>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">
        Copia os manejos do mês de origem para as células vazias do mês de destino. Células travadas não mudam.
      </p>
      <Seletor rotulo="Copiar de" valor={de} aoMudar={setDe} opcoes={opcoes} />
      <Seletor rotulo="Para" valor={para} aoMudar={setPara} opcoes={opcoes} />
    </Dialogo>
  );
}

export function DialogoDeModelo(props: {
  readonly modelos: readonly { readonly id: string; readonly nome: string; readonly origem: string }[];
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  const [escolhido, setEscolhido] = useState(props.modelos[0]?.id ?? '');
  return (
    <Dialogo
      forma="modal"
      titulo="Aplicar modelo"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao onClick={props.aoConfirmar}>Aplicar ao rascunho</Botao>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">O modelo entra como rascunho. Nada vale até publicar.</p>
      <Seletor
        rotulo="Modelo"
        valor={escolhido}
        aoMudar={setEscolhido}
        opcoes={props.modelos.map((modelo) => ({ valor: modelo.id, rotulo: `${modelo.nome} (${modelo.origem})` }))}
      />
    </Dialogo>
  );
}

export function DialogoDePublicar(props: {
  readonly versao: number;
  readonly vigenteDesde: string;
  readonly categorias: readonly CategoriaDoCalendarioDaTelaDePlanos[];
  readonly aoFechar: () => void;
  readonly aoPublicar: () => void;
}) {
  const celulas = props.categorias.flatMap((categoria) =>
    categoria.celulas.flatMap((celula, mes) =>
      celula === null ? [] : [{ categoria: categoria.nome, mes: MESES[mes] ?? '', celula }],
    ),
  );
  const alteradas = celulas.filter((item) => item.celula.alterada === 'sim');
  const erros = celulas.filter((item) => item.celula.erro !== null);
  const primeiroErro = erros[0];
  return (
    <Dialogo
      forma="modal"
      titulo={`Publicar calendário v${String(props.versao)}`}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Voltar ao rascunho
          </Botao>
          <Botao disabled={erros.length > 0} onClick={props.aoPublicar}>
            Publicar v{props.versao}
          </Botao>
        </>
      }
    >
      <p className="text-sm">
        Vale a partir de hoje ({props.vigenteDesde}). Muda em relação à v{props.versao - 1}:
      </p>
      <ul className="flex flex-col gap-1 text-sm">
        {alteradas.map((item) => (
          <li key={`${item.categoria}-${item.mes}`}>
            • <strong>{item.categoria}</strong> · {item.mes}: {item.celula.texto}
          </li>
        ))}
        {alteradas.length === 0 ? <li>Nenhuma alteração no rascunho.</li> : null}
      </ul>
      {primeiroErro === undefined ? null : (
        <p
          role="alert"
          className="border-l-4 border-destructive bg-status-danger-soft px-3 py-2 text-sm font-semibold text-status-danger"
        >
          Corrija {erros.length} {erros.length === 1 ? 'célula' : 'células'} antes de publicar: {primeiroErro.categoria}{' '}
          · {primeiroErro.mes} — {primeiroErro.celula.erro}
        </p>
      )}
    </Dialogo>
  );
}
