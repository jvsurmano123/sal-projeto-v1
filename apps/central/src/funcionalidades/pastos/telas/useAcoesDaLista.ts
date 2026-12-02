import type { PastoDaLista, PastosDaFazenda } from '@central/aplicacao';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { enderecoDoPasto } from '../caminhos.ts';
import type { Marcacao } from '../componentes/SelecaoDosPastos.tsx';
import type { NovoPasto } from '../componentes/DialogoDoNovoPasto.tsx';
import { errosDoCadastro, mensagemDaInativacao, type ErrosDoCadastro } from '../componentes/errosDoCadastro.ts';
import { useCadastroDosPastos } from '../dados/useCadastroDosPastos.ts';

export type DialogoAberto = 'nenhum' | 'excluir' | 'novo';

function useSelecao() {
  const [selecionados, setSelecionados] = useState<ReadonlySet<string>>(new Set());
  const aoMarcar = useCallback((pastoIds: ReadonlyArray<string>, marcacao: Marcacao) => {
    setSelecionados((anteriores) => {
      const proximos = new Set(anteriores);
      for (const pastoId of pastoIds) {
        if (marcacao === 'marcar') proximos.add(pastoId);
        else proximos.delete(pastoId);
      }
      return proximos;
    });
  }, []);
  const limpar = useCallback(() => {
    setSelecionados(new Set());
  }, []);
  return { selecionados, aoMarcar, limpar };
}

export function useAcoesDaLista(props: {
  readonly pastos: PastosDaFazenda;
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly aoMudar: () => void;
}) {
  const acoes = useCadastroDosPastos({ usuario: props.usuario, fazendaId: props.fazendaId });
  const navegar = useNavigate();
  const selecao = useSelecao();
  const [dialogo, setDialogo] = useState<DialogoAberto>('nenhum');
  const [salvando, setSalvando] = useState<'sim' | 'nao'>('nao');
  const [erroDaExclusao, setErroDaExclusao] = useState<string | undefined>(undefined);
  const [errosDoNovo, setErrosDoNovo] = useState<ErrosDoCadastro>({});

  const abrir = (qual: DialogoAberto) => {
    setErroDaExclusao(undefined);
    setErrosDoNovo({});
    setDialogo(qual);
  };
  const fechar = useCallback(() => {
    setDialogo('nenhum');
  }, []);

  const excluir = async () => {
    setSalvando('sim');
    const inativado = await acoes.inativar([...selecao.selecionados]);
    setSalvando('nao');
    if (!inativado.ok) {
      setErroDaExclusao(mensagemDaInativacao(inativado.erro));
      return;
    }
    selecao.limpar();
    setDialogo('nenhum');
    props.aoMudar();
  };

  const cadastrar = async (novo: NovoPasto) => {
    setSalvando('sim');
    const cadastrado = await acoes.cadastrar(novo);
    setSalvando('nao');
    if (!cadastrado.ok) {
      setErrosDoNovo(errosDoCadastro(cadastrado.erro));
      return;
    }
    setDialogo('nenhum');
    void navegar(enderecoDoPasto(props.fazendaId, cadastrado.valor.pastoId));
  };

  const selecionados: ReadonlyArray<PastoDaLista> = props.pastos.retiros
    .flatMap((retiro) => retiro.pastos)
    .filter((pasto) => selecao.selecionados.has(pasto.pastoId));

  return {
    selecao,
    selecionados,
    dialogo,
    salvando,
    erroDaExclusao,
    errosDoNovo,
    abrir,
    fechar,
    excluir,
    cadastrar,
  };
}

export type AcoesDaLista = ReturnType<typeof useAcoesDaLista>;
