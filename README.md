# WitchReader

Leé tus PDF y EPUB en Android y Windows. Retomá cada libro donde lo dejaste, guardá citas por color y reuní tus apuntes en un solo cuaderno.

**[Descargar para Android](https://github.com/TC-KANE/witchreader/releases/latest/download/WitchReader.apk)** · **[Descargar para Windows x64](https://github.com/TC-KANE/witchreader/releases/latest/download/WitchReader.exe)**

[Ver todas las versiones](https://github.com/TC-KANE/witchreader/releases)

## Novedades de 1.7.3 · Mi perfil

- Perfil local con avatar horizontal, actividad privada, edición en una pantalla propia y metas, actividad semanal, calendario y resumen anual organizados en tarjetas adaptables.
- Todos los enlaces y QR nuevos llevan a Releases de este repositorio. La publicación de Android y Windows usa el mismo repositorio.
- Conserva el certificado de distribución, los permisos y los datos existentes.

## Novedades de 1.7.2 · Menús WitchUI 4

- Ajustes, biblioteca, cuaderno, ficha y búsqueda con cabecera fija, botones compactos de 44 px y contenido desplazable. En teléfonos, las pantallas extensas ocupan todo el espacio; las confirmaciones siguen siendo diálogos.
- Ajustes agrupados por aspecto de página, tipografía y herramientas, con una vista previa para los cuatro temas. Menú del dispositivo con perfil horizontal, privacidad, personalización y copias.
- Navegación de regreso desde submenús y tecla Escape o botón de Android; se conserva la lectura. El importador y los filtros tienen acciones de selección y confirmación más claras.
- Transiciones breves y respeto de la preferencia de movimiento reducido. Se mantiene la biblioteca, el esquema de datos y el certificado de distribución.

## Novedades de 1.7.1 · WitchUI 4

- Cabecera alineada con el buscador y el ancho de la biblioteca. Ajustes y Ayuda tienen controles táctiles uniformes; Organizar y Agregar ocupan únicamente el espacio que necesitan. Los títulos y filtros se adaptan al ancho disponible.
- Conserva el certificado de Android de 1.7.0 y permite actualizar sin reinstalar si ya usás esa versión.

## Novedades de 1.7.0 · WitchUI 4

- Identidad **Powered By The Covenant · WitchUI 4**, tipografías Lora y Montserrat y la misma paleta base de WitchManga.
- Navegación lateral fija en ventanas amplias y menú inferior táctil en pantallas pequeñas. Temas nocturno, claro, sepia y AMOLED, con los colores de acento conservados por perfil.
- Transiciones cortas de apertura, cierre, menús y controles; respeta la preferencia del sistema para reducir movimiento. El visor conserva su tamaño, posición y gesto de cambio de página.
- Widgets de Android adaptados a la paleta nueva. Se mantiene el identificador de la app y el formato de notas, libros y progreso.

### Android: migración única a la firma definitiva

La 1.7.0 utiliza un nuevo certificado permanente de The Covenant. Si tenés la 1.6.3 o una versión anterior, Android no permitirá instalarla sobre aquella versión.

1. En la versión anterior, conservá los archivos originales de tus libros y entrá en **Ayuda → Exportar anotaciones y progreso**. Repetí el respaldo en cada perfil. Guardá y verificá los JSON fuera de la app, por ejemplo en Descargas o una copia externa. Las copias automáticas locales se borran al desinstalar.
2. Solo después de verificar los respaldos y tus libros originales, desinstalá la versión antigua e instalá 1.7.0.
3. Importá los mismos archivos de libros, recreá los perfiles necesarios y usá **Ayuda → Restaurar copia** en cada perfil. Las imágenes de perfil y portadas personalizadas no se incluyen en el respaldo JSON.
4. A partir de 1.7.0, las siguientes APK de distribución utilizarán el mismo certificado y podrán actualizarse sin desinstalar.

Huella SHA-256 del nuevo certificado Android: `5f7f5469932067ceeffdb99a47b16d8ed2d6ee1ba13e8d704c288b519de77ed6`. El archivo de firma privado no pertenece al repositorio.


## Añadir archivos en la versión 1.3.0

Tocá **Añadir archivos** o **Agregar** para buscar PDF y EPUB. Filtrá por nombre, carpeta o formato y marcá los que quieras importar. **Marcar lista** selecciona todos los resultados del filtro actual, incluso los que aparecen al pulsar **Mostrar más**. El contador incluye las selecciones de otros filtros. Podés detener la búsqueda y usar los resultados encontrados.

En Android, la búsqueda automática requiere permiso para leer el almacenamiento compartido. Desde Android 11, el permiso de acceso a todos los archivos también permite escribir. Si preferís evitarlo, usá **Elegir archivos**. En Windows se revisan las unidades locales y extraíbles. Se omiten carpetas ocultas, protegidas o del sistema. Los originales quedan intactos. La lista se descarta al cerrar la ventana.

El límite es de 128 MB por archivo. WitchReader comprueba el contenido al importar y conserva el avance y las notas de archivos idénticos.

## Tu biblioteca

- **Biblioteca** reúne todos tus archivos. Tocá una portada para leer o mantenela presionada para consultar los datos del libro. En la computadora también podés usar el clic derecho.
- **En lectura** muestra los libros que empezaste y tu porcentaje de avance.
- **Terminados** guarda los libros cuando avanzás hasta la última página. Desde la ficha también podés marcarlos como terminados o devolverlos a En lectura.
- **Estudio** reúne manuales, apuntes y otros materiales. La clasificación usa el nombre, los datos del documento y una muestra de texto en tu dispositivo. Si se equivoca, corregila desde la ficha. También podés agregar archivos directamente desde Estudio.

## Durante la lectura

En la versión 1.6.1 para PC, **Libro abierto** muestra dos páginas consecutivas en ventanas amplias. Las flechas pasan de a dos. Hacé clic en la página que quieras usar para una nota o un marcador. Para ver una sola, elegí **Ajustes de lectura → Una página**. En ventanas angostas, la lectura se adapta automáticamente.

Deslizá el dedo hacia los lados para cambiar de página. Un toque oculta o muestra los controles. En la computadora también podés usar las flechas. Desde la rueda de ajustes podés cambiar el tamaño y elegir un fondo claro, sepia o nocturno.

Al seleccionar texto, tocá **Guardar** para crear una cita o **Consultar** para buscarlo en el diccionario de la RAE. Elegí verde para prioridad baja, amarillo para media, rojo para alta o tu propio color. Encontrá tus citas, marcadores y notas en el cuaderno de cada libro.

## Tus archivos

WitchReader funciona sin cuenta y sin conexión. Cada dispositivo guarda su propia biblioteca. Para cambiar de equipo, conservá tus libros originales y exportá las anotaciones desde Ayuda. En el otro dispositivo, abrí los mismos archivos y restaurá la copia.

**Android** requiere Android 8 o posterior con Android System WebView actualizado. **Windows** requiere Windows 10 u 11 de 64 bits y [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/). El ejecutable es portátil y no tiene firma de editor de Windows. Los archivos con protección DRM no son compatibles.

[Contacto](mailto:contacto@covenantdevs.com) · Powered By The Covenant · WitchUI 4

## Mi perfil y sagas

La quinta pestaña muestra el tiempo de hoy, de la semana desde el lunes y del año, junto a los libros terminados fuera de Estudio. El tiempo se registra desde esta versión y se pausa al ocultar la app o después de cinco minutos de inactividad.

Mantené presionada una portada o hacé clic derecho para agregarla a Favoritos o editar la saga. En la biblioteca tocá **Todos** para elegir EPUB, PDF o una saga por orden de lectura. Las sagas solo aparecen cuando hay libros asociados. En nuevas importaciones se consultan los metadatos EPUB 3 y Calibre, además de nombres como «Saga · Tomo 2». Podés editar la saga y el orden en la ficha. El respaldo JSON incluye estas preferencias y las estadísticas. Para restaurarlo, importá primero los mismos libros.

Para ver únicamente favoritos, tocá el corazón junto al buscador y al formato. Podés combinarlo con un formato o una saga. Volvé a tocarlo para ver todos los libros de la selección.

## Novedades de 1.6.0

- En **Organizar biblioteca** elegí lista o cuadrícula, cambiá el orden, agrupá sagas y consultá pendientes. Desde la ficha podés editar datos y portada. Al terminar un tomo se sugiere el siguiente disponible.
- Además de PDF y EPUB podés importar TXT, FB2 y texto de MOBI clásico 6/7 sin DRM, sin comprimir o con PalmDOC. No se admite KF8. Los formatos de texto tienen un límite de 16 MB.
- En los ajustes del lector encontrás OpenDyslexic, AMOLED, márgenes, brillo, temporizador y lectura de la página con voces locales. El cálculo del tiempo restante necesita actividad previa. En Android también podés configurar giro y teclas de volumen.
- En **Herramientas de estudio** podés crear tarjetas y repasarlas, exportar apuntes a Word o Markdown y reconocer texto en español sin conexión. Revisá el resultado del OCR. Los dibujos se guardan como una capa propia, sin cambiar el PDF original. En ventanas amplias de PC podés consultar otro documento y usar la impresión a PDF del sistema cuando esté disponible. La consulta opcional de una palabra abre la RAE en el navegador.

## Perfiles, copias y WitchLink

En Ajustes → **Perfiles, copias y WitchLink** podés cambiar el color de acento, consultar la última versión en GitHub o crear otro perfil. La biblioteca previa permanece en Principal. El PIN es un bloqueo de pantalla del perfil. No cifra el almacenamiento. El desbloqueo del sistema depende de Android. El widget permite retomar la última lectura compatible. Usá Ctrl + K para buscar y Ctrl + coma para ajustes.

Se guardan hasta siete copias diarias locales de datos de lectura mientras usás la app. La desinstalación borra esas copias. Los archivos de libros e imágenes no se transfieren. Importá los mismos libros en el otro equipo antes de combinar.

WitchLink permite llevar los avances, las notas y los favoritos en un archivo cifrado. Conservá la clave por separado. Podés leer un QR desde una foto. En equipos compatibles podés intercambiar copias manualmente mediante una carpeta compartida. El enlace directo por Wi-Fi es experimental, necesita WebRTC y permiso de red. Verificá que los códigos coincidan en ambos dispositivos antes de enviar datos. Si la red impide la conexión, usá el archivo cifrado.

En **Mi perfil** elegí una foto y revisá el recorte cuadrado antes de guardar. **Mi año de lectura** genera una imagen con estadísticas y un QR de descarga para Android. Podés compartirla con el enlace a la APK. El resumen omite tu nombre, tu foto y los títulos que leíste.

## 1.7.4 · Iconos WitchUI 4

Iconos unificados de Android y Windows: fondo grafito, escala óptica coherente, misma paleta y área segura adaptativa. Se conservan los identificadores de aplicación y el almacenamiento existente.
