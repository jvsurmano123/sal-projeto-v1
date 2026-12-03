import type { CategoriaDoCofreDaTelaDeDocumentos } from '@central/aplicacao';
import { Botao, CampoDeTexto } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';

export function DialogoDoDocumento(props: {
  readonly categorias: readonly CategoriaDoCofreDaTelaDeDocumentos[];
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState(props.categorias[0]?.id ?? '');
  const [validade, setValidade] = useState('');
  const falta = nome.trim() === '' ? 'Informe o nome do documento' : null;
  return (
    <Dialogo
      forma="modal"
      sobretitulo="T-271 · Cofre"
      titulo="Enviar documento"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao disabled={falta !== null} onClick={props.aoConfirmar}>
            {falta ?? 'Guardar no cofre'}
          </Botao>
        </>
      }
    >
      <CampoDeTexto
        rotulo="Nome do documento"
        value={nome}
        onChange={(evento) => {
          setNome(evento.target.value);
        }}
      />
      <Seletor
        rotulo="Categoria"
        valor={categoria}
        aoMudar={setCategoria}
        opcoes={props.categorias.map((item) => ({ valor: item.id, rotulo: item.rotulo }))}
      />
      <CampoDeTexto
        rotulo="Validade (dd/mm/aaaa, vazio se não tem)"
        value={validade}
        onChange={(evento) => {
          setValidade(evento.target.value);
        }}
      />
    </Dialogo>
  );
}
