BEGIN;

-- Gobierno Regional y Municipio utilizan la misma clasificación Estatal/B2G.
-- Se trasladan las referencias antes de retirar las clasificaciones duplicadas.
LOCK TABLE tipo_cliente IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO tipo_cliente (nombre, segmento)
VALUES ('Estatal', 'B2G')
ON CONFLICT (nombre) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM tipo_cliente WHERE nombre = 'Estatal' AND segmento = 'B2G') THEN
        RAISE EXCEPTION 'El tipo Estatal debe pertenecer al segmento B2G.';
    END IF;
END $$;

UPDATE cliente c
SET id_tipo_cliente = estatal.id_tipo_cliente
FROM tipo_cliente anterior, tipo_cliente estatal
WHERE c.id_tipo_cliente = anterior.id_tipo_cliente
  AND anterior.nombre IN ('Gobierno Regional', 'Municipio') AND anterior.segmento = 'B2G'
  AND estatal.nombre = 'Estatal' AND estatal.segmento = 'B2G';

UPDATE orden_venta v
SET id_tipo_cliente = estatal.id_tipo_cliente
FROM tipo_cliente anterior, tipo_cliente estatal
WHERE v.id_tipo_cliente = anterior.id_tipo_cliente
  AND anterior.nombre IN ('Gobierno Regional', 'Municipio') AND anterior.segmento = 'B2G'
  AND estatal.nombre = 'Estatal' AND estatal.segmento = 'B2G';

DELETE FROM tipo_cliente
WHERE nombre IN ('Gobierno Regional', 'Municipio') AND segmento = 'B2G';

COMMIT;
