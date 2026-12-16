# WitchReader 1.1.0

Lector local de Covenant Devs con interfaz WitchUI. Cada perfil de Android o del navegador tiene su propia biblioteca. No hay registro, sincronización, servidor de datos ni base de datos administrada por la aplicación. Las personas que compartan el mismo perfil verán los mismos libros.

## Uso

1. Elegí uno o varios PDF o EPUB sin DRM. La app copia los archivos a su almacenamiento privado. Identifica duplicados con SHA-256.
2. Tocá la portada para ver la ficha y leer. La barra inferior indica página y porcentaje de páginas alcanzadas. Tocá el número para saltar de página. Desplazate dentro de cada página y usá las flechas para cambiarla.
3. Seleccioná texto y pulsá **Guardar cita**. El cuaderno permite escribir y editar notas, borrar anotaciones y volver al pasaje. Sin texto seleccionable solo se admiten notas.
4. En **Ayuda**, exportá un JSON antes de borrar datos o cambiar de instalación. Incluye tus notas, citas y progreso en texto claro. Guardalo en un lugar privado. Conservá los originales aparte. En la nueva instalación cargá los mismos archivos y elegí **Restaurar copia**. Reemplaza anotaciones y progreso de los libros coincidentes.

## Android

Android 8 o posterior con Android System WebView actualizado y compatible con Chromium 110 o superior. No solicita permiso de Internet ni acceso general al almacenamiento. El selector del sistema admite archivos locales y proveedores que tengas instalados. Las copias se guardan en filesDir y el registro de lectura en localStorage. Borrar datos o desinstalar elimina ambos.

El APK entregado es de prueba. Una actualización requiere la misma firma. No se incluye ninguna clave privada. Conservá una firma propia estable para distribución. Antes de pasar del APK de prueba a una firma propia, exportá tu registro.

## Compilar

En GitHub, el flujo **WitchReader APK** se ejecuta al subir a main o desde Actions → Run workflow. Descargá el artefacto WitchReader. Cada ejecución sin secretos crea una firma de prueba distinta. Para mantener la firma, configurá los secretos WR_KEY_BASE64 (almacén JKS de una sola clave en base64) y WR_PASS (misma contraseña de almacén y clave). Nunca publiques el almacén en el repositorio.

En Linux con Node 24, JDK 21, zip y Android SDK (ANDROID_HOME con platforms/android-35 y build-tools/35.0.0), ejecutá `npm ci` y `npm run apk`. El script usa una firma de prueba reutilizable en ~/.android o acepta WR_KEY y WR_PASS. No hace falta Gradle.

## Computadora

Con Node 24, ejecutá `npm ci` y `npm run build`. Después usá `python -m http.server 8815 --bind 127.0.0.1 --directory dist` y abrí http://127.0.0.1:8815/WitchReader.html en Chrome o Edge. Usá siempre la misma dirección, puerto y perfil, fuera del modo incógnito. El navegador usa OPFS y localStorage. Abrir el HTML con doble clic puede bloquear el guardado. El servidor local solo entrega la interfaz.

## Alcance

- PDF con portada de primera página y capa de texto cuando existe. Sin OCR ni ingreso de contraseñas.
- EPUB de texto fluido con imágenes y formato básico. Páginas virtuales por bloques de alrededor de 1700 caracteres, independientes del tamaño de letra. La posición dentro del bloque se guarda como proporción de desplazamiento. El diseño fijo, los estilos originales complejos, SVG, notas enlazadas y fuentes incrustadas pueden perder fidelidad.
- Límite por archivo de 128 MiB. EPUB descomprimido hasta 256 MiB y 48 MiB por recurso. El rendimiento depende de la memoria del dispositivo. El registro tiene la cuota local del navegador. Guardá copias periódicas.
- Prueba web con Python, Playwright, Chromium y reportlab mediante `python smoke.py` después de compilar. Los documentos se generan en una carpeta temporal.

## Lectura y estudio en 1.1

- En Apariencia podés elegir Claro, Sepia o Nocturno. La selección se conserva en el perfil. Para ver mapas, láminas o fotos de PDF con sus colores reales elegí Originales. El modo nocturno de PDF invierte la luminosidad de la página y puede alterar las imágenes.
- En EPUB podés ajustar la tipografía y el interlineado. Los botones de aumento y reducción modifican el tamaño de letra o el zoom del PDF.
- La lupa o Ctrl+F busca en el texto disponible de todo el libro y devuelve una entrada por página. No analiza imágenes. El salto se realiza a la página y, si la secuencia coincide con la capa de texto, resalta la primera coincidencia.
- El señalador marca o desmarca la página. El cuaderno reúne marcadores, notas y citas. Su buscador filtra también por tipo.
- En lectura sin distracciones tocá a la derecha para avanzar, a la izquierda para retroceder y en el centro para mostrar los controles. Con teclado, usá espacio para avanzar en el texto y las flechas para cambiar de página.
