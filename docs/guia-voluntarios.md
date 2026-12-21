# Guía para voluntarios

Esta guía explica cómo actualizar la web de PPP Sense Sostre sin saber programar.

La web se crea sola a partir de tres cosas:

1. **La hoja de Google** con los datos de los perros.
2. **Las carpetas de Google Drive** con las fotos y los vídeos.
3. **Los textos y enlaces** guardados en este repositorio (`config/`).

Cuando todo está listo, alguien con acceso a GitHub pulsa un botón y la web se vuelve a publicar.

## Regla de oro: la privacidad

- **Solo fotos donde no se pueda identificar a personas.** Nada de caras de voluntarios, adoptantes o visitantes, ni matrículas, ni nombres en ropa o carteles. Si sale alguien, recorta la foto o elige otra.
- Revisa la carpeta de cada perro antes de publicar.
- No escribas en la hoja datos personales (teléfonos, direcciones, nombres de adoptantes).
- La web borra sola los datos ocultos de las fotos y los vídeos (fecha, ubicación GPS, modelo del móvil).

## 1. La hoja de Google (los perros)

Una fila por perro. La primera fila son los títulos de las columnas; el orden de las columnas no importa, pero el título tiene que ser exactamente este:

| Columna | Obligatoria | Qué poner | Ejemplo |
|---|---|---|---|
| Nombre | sí | Nombre del perro | Roïbos |
| Sexo | sí | `macho` o `hembra` | macho |
| Tamaño | sí | Texto libre | Grande |
| Raza | sí | Texto libre | American Staffordshire Terrier |
| Año de llegada | sí | Año con 4 cifras (desde 1990 hasta el año actual) | 2021 |
| Descripción | sí | Una o dos frases | Le encanta jugar con la pelota |
| Edad | no | Años, número entero | 5 |
| Instagram | no | Enlace a una publicación de Instagram. Ahora mismo no se muestra (incrustar Instagram pondría cookies de Meta) | https://www.instagram.com/p/... |

- Si falta una columna obligatoria, o un año o un sexo no es válido, la publicación se para y dice qué filas hay que corregir. No se publica nada a medias.
- Para quitar un perro de la web (por ejemplo, porque ya ha sido adoptado), borra su fila.

## 2. Las carpetas de Drive (fotos y vídeos)

### Fotos de cada perro: carpeta `pictures`

- Una carpeta por perro, con el nombre `AAAAMM_nombre`: año y mes, guion bajo y el nombre del perro. Ejemplo: `202612_roïbos`.
- El nombre tiene que coincidir con la hoja (no importan mayúsculas ni acentos: `202612_Roibos` también vale para "Roïbos").
- Puedes crear una carpeta nueva cada mes con fotos nuevas. La web usa **la carpeta más reciente de cada perro** (hasta el mes que se publica). Los perros sin carpeta nueva siguen mostrando sus fotos anteriores.
- Una carpeta con otro tipo de nombre (por ejemplo `fotos varias`) se ignora y aparece un aviso.

### Portada: carpeta del carrusel (hero)

- Fotos grandes para la página de inicio. Solo fotos (jpg, png, webp). Recuerda la regla de oro.

### Carpeta `voluntarios`

- La página "Las personas" muestra las fotos de esta carpeta (hay consentimiento por escrito de los voluntarios). Solo se muestra un nombre si el archivo se llama como la persona (por ejemplo `Marta.jpg` o `Marta_y_Pau.jpg`); los archivos tipo `IMG_0815.jpeg` se publican sin nombre. Sube solo fotos de voluntarios que hayan dado su consentimiento.

### Formatos que funcionan

- Fotos: **jpg, png, webp**.
- Vídeos: **mp4, webm**. Mejor cortos (menos de 20 MB). Los de más de 50 MB dan aviso y los de más de 100 MB no se publican.
- **iPhone:** los vídeos MOV se convierten solos a MP4 (720p) al publicar. Las fotos HEIC no se publican: cambia en el iPhone *Ajustes > Cámara > Formatos > "Más compatible"*, o exporta la foto como JPEG.

## 3. Textos y enlaces de la web

Se editan directamente en GitHub (botón del lápiz al abrir el archivo, y luego "Commit changes").

- **Textos** de cada página: `config/content.json`. Cada texto tiene esta forma:
  `{ "text": "el texto que se ve", "status": "borrador" }`.
  Cuando un texto esté revisado, cambia `"borrador"` por `"revisado"`. El resumen de cada publicación dice cuántos textos siguen en borrador (es un aviso, no un error).
- **Enlaces y datos**: `config/placeholders.json` (Instagram, TikTok, formularios, lista de Amazon, Bizum, cuenta bancaria, merchandising, logo).
  - Mientras un valor contenga la palabra `PLACEHOLDER` o `placeholder`, **la web no lo muestra** (por ejemplo, el botón de TikTok o los datos del Bizum). Al poner el valor real, aparece solo.
  - El repositorio es público: pon solo datos públicos **de la asociación** (nunca un teléfono o una cuenta personal).
- Las preguntas frecuentes sobre la ley de perros PPP deben revisarlas personas del refugio antes de publicar, porque la ley cambia.

## 4. Publicar la web

1. En GitHub, abre la pestaña **Actions**.
2. A la izquierda, elige **build**.
3. Pulsa **Run workflow** y rellena:
   - **period**: el mes en formato `AAAAMM`, por ejemplo `202612`.
   - **demo**: déjalo sin marcar. (Márcalo solo para ver la web con perros de ejemplo, sin datos reales.)
4. Pulsa el botón verde **Run workflow**.
5. Cuando termine el paso *build*, el paso *deploy* espera la aprobación de la persona responsable: tiene que pulsar **Review deployments > Approve and deploy**. Así nada se publica sin su visto bueno.
6. Al terminar, la web está en `https://lolivat.github.io/web_pppsensesostre/`.

### Leer los avisos

Abre la ejecución en Actions: el **resumen** muestra cuántos perros, fotos y vídeos se han publicado y la lista de avisos.

| Aviso | Qué hacer |
|---|---|
| HEIC no soportado | Exporta la foto como JPEG o usa "Más compatible" en el iPhone |
| Video "..." excluded: the MOV could not be converted to MP4 | Exporta el vídeo como MP4 y súbelo otra vez |
| Folder "..." ignored: the name does not match YYYYMM_nombre | Renombra la carpeta como `AAAAMM_nombre` |
| Folder "..." matches no dog in the Sheet | Revisa que el nombre de la carpeta y el de la hoja coincidan |
| Dog "..." has no photos | Ese perro sale con una imagen genérica: añade una carpeta con fotos |
| Video "..." excluded: its metadata could not be removed | Prueba a exportar el vídeo otra vez como MP4 |
| Textos en borrador | Revisa los textos de `config/content.json` |

Si la publicación falla (cruz roja), el mensaje del paso *build* explica el motivo, por ejemplo qué filas de la hoja hay que corregir. La web anterior sigue publicada mientras tanto.
