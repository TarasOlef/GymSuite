# Estimación de coste por generación de rutina (OpenAI)

**Modelo usado en código:** `gpt-4o-mini` con imagen en `detail: "high"` y salida JSON (hasta ~4915 tokens de salida configurados).

## Precios orientativos (OpenAI API, revisar en [platform.openai.com](https://platform.openai.com/docs/pricing))

Valores habituales para **gpt-4o-mini** (pueden cambiar):

| Concepto | ~USD / 1M tokens |
|----------|------------------|
| Entrada (texto) | ~0,15 |
| Salida | ~0,60 |

Las **imágenes** se facturan como tokens de entrada según tamaño y `detail` (high = más tokens que low).

## Orden de magnitud por 1 rutina generada

Orden típico (muy variable según tamaño de imagen y longitud del JSON):

- **Entrada total:** ~4k–12k tokens (texto del system prompt + mensaje usuario + **tokens de la imagen** + algo de overhead).
- **Salida:** ~2k–5k tokens (JSON con varios días y ejercicios).

**Estimación muy aproximada:** **0,003–0,01 USD por generación** (entre ~0,3 y ~1 céntimo de dólar), a veces un poco más si la imagen es muy grande o el JSON muy largo.

Para un cálculo exacto: usa el **Usage** del dashboard de OpenAI tras unas pruebas o divide el coste mensual por número de llamadas.

## Notas

- Subir `max_tokens` (p. ej. +20%) **no sube el coste** si el modelo no genera hasta el tope; solo fija el techo.
- Cambiar a `gpt-4o` u otro modelo **multiplica** el coste; revisa la tabla de precios del modelo elegido.
