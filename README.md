# Checklist Eventos Sartre

Demandas e checklists compartilhados da equipe de eventos, com login, histórico e notificações no celular.
Feito em PHP + Slim, com banco SQLite (um único arquivo).

## Instalar

Requisitos: PHP 8.2 ou mais novo (`pdo_sqlite`, `curl`, `mbstring`, `openssl`), Composer, HTTPS e tarefa agendada (cron).

1. Copie o projeto para a hospedagem e rode `composer install --no-dev`.
2. Aponte o endereço do site para a pasta **`publico`**. As outras pastas não podem ficar acessíveis pela internet.
3. Rode `php instalar.php https://endereco-do-sistema "Nome da coordenação"` com o usuário do site. Abra o convite que aparece e crie a senha.
4. Agende `php /caminho/lembretes.php` uma vez por dia, de manhã.
5. No aplicativo, toque no seu nome e convide a equipe.

## Cuidados

- **`privado/`** guarda o banco e as chaves. Nunca vai para o GitHub (está no `.gitignore`).
- **Backup:** `sqlite3 privado/banco.sqlite ".backup copia.sqlite"`, todos os dias, em local protegido.
- **Coordenação esqueceu a senha:** rode `php instalar.php` de novo. Nada é apagado e sai um convite novo.

## Onde está cada coisa

| Arquivo | Para que serve |
|---|---|
| `publico/app.js`, `estilo.css` | Telas |
| `publico/dados.js` | Conversa com o servidor |
| `publico/api/index.php` | Endereços da API e quem pode usar cada um |
| `src/Acesso.php` | Convites, senhas e sessões |
| `src/Eventos.php`, `src/Demandas.php`, `src/Equipe.php` | Regras |
| `src/Avisos.php`, `lembretes.php` | Avisos e notificações |
| `src/esquema.sql` | Tabelas do banco |

Testar: `php testes/api.php`. Rodar no computador: `php instalar.php http://localhost:8000 "Seu nome"` e `php -S localhost:8000 -t publico`.
