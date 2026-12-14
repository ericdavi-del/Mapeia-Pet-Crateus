CREATE DATABASE IF NOT EXISTS mapeia_pet_crateus
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE mapeia_pet_crateus;

CREATE TABLE IF NOT EXISTS `usuario` (
  `id_usuario` bigint unsigned NOT NULL AUTO_INCREMENT,
  `nome` varchar(150) NOT NULL,
  `email` varchar(254) NOT NULL,
  `telefone_whatsapp` varchar(20) NOT NULL,
  `cpf` char(11) NOT NULL,
  `senha_hash` varchar(255) NOT NULL,
  `aceita_whatsapp` tinyint(1) NOT NULL DEFAULT '0',
  `aceita_whatsapp_em` datetime DEFAULT NULL,
  `criado_em` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_usuario`),
  UNIQUE KEY `uq_usuario_email` (`email`),
  UNIQUE KEY `uq_usuario_cpf` (`cpf`),
  KEY `idx_usuario_telefone_whatsapp` (`telefone_whatsapp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `usuario_administrador` (
  `id_administrador` bigint unsigned NOT NULL AUTO_INCREMENT,
  `email` varchar(254) NOT NULL,
  `cnpj` char(14) NOT NULL,
  `telefone` varchar(20) NOT NULL,
  `senha_hash` varchar(255) NOT NULL,
  `ativo` tinyint(1) NOT NULL DEFAULT '1',
  `criado_em` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_administrador`),
  UNIQUE KEY `uq_administrador_email` (`email`),
  KEY `idx_administrador_cnpj` (`cnpj`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `ocorrencia` (
  `id_ocorrencia` bigint unsigned NOT NULL AUTO_INCREMENT,
  `usuario_id` bigint unsigned NOT NULL,
  `protocolo` varchar(30) NOT NULL,
  `tipo_animal` varchar(80) NOT NULL,
  `condicao_visual` varchar(120) NOT NULL,
  `bairro` varchar(120) NOT NULL,
  `ponto_referencia` text NOT NULL,
  `status_atual` enum('PENDENTE','EM_ATENDIMENTO','CONCLUIDO') NOT NULL DEFAULT 'PENDENTE',
  `criado_em` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizado_em` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_ocorrencia`),
  UNIQUE KEY `uq_ocorrencia_protocolo` (`protocolo`),
  KEY `idx_ocorrencia_usuario` (`usuario_id`),
  KEY `idx_ocorrencia_status_bairro` (`status_atual`,`bairro`),
  CONSTRAINT `fk_ocorrencia_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `foto_ocorrencia` (
  `id_foto` bigint unsigned NOT NULL AUTO_INCREMENT,
  `ocorrencia_id` bigint unsigned NOT NULL,
  `tipo_foto` enum('ANIMAL','LOCAL') NOT NULL,
  `url_arquivo` varchar(2048) NOT NULL,
  `criado_em` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_foto`),
  KEY `idx_foto_ocorrencia` (`ocorrencia_id`),
  CONSTRAINT `fk_foto_ocorrencia` FOREIGN KEY (`ocorrencia_id`) REFERENCES `ocorrencia` (`id_ocorrencia`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `historico_status` (
  `id_historico` bigint unsigned NOT NULL AUTO_INCREMENT,
  `ocorrencia_id` bigint unsigned NOT NULL,
  `administrador_id` bigint unsigned DEFAULT NULL,
  `status_anterior` enum('PENDENTE','EM_ATENDIMENTO','CONCLUIDO') DEFAULT NULL,
  `status_novo` enum('PENDENTE','EM_ATENDIMENTO','CONCLUIDO') NOT NULL,
  `observacao` text,
  `criado_em` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_historico`),
  KEY `idx_historico_ocorrencia_data` (`ocorrencia_id`,`criado_em`),
  KEY `idx_historico_administrador` (`administrador_id`),
  CONSTRAINT `fk_historico_administrador` FOREIGN KEY (`administrador_id`) REFERENCES `usuario_administrador` (`id_administrador`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_historico_ocorrencia` FOREIGN KEY (`ocorrencia_id`) REFERENCES `ocorrencia` (`id_ocorrencia`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `notificacao` (
  `id_notificacao` bigint unsigned NOT NULL AUTO_INCREMENT,
  `ocorrencia_id` bigint unsigned NOT NULL,
  `usuario_id` bigint unsigned NOT NULL,
  `tipo_evento` enum('PROTOCOLO_CRIADO','STATUS_ATUALIZADO') NOT NULL,
  `canal` enum('WHATSAPP') NOT NULL DEFAULT 'WHATSAPP',
  `destino` varchar(20) NOT NULL,
  `protocolo` varchar(30) NOT NULL,
  `status_referente` enum('PENDENTE','EM_ATENDIMENTO','CONCLUIDO') DEFAULT NULL,
  `status_envio` enum('PENDENTE','ENVIADA','FALHOU') NOT NULL DEFAULT 'PENDENTE',
  `tentativas` int unsigned NOT NULL DEFAULT '0',
  `chave_idempotencia` varchar(100) DEFAULT NULL,
  `id_execucao_n8n` varchar(100) DEFAULT NULL,
  `erro_ultimo_envio` text,
  `criada_em` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `atualizada_em` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `enviada_em` datetime DEFAULT NULL,
  PRIMARY KEY (`id_notificacao`),
  UNIQUE KEY `uq_notificacao_idempotencia` (`chave_idempotencia`),
  KEY `idx_notificacao_pendente` (`status_envio`,`criada_em`),
  KEY `idx_notificacao_ocorrencia` (`ocorrencia_id`),
  KEY `fk_notificacao_usuario` (`usuario_id`),
  CONSTRAINT `fk_notificacao_ocorrencia` FOREIGN KEY (`ocorrencia_id`) REFERENCES `ocorrencia` (`id_ocorrencia`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_notificacao_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

SET @mapeia_sql = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ocorrencia' AND COLUMN_NAME = 'cor'),
  'SELECT 1',
  'ALTER TABLE ocorrencia ADD COLUMN cor VARCHAR(80) NULL'
);
PREPARE mapeia_add_column FROM @mapeia_sql;
EXECUTE mapeia_add_column;
DEALLOCATE PREPARE mapeia_add_column;

SET @mapeia_sql = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ocorrencia' AND COLUMN_NAME = 'porte'),
  'SELECT 1',
  'ALTER TABLE ocorrencia ADD COLUMN porte ENUM(''Pequeno'',''Médio'',''Grande'') NULL'
);
PREPARE mapeia_add_column FROM @mapeia_sql;
EXECUTE mapeia_add_column;
DEALLOCATE PREPARE mapeia_add_column;
