# Web de PPP Sense Sostre

Web estática del refugio PPP Sense Sostre (Animals Sense Sostre), en castellano. Se genera con Node.js a partir de una hoja de Google y carpetas de Google Drive, y se publica gratis en GitHub Pages:
`https://lolivat.github.io/web_pppsensesostre/`

- Coste: 0 €. Sin servidor, sin base de datos, sin cookies ni analítica.
- **Para voluntarios** (actualizar perros, fotos, textos y publicar): [docs/guia-voluntarios.md](docs/guia-voluntarios.md).
- Estado del trabajo y decisiones: [PROGRESS.md](PROGRESS.md). Resumen técnico: [SPEC-SUMMARY.md](SPEC-SUMMARY.md).

## Cómo actualizar el contenido

| Qué | Dónde |
|---|---|
| Perros (nombre, sexo, raza, año de llegada...) | Hoja de Google |
| Fotos y vídeos de los perros | Drive, carpeta `pictures/AAAAMM_nombre` |
| Fotos de portada | Drive, carpeta del carrusel (hero) |
| Textos de las páginas | `config/content.json` (`borrador` / `revisado`) |
| Enlaces, Bizum, IBAN, merchandising, logo | `config/placeholders.json` (los valores con `PLACEHOLDER` no se muestran) |

## Cómo publicar (redeploy)

1. GitHub > pestaña **Actions** > **build** > **Run workflow**.
2. `period`: mes en formato `AAAAMM` (por ejemplo `202612`). `demo`: sin marcar (marcado = web de ejemplo con perros ficticios, sin datos de Google).
3. Cuando termine *build*, aprobar *deploy* en **Review deployments** (solo la persona responsable).

Los tests se ejecutan solos en cada pull request (`test.yml`). Dependabot avisa cada semana de actualizaciones.

## Checklist de configuración

Hay que hacerlo una sola vez, antes de la primera publicación real:

- [ ] **Google Cloud**: crear un proyecto (gratis) y activar **Google Sheets API** y **Google Drive API**.
- [ ] **Cuenta de servicio**: en ese proyecto, crear una cuenta de servicio (sin roles) y descargar una **clave JSON**. Guardarla fuera del repositorio y no enviarla por correo ni chat.
- [ ] **Compartir con la cuenta de servicio**: compartir la hoja y las carpetas `pictures`, la del carrusel (hero) y `voluntarios` con el correo de la cuenta de servicio (`...@...iam.gserviceaccount.com`) como **Lector**. No usar "cualquier persona con el enlace": las carpetas deben quedar privadas.
- [ ] **Hoja**: tiene las columnas Nombre, Sexo, Tamaño, Raza, Año de llegada y Descripción (opcionales: Edad, Instagram). Si existía "Fecha de llegada", cambiarla por "Año de llegada".
- [ ] **Los 5 secretos** en GitHub > Settings > Secrets and variables > Actions > *New repository secret*:
  - `GOOGLE_SERVICE_ACCOUNT_KEY`: el contenido completo del JSON de la clave.
  - `GOOGLE_SHEET_ID`: el ID de la hoja (la parte de la URL entre `/d/` y `/edit`).
  - `GOOGLE_PICTURES_FOLDER_ID`: el ID de la carpeta `pictures` (la parte final de la URL de la carpeta).
  - `GOOGLE_HERO_FOLDER_ID`: el ID de la carpeta del carrusel.
  - `GOOGLE_VOLUNTEERS_FOLDER_ID`: el ID de la carpeta `voluntarios` (necesario aunque la cuadrícula de voluntarios esté desactivada).
- [ ] **GitHub Pages**: Settings > Pages > *Build and deployment* > Source: **GitHub Actions**.
- [ ] **Aprobación obligatoria**: Settings > Environments > `github-pages` > *Required reviewers*: añadir a la persona responsable. Así cada publicación espera su aprobación. (El entorno aparece después de la primera ejecución de `build`; si no existe aún, crearlo con ese nombre.)
- [ ] **Alertas de seguridad**: Settings > Code security > activar *Dependabot alerts*.
- [ ] **Contenido real** en `config/placeholders.json` (mientras tanto se ocultan): TikTok (`tiktok.url`), formulario de acogida (`forms.foster`), merchandising (enlaces del bloque `merch`), Bizum (`donations.bizum`), cuenta bancaria **de la asociación** (`donations.bank`: IBAN, beneficiario), logo (`logoPath`). Instagram ya está configurado.
- [ ] **Textos**: revisar `config/content.json` y pasar cada texto de `borrador` a `revisado`. Las respuestas sobre la ley PPP las revisa el refugio.
- [ ] **Primera prueba**: ejecutar `build` con `demo` marcado para ver la web de ejemplo; después, una ejecución real con el mes actual.

Los IDs y la clave solo van en los secretos de GitHub, nunca en archivos del repositorio.

## Para desarrolladores

Requisitos locales en [INSTALL.md](INSTALL.md) (Node.js 22.12 o superior; ffmpeg opcional).

```bash
npm ci
npm test             # todos los tests
npm run build:demo   # genera dist/ con los datos de ejemplo de demo/
PERIOD=202612 GOOGLE_SERVICE_ACCOUNT_KEY=... npm run build   # build real (normalmente solo en GitHub Actions)
```

Estructura: `src/` (generador), `src/client/` (JS y CSS del navegador), `config/` (textos y enlaces), `demo/` (datos ficticios), `tests/`, `.kiro/specs/` (especificación original, archivada: no hace falta leerla, ver `SPEC-SUMMARY.md`).
