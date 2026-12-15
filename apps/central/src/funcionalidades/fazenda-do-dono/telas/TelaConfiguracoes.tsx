import { CAPACIDADE_MAXIMA_DO_VEICULO_KG, PESO_MAXIMO_DO_SACO_KG } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Entrada, EquivalenteEmSacos } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { OrigemDaLeitura } from '../portas.ts';
import type { AjustesDaFazenda } from '../tipos.ts';

export const prancheta = 'T-284' as const;

const SO_QUEM_CONFIGURA = 'Só o admin da fazenda e o consultor responsável mudam estas medidas.';

function numeroDe(texto: string): number | null {
  return texto.trim() === '' ? null : Number(texto.trim().replace(',', '.'));
}

function erroDoNumero(texto: string, maximo: number) {
  const valor = numeroDe(texto);
  if (valor === null) return undefined;
  if (!Number.isFinite(valor) || valor <= 0) return 'Informe um número maior que zero.';
  return valor > maximo ? `Acima do máximo de ${maximo.toLocaleString('pt-BR')} kg: confira o valor.` : undefined;
}

function textoDe(valor: number | null) {
  return valor === null ? '' : String(valor).replace('.', ',');
}

const TEXTO_DA_FALHA: Readonly<Record<string, string>> = {
  sem_conexao: 'Sem sinal: nada foi gravado. Tente de novo quando conectar.',
  acao_fora_do_perfil: SO_QUEM_CONFIGURA,
  sem_vinculo_com_a_fazenda: SO_QUEM_CONFIGURA,
  registro_desatualizado: 'Outra pessoa mudou as medidas. Abra a tela de novo e repita.',
  peso_do_saco_fora_da_faixa: `O peso do saco vai até ${String(PESO_MAXIMO_DO_SACO_KG)} kg.`,
};

function textoDaFalha(codigo: string): string {
  return TEXTO_DA_FALHA[codigo] ?? 'O servidor não respondeu: nada foi gravado. Tente de novo.';
}

function useSalvarAjustes(origem: OrigemDaLeitura) {
  const { exemplos, gestao } = useCasosDeUso();
  const { fazenda } = usePermissoes();
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState<'sim' | 'nao'>('nao');
  const salvar = (saco: string, veiculo: string) => {
    if (origem !== 'banco') {
      setAviso('As medidas não foram salvas.');
      return;
    }
    setSalvando('sim');
    const pedido = {
      chave: gestao.novoId(),
      fazendaId: fazenda.fazendaId,
      pesoDoSacoKg: numeroDe(saco),
      capacidadeDoVeiculoKg: numeroDe(veiculo),
    };
    void exemplos.fazenda.salvarAjustes(pedido).then((feito) => {
      setSalvando('nao');
      setAviso(feito.ok ? 'Medidas salvas. A versão anterior fica no histórico.' : textoDaFalha(feito.erro.codigo));
    });
  };
  return { aviso, salvando, salvar };
}

function CorpoDasConfiguracoes(props: { readonly ajustes: AjustesDaFazenda; readonly origem: OrigemDaLeitura }) {
  const { fazenda } = usePermissoes();
  const [saco, setSaco] = useState(textoDe(props.ajustes.pesoDoSacoKg));
  const [veiculo, setVeiculo] = useState(textoDe(props.ajustes.capacidadeDoVeiculoKg));
  const { aviso, salvando, salvar } = useSalvarAjustes(props.origem);
  const configura = fazenda.papel === 'admin';
  const erroDoSaco = erroDoNumero(saco, PESO_MAXIMO_DO_SACO_KG);
  const erroDoVeiculo = erroDoNumero(veiculo, CAPACIDADE_MAXIMA_DO_VEICULO_KG);
  const invalido = erroDoSaco !== undefined || erroDoVeiculo !== undefined;
  return (
    <Cartao titulo="Medidas da fazenda">
      <div className="grid max-w-[560px] gap-4">
        <Entrada
          rotulo="Peso do saco (kg)"
          inputMode="decimal"
          valor={saco}
          aoMudar={setSaco}
          erro={erroDoSaco}
          disabled={!configura}
        />
        <Entrada
          rotulo="Capacidade do veículo (kg)"
          inputMode="decimal"
          valor={veiculo}
          aoMudar={setVeiculo}
          erro={erroDoVeiculo}
          disabled={!configura}
        />
        <EquivalenteEmSacos
          capacidadeDoVeiculoKg={erroDoVeiculo === undefined ? numeroDe(veiculo) : null}
          pesoDoSacoKg={erroDoSaco === undefined ? numeroDe(saco) : null}
        />
      </div>
      {configura ? (
        <AvisoDeExemplo mensagem={aviso} origem={props.origem} />
      ) : (
        <p className="text-sm text-muted-foreground">{SO_QUEM_CONFIGURA}</p>
      )}
      {configura ? (
        <div>
          <Botao
            disabled={invalido}
            carregando={salvando === 'sim'}
            textoCarregando="Salvando…"
            onClick={() => {
              salvar(saco, veiculo);
            }}
          >
            {invalido ? 'Corrija os números' : 'Salvar configurações'}
          </Botao>
        </div>
      ) : null}
    </Cartao>
  );
}

export function TelaConfiguracoes() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerAjustes}
      area="Administração"
      titulo="Configurações da fazenda"
      descricao="Medidas usadas nos cálculos de sacos e viagens."
    >
      {(ajustes, origem) => <CorpoDasConfiguracoes ajustes={ajustes} origem={origem} />}
    </TelaDaFazenda>
  );
}
