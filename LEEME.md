# Recalcula v3 — PWA instalable

Carpeta autónoma: no necesita compilarse ni conexión (tras la primera carga).
Los datos viven en `localStorage` del navegador del teléfono. Haz respaldos
desde Ajustes ⚙ → «Exportar respaldo» (guarda el .json donde quieras).

## Publicar en GitHub Pages (una sola vez, ~5 min)

1. Crea una cuenta/entra en github.com y crea un repositorio nuevo, p. ej.
   `recalcula` (público).
2. Sube TODOS los archivos de esta carpeta al repositorio
   (Add file → Upload files → arrastra todo → Commit).
3. En el repo: Settings → Pages → Source: «Deploy from a branch» →
   Branch: `main`, carpeta `/ (root)` → Save.
4. Espera 1–2 min. Tu app queda en:
   `https://TU-USUARIO.github.io/recalcula/`

## Instalarla en tu Android

1. Abre esa URL en Chrome del teléfono.
2. Menú ⋮ → «Instalar aplicación» (o «Añadir a pantalla de inicio»).
3. Se abre a pantalla completa, con ícono propio, y funciona sin señal.

## Probarla en la PC antes de publicar (opcional)

El service worker exige un servidor (no funciona abriendo el archivo
directo). En esta carpeta: `python -m http.server 8080` y abre
`http://localhost:8080`.

## Actualizar la app más adelante

Reemplaza los archivos en el repo y sube el número de versión en `sw.js`
(`recalcula-v3.0.0` → `v3.0.1`) para que los teléfonos descarguen lo nuevo.

## Qué trae la v3 (respecto a v2)

- Citas con hora fija de primera clase: duración real SIN factor de
  corrección, traslado ida/vuelta, la hora viaja con la tarea entre agenda
  y día, aviso de choques de horario, y descuentan del tope planificable.
- Tope de holgura sana también al añadir tareas a media jornada.
- Replantear a cualquier fecha (o «Algún día») desde el horario, no solo
  al cierre. Editar cualquier tarea con el lápiz.
- Rescate de pendientes de hasta 7 días atrás.
- El cierre también resuelve lo agendado para hoy que no entró al horario.
- Las citas no contaminan la calibración (una cita dura lo que dura).
- Exportar / importar respaldo JSON en Ajustes.
