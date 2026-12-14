# API do Mapeia Pet Crateús

API JavaScript com Express e MySQL 8.0. O Workbench é o cliente de administração do MySQL Server.

## Preparar o banco

Use o nome de banco indicado em .env.example. O esquema em database/schema.sql foi extraído do SQL fornecido em ordem de dependências, com CREATE TABLE IF NOT EXISTS. O comando db:setup cria o banco e as tabelas que faltarem e acrescenta cor e porte à tabela ocorrencia para os campos existentes no formulário.

No terminal do VS Code, a partir da pasta Mapeia Pet Crateus BackEnd:

    cd backend
    npm.cmd ci
    Copy-Item .env.example .env

Preencha .env localmente com uma conta de aplicação do MySQL e a senha correspondente. Use um segredo aleatório para JWT_SECRET. O comando abaixo gera um segredo para inserir localmente no arquivo:

    node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"

A conta de aplicação precisa de SELECT e INSERT nas tabelas de cadastro, ocorrência, fotos e histórico e de UPDATE na tabela ocorrencia. Use uma conta de manutenção para instalar o esquema e ativar administradores. Para instalar o esquema com uma conta separada, defina DB_SETUP_USER e DB_SETUP_PASSWORD para o comando db:setup. A ativação exige UPDATE em usuario_administrador e deve ser executada em ambiente restrito de manutenção com os dados da conta autorizada. Retire as credenciais privilegiadas do ambiente depois da manutenção.

    npm.cmd run db:setup
    npm.cmd run dev

A saúde da API é verificada em http://127.0.0.1:3001/api/health. Em produção, sirva o front-end e encaminhe /api para o Express no mesmo domínio via proxy HTTPS. Faça backup do banco e do diretório de uploads juntos.

### Criar uma conta de aplicação pelo Workbench

Conecte-se à instância local com sua conta de manutenção. Para a instalação inicial, coloque temporariamente no .env os campos DB_SETUP_USER e DB_SETUP_PASSWORD dessa conta e execute npm.cmd run db:setup. A API não usa essas variáveis para servir requisições.

Em uma aba SQL do Workbench, execute as instruções seguintes depois de preparar o esquema. O MySQL devolverá a senha aleatória da nova conta. Guarde-a em DB_PASSWORD no .env local. Se a conta já existir, confirme seus privilégios e use a senha existente.

    CREATE USER 'mapeia_pet_app'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
    GRANT SELECT, INSERT ON mapeia_pet_crateus.usuario TO 'mapeia_pet_app'@'127.0.0.1';
    GRANT SELECT, INSERT ON mapeia_pet_crateus.usuario_administrador TO 'mapeia_pet_app'@'127.0.0.1';
    GRANT SELECT, INSERT, UPDATE ON mapeia_pet_crateus.ocorrencia TO 'mapeia_pet_app'@'127.0.0.1';
    GRANT SELECT, INSERT ON mapeia_pet_crateus.foto_ocorrencia TO 'mapeia_pet_app'@'127.0.0.1';
    GRANT SELECT, INSERT ON mapeia_pet_crateus.historico_status TO 'mapeia_pet_app'@'127.0.0.1';

Depois de configurar DB_USER e DB_PASSWORD para a nova conta, remova do .env os campos DB_SETUP_USER e DB_SETUP_PASSWORD.

### Autenticação local com chave pública do MySQL

Se o driver informar PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED, obtenha a chave pública pela conexão já autenticada do Workbench:

    SHOW STATUS LIKE 'Caching_sha2_password_rsa_public_key';

Copie o campo Value inteiro, incluindo BEGIN PUBLIC KEY e END PUBLIC KEY, para um arquivo mysql-public.pem na pasta backend. Adicione DB_SERVER_PUBLIC_KEY_PATH=./mysql-public.pem no .env. Essa configuração usa a chave esperada da instância e mantém desativada a obtenção automática de chaves.

## Rodar o front-end integrado

Com a API rodando na porta 3001, abra outro terminal na pasta Mapeia Pet Crateus FrontEnd e execute npm.cmd run dev. O Vite encaminha as chamadas /api para a API local. Abra o endereço Local indicado no terminal. O front-end usa a integração por padrão. Para testar com os dados fictícios, defina VITE_DEMO_MODE=true em .env.local na pasta do front-end e reinicie o Vite. As sessões JWT ficam em memória e são encerradas ao recarregar a página.

## Rotas

| Método | Caminho | Acesso |
| --- | --- | --- |
| POST | /api/auth/cadastro | Público, devolve sessão de cidadão |
| POST | /api/auth/login | Público |
| POST | /api/auth/admin/cadastro | Público, cria solicitação inativa |
| POST | /api/auth/admin/login | Administrador ativo |
| POST | /api/ocorrencias | Cidadão |
| GET | /api/ocorrencias/minhas | Cidadão, apenas relatos próprios |
| GET | /api/ocorrencias | Administrador |
| GET | /api/ocorrencias/:id | Autor ou administrador |
| GET | /api/ocorrencias/:id/fotos/:foto | Autor ou administrador |
| PATCH | /api/ocorrencias/:id/status | Administrador |

O cadastro do cidadão usa nome, email, telefone, cpf e senha. O administrativo usa email, telefone, cnpj e senha. O login recebe email e senha. As rotas autenticadas recebem Authorization: Bearer TOKEN. As listagens aceitam bairro, condicao, status, ordem, pagina e limite. O registro é multipart/form-data com tipo_animal, condicao_visual, bairro, ponto_referencia, cor e porte (opcionais) e os arquivos foto_animal e foto_local, JPEG de até 5 MB cada. Alterações recebem status e observacao opcional.

Aprovação local pela equipe, em ambiente de manutenção:

    npm.cmd run admin:activate -- email@exemplo.com

## Testes

O teste integrado grava contas, anexos e relatos fictícios. Use um banco de teste descartável já preparado pelo db:setup. Defina RUN_DB_TEST=1 e as variáveis DB_* no terminal antes de npm.cmd test. Configure UPLOAD_DIR para uma pasta exclusiva do teste. Para incluir o proxy do Vite, defina RUN_VITE_PROXY_TEST=1. O teste procura a pasta irmã Mapeia Pet Crateus FrontEnd com as dependências instaladas. Caso ela esteja em outro lugar, defina VITE_TEST_ROOT com o caminho do front-end.

## WhatsApp e n8n

A tabela notificacao permanece no esquema. A etapa futura pode usar os eventos PROTOCOLO_CRIADO e STATUS_ATUALIZADO, respeitando o consentimento do usuário, a chave de idempotência e o estado de envio. A API atual não chama webhooks do n8n nem envia mensagens.
