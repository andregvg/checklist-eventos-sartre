# Checklist Eventos Sartre

Aplicativo de demandas e checklists para uma equipe de eventos escolares.

**Versão de demonstração:** nomes e eventos fictícios; o que for marcado fica só no aparelho.

| Arquivo | Para que serve |
|---|---|
| `index.html`, `estilo.css` | Página e aparência |
| `app.js` | Telas, janelas e botões |
| `html.js`, `icones.js` | Montagem segura do HTML e ícones SVG |
| `dados.js` | Regras e gravação (único arquivo a trocar quando houver servidor) |
| `exemplo.js` | Dados fictícios |
| `datas.js` | Cálculo e formato de datas |
| `sw.js`, `manifest.webmanifest` | Instalação no celular e uso sem internet |

**Antes de mudar qualquer tela, leia as regras de layout e uso em [`UX.md`](UX.md).**

Para rodar: `python3 -m http.server` nesta pasta e abrir `http://localhost:8000`.
