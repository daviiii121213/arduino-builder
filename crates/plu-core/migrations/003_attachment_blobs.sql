-- PERSONAL LIFE ULTRA - migração 003: conteúdo de anexos guardado no banco.
-- Usado na versão web/celular, onde não há pasta de arquivos; no Windows os
-- anexos continuam na pasta attachments/ e esta tabela fica vazia.
CREATE TABLE attachment_blobs (
  stored_path TEXT PRIMARY KEY,
  data BLOB NOT NULL
);
