import type { PacoteDoCampo } from '@central/dominio';
import { CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { categoriasDaCompra, type ValoresDaCompra } from '../regrasDaCompra.ts';
import { CampoDeCabecas } from './CampoDeCabecas.tsx';
import { CampoDeSelecao } from './CampoDeSelecao.tsx';
import { DiaDoFato } from './DiaDoFato.tsx';

export type PropsCamposDaCompra = {
  readonly foto: PacoteDoCampo;
  readonly valores: ValoresDaCompra;
  readonly mudar: (mudanca: Partial<ValoresDaCompra>) => void;
};

export function CamposDoDestinoDaCompra({ foto, valores, mudar }: PropsCamposDaCompra) {
  const lotesDoPasto = foto.lotes.filter((lote) => lote.ativo && lote.pastoId === valores.pastoId);
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <CampoDeSelecao
          rotulo="Pasto de destino"
          valor={valores.pastoId}
          aoMudar={(pastoId) => {
            mudar({ pastoId, juntarId: '' });
          }}
          vazio="Escolha"
          opcoes={foto.pastos.map((pasto) => ({ valor: pasto.id, rotulo: pasto.nome }))}
        />
        <DiaDoFato />
      </div>
      <CampoDeSelecao
        rotulo="Juntar com lote do pasto"
        valor={valores.juntarId}
        aoMudar={(juntarId) => {
          mudar({ juntarId });
        }}
        vazio="Criar lote novo"
        opcoes={lotesDoPasto.map((lote) => ({ valor: lote.id, rotulo: lote.nome }))}
      />
      {valores.juntarId === '' ? (
        <CampoDeTexto
          rotulo="Nome do lote novo"
          value={valores.novoNome}
          onChange={(evento) => {
            mudar({ novoNome: evento.target.value });
          }}
        />
      ) : null}
    </>
  );
}

export function CamposDosAnimaisComprados({ foto, valores, mudar }: PropsCamposDaCompra) {
  return (
    <>
      <CampoDeSelecao
        rotulo="Categoria"
        valor={valores.categoriaId}
        aoMudar={(categoriaId) => {
          mudar({ categoriaId });
        }}
        vazio="Escolha"
        opcoes={categoriasDaCompra(foto).map((item) => ({ valor: item.id, rotulo: item.nome }))}
      />
      <CampoDeSelecao
        rotulo="Raça"
        valor={valores.racaId}
        aoMudar={(racaId) => {
          mudar({ racaId });
        }}
        vazio="Não informar"
        opcoes={foto.racas.map((item) => ({ valor: item.id, rotulo: item.nome }))}
      />
      <CampoDeCabecas
        rotulo="Quantos chegaram"
        valor={valores.quantidade}
        aoMudar={(quantidade) => {
          mudar({ quantidade });
        }}
      />
      <NumeroComUnidade
        rotulo="Idade média"
        unidade="meses"
        inputMode="numeric"
        value={valores.idade}
        onChange={(evento) => {
          mudar({ idade: evento.target.value });
        }}
      />
      <NumeroComUnidade
        rotulo="Peso médio na compra (opcional)"
        unidade="kg"
        placeholder="sem pesagem"
        value={valores.peso}
        onChange={(evento) => {
          mudar({ peso: evento.target.value });
        }}
      />
      <CampoDeTexto
        rotulo="GTA (opcional)"
        value={valores.gta}
        onChange={(evento) => {
          mudar({ gta: evento.target.value });
        }}
      />
    </>
  );
}
