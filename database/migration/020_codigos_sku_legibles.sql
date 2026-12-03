BEGIN;

-- Un único generador para las altas nuevas y la normalización de códigos UUID.
-- El repositorio serializa la asignación dentro de su transacción.
CREATE OR REPLACE FUNCTION generar_codigo_sku(
    modelo_id INTEGER, color_id INTEGER, talla_id INTEGER, excluir_id INTEGER DEFAULT NULL
) RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE
    codigo_base TEXT;
    codigo_candidato TEXT;
    sufijo INTEGER := 1;
BEGIN
    SELECT
        COALESCE(NULLIF(left(regexp_replace(translate(upper(m.nombre_modelo),
            'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑ', 'AAAAAEEEEIIIIOOOOOUUUUN'), '[^A-Z0-9]', '', 'g'), 3), ''), 'MOD')
        || '-' ||
        COALESCE(NULLIF(left(regexp_replace(translate(upper(c.nombre_color),
            'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑ', 'AAAAAEEEEIIIIOOOOOUUUUN'), '[^A-Z0-9]', '', 'g'), 3), ''), 'COL')
        || '-' || trim_scale(t.numero_talla)::text
    INTO codigo_base
    FROM modelo m, color c, talla t
    WHERE m.id_modelo = modelo_id AND c.id_color = color_id AND t.id_talla = talla_id;

    IF codigo_base IS NULL THEN
        RAISE EXCEPTION 'No existe la combinación de modelo, color y talla.';
    END IF;

    codigo_candidato := codigo_base;
    WHILE EXISTS (
        SELECT 1 FROM producto_sku
        WHERE codigo_sku = codigo_candidato AND id_sku IS DISTINCT FROM excluir_id
    ) LOOP
        sufijo := sufijo + 1;
        codigo_candidato := codigo_base || '-' || sufijo;
    END LOOP;
    RETURN codigo_candidato;
END $$;

-- Conserva los id_sku y todas sus llaves; modifica solo los códigos aleatorios.
SELECT pg_advisory_xact_lock(hashtext('producto_sku_codigo'));
LOCK TABLE producto_sku IN SHARE ROW EXCLUSIVE MODE;
DO $$
DECLARE producto RECORD;
BEGIN
    FOR producto IN
        SELECT id_sku, id_modelo, id_color, id_talla
        FROM producto_sku
        WHERE codigo_sku ~* '^SKU-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        ORDER BY id_sku
    LOOP
        UPDATE producto_sku
        SET codigo_sku = generar_codigo_sku(producto.id_modelo, producto.id_color, producto.id_talla, producto.id_sku)
        WHERE id_sku = producto.id_sku;
    END LOOP;
END $$;

COMMIT;
