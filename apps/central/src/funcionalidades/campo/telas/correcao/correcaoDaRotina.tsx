import type { ItemDaFila } from '@central/aplicacao';
import type { LancamentoDoCampo } from '@central/dominio';
import { useState } from 'react';
import { CampoDeData } from '../../modulos/rotina/compartilhado/CampoDeData.tsx';
import { EscolhaEmBotoes } from '../../modulos/rotina/compartilhado/EscolhaEmBotoes.tsx';
import {
  BotaoSalvar,
  CampoDeNumero,
  CampoDeTexto,
  MotivoDaRecusa,
  Recusa,
  useSalvarCorrecao,
} from './correcaoComum.tsx';
import { CorrecaoDeTexto } from './correcaoDeTexto.tsx';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';

type Sanitario = Extract<LancamentoDoCampo, { tipo: 'aplicacao_sanitaria' }>['payload'];
type Trato = Extract<LancamentoDoCampo, { tipo: 'trato_executado' }>['payload'];
type Avaliacao = Extract<LancamentoDoCampo, { tipo: 'avaliacao_pasto' }>['payload'];
type Chuva = Extract<LancamentoDoCampo, { tipo: 'chuva' }>['payload'];
type Vedacao = Extract<LancamentoDoCampo, { tipo: 'vedacao' }>['payload'];

function FormularioDoSanitario({ item, payload }: { readonly item: ItemDaFila; readonly payload: Sanitario }) {
  const [cabecas, setCabecas] = useState(String(payload.cabecas));
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <CampoDeNumero rotulo="Cabeças aplicadas" unidade="cab" valor={cabecas} aoMudar={setCabecas} modo="inteiro" />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          void correcao.salvar({ tipo: 'aplicacao_sanitaria', payload: { ...payload, cabecas: Number(cabecas) } });
        }}
      />
    </div>
  );
}

function FormularioDoTrato({ item, payload }: { readonly item: ItemDaFila; readonly payload: Trato }) {
  const [area, setArea] = useState(String(payload.areaFeitaHa));
  const [quilos, setQuilos] = useState(String(payload.quantidadeKg));
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <CampoDeNumero rotulo="Área feita" unidade="ha" valor={area} aoMudar={setArea} />
      <CampoDeNumero rotulo="Quantidade usada" unidade="kg" valor={quilos} aoMudar={setQuilos} />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'trato_executado',
            payload: { ...payload, areaFeitaHa: Number(area), quantidadeKg: Number(quilos) },
          });
        }}
      />
    </div>
  );
}

function FormularioDaAvaliacao({ item, payload }: { readonly item: ItemDaFila; readonly payload: Avaliacao }) {
  const [altura, setAltura] = useState(payload.alturaCm === null ? '' : String(payload.alturaCm));
  const [infestacao, setInfestacao] = useState(String(payload.infestacao));
  const [solo, setSolo] = useState(payload.soloExpostoPct === null ? '' : String(payload.soloExpostoPct));
  const [area, setArea] = useState(
    payload.areaInvasorasPct === null || payload.areaInvasorasPct === undefined ? '' : String(payload.areaInvasorasPct),
  );
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <CampoDeNumero rotulo="Altura do capim" unidade="cm" valor={altura} aoMudar={setAltura} />
      <CampoDeNumero rotulo="Infestação" unidade="0–5" valor={infestacao} aoMudar={setInfestacao} modo="inteiro" />
      <CampoDeNumero rotulo="Área com invasoras" unidade="%" valor={area} aoMudar={setArea} />
      <CampoDeNumero rotulo="Solo exposto" unidade="%" valor={solo} aoMudar={setSolo} />
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'avaliacao_pasto',
            payload: {
              ...payload,
              alturaCm: altura.trim() === '' ? null : Number(altura),
              infestacao: Number(infestacao),
              areaInvasorasPct: area.trim() === '' ? null : Number(area),
              soloExpostoPct: solo.trim() === '' ? null : Number(solo),
            },
          });
        }}
      />
    </div>
  );
}

function FormularioDaChuva({ item, payload }: { readonly item: ItemDaFila; readonly payload: Chuva }) {
  const [milimetros, setMilimetros] = useState(payload.leituras.map(({ milimetros }) => String(milimetros)));
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      {payload.leituras.map(({ pluviometroId }, posicao) => (
        <CampoDeNumero
          key={pluviometroId}
          rotulo="Chuva lida"
          unidade="mm"
          valor={milimetros[posicao] ?? ''}
          aoMudar={(texto) => {
            setMilimetros(milimetros.map((atual, indice) => (indice === posicao ? texto : atual)));
          }}
        />
      ))}
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'chuva',
            payload: {
              ...payload,
              leituras: payload.leituras.map((leitura, posicao) => ({
                ...leitura,
                milimetros: Number(milimetros[posicao] ?? '0'),
              })),
            },
          });
        }}
      />
    </div>
  );
}

function FormularioDaVedacao({ item, payload }: { readonly item: ItemDaFila; readonly payload: Vedacao }) {
  const [inicio, setInicio] = useState(payload.inicio);
  const [fim, setFim] = useState(payload.fim);
  const [motivo, setMotivo] = useState(payload.motivo);
  const [motivoOutro, setMotivoOutro] = useState(payload.motivoOutro ?? '');
  const correcao = useSalvarCorrecao(item);
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <EscolhaEmBotoes
        rotulo="Motivo"
        valor={motivo}
        aoEscolher={setMotivo}
        opcoes={[
          { valor: 'vedacao', rotulo: 'Descanso' },
          { valor: 'reforma', rotulo: 'Reforma' },
          { valor: 'outro', rotulo: 'Outro' },
        ]}
      />
      {motivo === 'outro' ? <CampoDeTexto rotulo="Qual motivo?" valor={motivoOutro} aoMudar={setMotivoOutro} /> : null}
      <div className="grid grid-cols-2 gap-2">
        <CampoDeData rotulo="Começa" valor={inicio} aoMudar={setInicio} />
        <CampoDeData rotulo="Termina" valor={fim} aoMudar={setFim} />
      </div>
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        oQueFalta={motivo === 'outro' ? faltaEncurtar(motivoOutro) : undefined}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'vedacao',
            payload: { ...payload, inicio, fim, motivo, motivoOutro: motivo === 'outro' ? motivoOutro : null },
          });
        }}
      />
    </div>
  );
}

export function CorrecaoDaRotina({
  item,
  lancamento,
}: {
  readonly item: ItemDaFila;
  readonly lancamento: LancamentoDoCampo;
}) {
  if (lancamento.tipo === 'aplicacao_sanitaria')
    return <FormularioDoSanitario item={item} payload={lancamento.payload} />;
  if (lancamento.tipo === 'trato_executado') return <FormularioDoTrato item={item} payload={lancamento.payload} />;
  if (lancamento.tipo === 'avaliacao_pasto') return <FormularioDaAvaliacao item={item} payload={lancamento.payload} />;
  if (lancamento.tipo === 'chuva') return <FormularioDaChuva item={item} payload={lancamento.payload} />;
  if (lancamento.tipo === 'vedacao') return <FormularioDaVedacao item={item} payload={lancamento.payload} />;
  return <CorrecaoDeTexto item={item} lancamento={lancamento} />;
}
