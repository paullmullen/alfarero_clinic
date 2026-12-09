# Notas de la versión

Las versiones con sufijos de letras son versiones candidatas que no se han implementado en producción. Las versiones sin sufijos de letras son las versiones de producción que incluyen los cambios de las versiones candidatas (si han sido aprobados).

## V4.0.0H

- Se agrega el envío de prueba del resumen breve diario por WhatsApp, con una gráfica de siete días y un mensaje opcional de la dirección.
- Se pueden gestionar los números de WhatsApp y las suscripciones al resumen breve diario en Usuarios y acceso.

## V4.0.0G

- Se agregan controles para archivar y restaurar identidades inactivas de escáneres en Administración sin borrar sus registros. Un nuevo reporte devuelve automáticamente la identidad a la lista activa.

## V4.0.0F

- Se agrega a la configuración de ubicaciones en Administración una prueba de conexión TCP que verifica el puerto de la impresora térmica sin imprimir.

## V4.0.0E

- Se consolidan los datos de identidad y la comparación de versiones del escáner en la tabla de estado de Administración y se elimina la ventana duplicada.

## V4.0.0D

- Se añade la versión de software de producción reportada por cada escáner al estado de Administración y se compara con la última versión aprobada.

## V4.0.0C

- Se añadieron las direcciones IP locales de los escáneres a la tabla de Administración y una ventana “Mostrar identidad” con la última ubicación, sala, estación, equipo, dirección IP y hora de contacto con la nube reportadas por cada escáner.

## V4.0.0B

- Se añadió una página de estado de escáneres en Administración con bandas de contacto verde, marrón y negro según el intervalo de sondeo.
- Se restringió la lectura de los registros al personal de Administración y se incluyeron instrucciones de sondeo en la respuesta al escaneo para mantener los reportes periódicos a la nube.
- Se mejoraron el espaciado y la distinción visual de las opciones de navegación de Administración.

## V4.0.0A

- Se reorganizó Administración en páginas dedicadas con navegación común.
- Se incorporó un editor para configurar los datos generales, la impresión de tickets y los ajustes de atención de una ubicación a la vez.
- Se agrupó la configuración de códigos QR de escáneres por ubicación y estación del plan de atención. Los permisos de usuario ahora se editan mediante casillas de verificación.

## V3.0.6

- Se añadió la sección Observadores en Usuarios y acceso. Los administradores pueden agregar o quitar direcciones de correo para los informes diarios y semanales sin conceder acceso a la aplicación ni exigir registro.

## V3.0.5

- Se corrigio problema de formato de pagina para cargar citas
- Se añadío nuevo tipo de observaciones operativas: Cambio de hora

## V3.0.4

- se mató unos problemas con las gráficas en la página de estadisticas y en el email diaro.

## V3.0.2

- Se añadió la posibilidad de seleccionar cuales estaciones deben figurar en el plan de atención para que se imprima automáticamente un ticket al realizar el registro.

## V3.0.1

- Sin impresión ahora es una opción en admin - ubicaciones

## V3.0.0

- Implementación de las nuevas características de scanners
- Implementación de "organization" como parte de los datos del paciente

## V2.4.4

- Editor de "Tipo de Visita" implementado

## v2.4.3

- Nombre del responsable está requirido para niños.

## v2.4.2 (incluye cambios de v2.4.1)

- Mejora de manejo de flujo de paciente.

## v2.4.0

- Caracteristica de citas implementadas.

## v2.3.0

- Nueva pantalla de sala de espera
- Gestión de inventario
- Ciberseguridad mejorada

## V2.2.0

- Nueva función multiubicación
- Seguimiento de pacientes nuevos/repetidos mediante el número de identificación nacional
- Se añadieron notas de la versión al menú lateral
