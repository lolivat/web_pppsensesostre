# Configuración

- `placeholders.json` (Placeholder_Config): navegación, contacto, redes, formularios, bloques de "Ayúdanos", datos de donación y logo. La forma está descrita en `placeholders.schema.json` y la valida `src/config/placeholders.js` en cada build (URLs solo https, páginas internas permitidas, IBAN).
- Los textos de las secciones no van aquí: van en `content.json` (Content_Config). Cada texto es `{ "text": "...", "status": "borrador" }`; para corregirlo, edita `text` y cambia `status` a `"revisado"`. La forma está descrita en `content.schema.json` y la valida `src/config/content.js`; las claves que necesita cada página están en `src/content/pageTextKeys.js`.

## Datos personales y bancarios

El repositorio es público. El identificador real de Bizum (teléfono o código de donación de ONG) y los datos de la cuenta bancaria (IBAN, beneficiario) son datos personales o de la organización: deben ser confirmados antes de publicar, y solo se pueden guardar aquí datos públicos de la cuenta de la organización. Mientras tanto, el archivo mantiene valores de ejemplo con el texto "placeholder". El campo `donations.bank.privacyNote` repite esta nota.
