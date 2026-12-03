BEGIN;

-- Se conserva el catálogo y las referencias de las compras históricas.
-- Administración elige el proveedor que se asignará automáticamente a Compras.
ALTER TABLE proveedor ADD COLUMN IF NOT EXISTS es_principal BOOLEAN NOT NULL DEFAULT FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS uq_proveedor_principal
    ON proveedor (es_principal) WHERE es_principal;

COMMIT;
