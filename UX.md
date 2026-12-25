# Regras de layout e uso

Valem para toda tela nova ou alterada. Mudou uma regra? Atualize este arquivo no mesmo commit.

## Princípios

1. **Celular primeiro.** Desenhe para 390px, confira em 320px e só então adapte para telas largas (900px ou mais).
2. **O urgente aparece antes.** Ordem: prazo esgotado, próximos dias, depois. O que está feito fica recolhido.
3. **Uma ação principal por tela**, no botão azul. As outras são discretas.
4. **Menos é mais.** Cor, borda e texto só quando ajudam a decidir. Detalhe secundário fica recolhido.
5. **Sem instruções de instalação** e sem textos que expliquem o óbvio.

## Cores

Vêm do [site oficial do Sartre](https://sartre-itaigara-salvador.escolaseb.com.br/pt/): azul `#409bb8`, grafite `#53565a` e dourado `#f2bb24`, sobre branco e cinza claro. Use as variáveis do início de `estilo.css`; não crie cores novas nas regras. O azul e o grafite têm versões mais escuras para que o texto seja legível.

| Variável | Uso |
|---|---|
| `--azul` | Ação principal, links, item ativo |
| `--azul-marca` | Progresso, foco e detalhes, nunca texto |
| `--azul-claro`, `--azul-palido`, `--azul-medio` | Fundos leves de destaque |
| `--grafite`, `--suave` | Texto principal e texto de apoio |
| `--fundo`, `--papel`, `--cinza-claro`, `--linha`, `--contorno` | Fundo, cartões, etiqueta neutra, divisórias e borda de campos |

Cada situação tem uma cor fixa, **sempre com ícone e texto**:

| Situação | Cor |
|---|---|
| Pendente | Cinza |
| Em andamento | Azul |
| Feito | Verde |
| Sem responsável | Amarelo |
| Prazo chegando | Amarelo claro |
| Prazo esgotado, exclusão | Vermelho |

Tema claro apenas. Contraste mínimo de 4,5:1 no texto.

## Letra, espaço e forma

- Letra do próprio aparelho (`system-ui`): rápida e funciona sem internet. A do site (Gentona) é comercial e não deve ser copiada.
- Campos com 16px ou mais; abaixo disso o iPhone aproxima a tela sozinho.
- Cantos: 12px em cartões, 8px em botões e campos, 20px no topo das janelas.
- Sombra só no que flutua: botão flutuante, janela e recado.

## Ícones

- Só SVG, em `icones.js`, com `icone('nome')`. Nada de emoji ou símbolo de texto (✓, ⚠, ‹).
- Todos do [Lucide](https://lucide.dev), traço 2, na cor do texto.
- Botão só com ícone precisa de `aria-label`.

## Componentes

- **Topo:** branco, com título, voltar quando houver e a conta à direita.
- **Menu:** até 5 itens, ícone e texto; embaixo no celular, na lateral em telas largas.
- **Criar algo:** botão flutuante no canto inferior direito.
- **Janela:** sobe do rodapé no celular e fica centralizada em telas largas. Título e fechar em cima, ação principal fixa embaixo. Tocar fora fecha, menos quando há algo digitado.
- **Lista vazia:** ícone e uma frase curta.
- **Filtros:** botões arredondados com a quantidade.

## Respostas ao toque

- Toda ação mostra um recado curto.
- O que dá para voltar atrás oferece **Desfazer**, sem perguntar antes.
- O que não tem volta pede confirmação com `confirmar()`, nunca com o `confirm()` do navegador.
- Botão diz o que faz: "Excluir", "Copiar", nunca "OK".
- Movimento de até 250ms, respeitando quem pediu menos movimento no aparelho.

## Conferir antes de publicar

- [ ] 320px, 390px e 1280px, sem rolagem para o lado
- [ ] Área de toque de pelo menos 44 × 44px
- [ ] Dá para usar só com o teclado, com foco visível
- [ ] Nada depende apenas da cor
- [ ] Lista vazia, texto longo e pessoa sem permissão
- [ ] Impressão do evento
- [ ] Nenhum erro no console do navegador
