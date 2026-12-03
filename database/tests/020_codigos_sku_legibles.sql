-- Ejecutar después de la migración 020. Solo utiliza tablas temporales.
BEGIN;
CREATE TEMP TABLE modelo (id_modelo INTEGER, nombre_modelo TEXT);
CREATE TEMP TABLE color (id_color INTEGER, nombre_color TEXT);
CREATE TEMP TABLE talla (id_talla INTEGER, numero_talla NUMERIC(4,1));
CREATE TEMP TABLE producto_sku (id_sku INTEGER, codigo_sku TEXT);
INSERT INTO modelo VALUES (1, 'Threshold'), (2, 'Colorado'), (3, 'Colmena'), (4, 'Álamo');
INSERT INTO color VALUES (1, 'Marrón'), (2, 'Negro');
INSERT INTO talla VALUES (1, 40.0), (2, 40.5);

DO $$
BEGIN
    IF generar_codigo_sku(1, 2, 1) <> 'THR-NEG-40' THEN RAISE EXCEPTION 'Formato incorrecto'; END IF;
    IF generar_codigo_sku(4, 1, 2) <> 'ALA-MAR-40.5' THEN RAISE EXCEPTION 'Tildes o talla decimal incorrectas'; END IF;
    INSERT INTO producto_sku VALUES (1, 'COL-MAR-40');
    IF generar_codigo_sku(3, 1, 1) <> 'COL-MAR-40-2' THEN RAISE EXCEPTION 'Colisión sin resolver'; END IF;
    INSERT INTO producto_sku VALUES (2, 'COL-MAR-40-2');
    IF generar_codigo_sku(3, 1, 1) <> 'COL-MAR-40-3' THEN RAISE EXCEPTION 'Segunda colisión sin resolver'; END IF;
    IF generar_codigo_sku(2, 1, 1, 1) <> 'COL-MAR-40' THEN RAISE EXCEPTION 'No conserva el código de la propia variante'; END IF;
END $$;
ROLLBACK;
