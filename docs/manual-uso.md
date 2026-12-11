# Manual básico de uso — OrthoPro Lab

Este manual explica, paso a paso, cómo usar el panel del laboratorio, el portal de clínicas y el asistente de WhatsApp. No necesitas conocimientos técnicos.

Las marcas **[POR CONFIRMAR]** señalan datos que aún deben validarse con el equipo antes de entregar este manual.

## Contenido

1. [Panel administrativo (laboratorio)](#1-panel-administrativo-laboratorio)
2. [Portal de clientes (clínicas)](#2-portal-de-clientes-clínicas)
3. [Asistente de WhatsApp](#3-asistente-de-whatsapp)
4. [Qué hacer si algo falla](#4-qué-hacer-si-algo-falla)

---

## 1. Panel administrativo (laboratorio)

Solo entran las cuentas con rol **Administrador**. Si usas una cuenta de clínica aquí, el sistema te pedirá usar el portal de clientes.

El menú tiene estas secciones: **Órdenes**, **Cuentas de cobro**, **Clínicas**, **Catálogo**, **Usuarios y permisos** y **Gestión web / CMS**.

### 1.1 Iniciar sesión

1. Abre la dirección del panel administrativo. **[POR CONFIRMAR: dirección web definitiva]**
2. Escribe tu **correo electrónico** y tu **contraseña**.
3. Pulsa **Ingresar**.

Si te equivocas varias veces seguidas, el sistema te bloquea un rato y muestra una cuenta regresiva. Espera a que termine y vuelve a intentar. **[POR CONFIRMAR: número de intentos y minutos de bloqueo]**

Para cerrar sesión, usa el botón de salir del panel.

### 1.2 Crear una orden

1. Entra a **Órdenes** y pulsa **Nueva orden**.
2. En **Doctor**, elige el doctor de la lista.
3. En **Paciente**, escribe la **cédula**.
   - Si el paciente ya existe, aparece "Paciente existente" y el nombre se llena solo.
   - Si no existe, aparece "Paciente nuevo — se creará al guardar". Escribe su nombre completo.
4. En **Clase de trabajo**, escribe el trabajo. Mientras escribes, el sistema sugiere servicios del catálogo. Elige una sugerencia o escribe el texto libre.
   - Para pedir **varias clases de trabajo** en la misma orden, sepáralas con punto y coma (`;`). Se crea un trabajo por cada una.
   - Ejemplo: `Corona de zirconia; Carilla de porcelana`
   - Los precios del catálogo se aplican al crear la orden.
   - Si el catálogo no carga, puedes escribir la clase de trabajo libremente.
5. Indica la **Cantidad** (de 1 a 99).
6. Marca los **dientes** a trabajar:
   - En computador, toca los dientes en el **odontograma** (el dibujo de las dos arcadas). Toca de nuevo para quitarlos.
   - En celular, aparece además una **cuadrícula numerada**: toca un número para elegir el diente.
   - Debajo ves un resumen con el número y el nombre del diente.
7. Escribe el **Color de diente** (por ejemplo, `A2`). Es obligatorio.
8. En **Opciones**, escribe la **Fecha de entrega** si la hay y marca **Marcar como urgente** si aplica.
9. Pulsa **Crear orden**.

Si falta algún dato, el sistema muestra un aviso "Revisa los campos marcados" con la lista de lo que falta.

### 1.3 Editar o cancelar una orden

1. En **Órdenes**, abre la orden.
2. **Editar orden**: solo aparece mientras la orden está en estado **Creada**. Después de ese estado ya no se puede editar.
3. **Cancelar orden**: aparece mientras la orden no esté Cancelada ni Terminada. El sistema pide observaciones (opcionales). **Cancelar es definitivo**: la orden no vuelve a otro estado.

### 1.4 Cambiar el estado de una orden

Los estados son: **Creada**, **Recibida**, **En proceso**, **En entrega**, **Devuelta**, **Terminada** y **Cancelada**.

Desde el detalle de la orden:

1. En **Cambiar estado**, elige el **Nuevo estado**.
2. Escribe una observación si quieres (opcional).
3. Pulsa **Confirmar cambio**.

Desde la lista de órdenes también puedes cambiar el estado con el selector de cada fila.

Reglas importantes:

- **Terminada** y **Cancelada** son **definitivas**. Una orden en esos estados muestra el aviso "Estado definitivo" y ya no se puede cambiar.
- No se puede cancelar desde el selector de estado: para cancelar usa el botón **Cancelar orden**.
- El detalle muestra el **Historial de estados** de la orden.
- La lista abre en **Activas**. Puedes filtrar por **Terminadas**, **Canceladas** o **Solo urgentes**, y buscar por número, doctor o paciente.
- La lista se actualiza sola cuando una clínica crea o cambia una orden.

### 1.5 Clínicas

**Crear una clínica**

1. Entra a **Clínicas** y pulsa **Registrar clínica**.
2. Escribe el **nombre**, la **dirección** y el **correo** de la clínica.
3. Escribe los datos del **administrador de la clínica**: nombres, apellidos y cédula (solo dígitos, de 5 a 12).
4. Pulsa **Registrar clínica**.

El correo de la clínica también será el usuario de acceso de su administrador. El sistema crea la cuenta y le envía la contraseña por correo.

**Agregar doctores**

1. Abre la clínica.
2. En la sección **Doctores**, completa **nombres**, **apellidos** y **correo** (el correo es opcional) y agrégalo.

**Editar** una clínica: usa el botón **Editar** en su detalle.

**Eliminar una clínica**

1. Abre la clínica y pulsa **Eliminar**.
2. Confirma.

Solo se puede eliminar si **no tiene doctores** y **no tiene cuentas de cobro**. Si las tiene, el sistema avisa "No se puede eliminar la clínica porque tiene doctores asociados" (o "…cuentas de cobro asociadas"). La acción no se puede deshacer.

### 1.6 Usuarios y permisos

En **Usuarios y permisos** ves todas las cuentas, con su rol y estado (activo o inactivo). Puedes buscar por nombre o correo y filtrar por **Activos** o **Inactivos**.

**Crear un usuario**

1. Pulsa **Nuevo usuario**.
2. Completa nombres, apellidos, correo y cédula (solo dígitos, de 5 a 12).
3. Elige el rol: **Administrador** o **Administrador de clínica**. Si eliges el segundo, elige también la clínica.
4. Guarda. El sistema genera una contraseña automática y la envía al correo del usuario.

**Otras acciones** (en el detalle del usuario)

- **Editar**: cambia nombres, apellidos, correo o clínica.
- **Desactivar / Activar**: impide o permite que la persona entre.
- **Regenerar credenciales**: crea una contraseña nueva y la envía al correo. La anterior deja de servir. Ver [sección 4](#4-qué-hacer-si-algo-falla).

Al final de la pantalla hay una tabla de **Permisos por rol**, solo de lectura. Algunas filas dicen "Por definir con el cliente"; son reglas pendientes de acordar.

### 1.7 Catálogo de servicios

En **Catálogo** ves los servicios del laboratorio con imagen, descripción, precio en pesos (COP) y estado.

**Crear un servicio**

1. Pulsa **Nuevo servicio**.
2. Escribe el **Nombre** y el **Precio (COP)** (obligatorios). La **Descripción** es opcional.
3. Si quieres, sube una **imagen** (JPEG, PNG o WebP, máximo 5 MB). Si la imagen falla, el servicio no se crea.
4. Pulsa **Crear servicio**.

**Editar, desactivar o eliminar**

- Abre el servicio y pulsa **Guardar cambios** tras editar.
- **Desactivar / Activar**: un servicio inactivo deja de ofrecerse.
- **Eliminar**: si el servicio tiene órdenes asociadas, solo se desactiva.
- **Vista previa del PDF**: muestra el catálogo de precios en PDF.

Los cambios del catálogo se reflejan en el sitio público.

### 1.8 Contenido de la web (CMS)

En **Gestión web / CMS** editas los textos y las imágenes del sitio público.

1. Entra a **Gestión web / CMS**.
2. Busca el bloque que quieres cambiar. Están agrupados por página: **Landing**, **Nosotros**, **Pagos** y **Catálogo**.
3. Cambia el texto o elige una imagen de la lista disponible.
4. Pulsa **Guardar cambios**.

Los cambios se publican al guardar. Si dejas un campo vacío, el sitio usa su texto original.

### 1.9 Cuentas de cobro

En **Cuentas de cobro** ves las cuentas de cada clínica. Los estados son: **Sin emitir**, **Emitida**, **Pago parcial**, **Pagada** y **Anulada**. Puedes filtrar por estado y buscar por número o doctor.

**Crear una cuenta**

1. Pulsa **Nueva cuenta**.
2. Elige la **clínica**.
3. Si quieres, escribe la **fecha de vencimiento** y unas **observaciones** (notas internas).
4. Pulsa **Crear cuenta de cobro**.

**Armar la cuenta**

1. Abre la cuenta. Mientras no esté pagada del todo, aparece **Agregar órdenes**.
2. Marca las órdenes que quieres incluir (hay una casilla para marcar todas). Una orden que ya está en otra cuenta activa no aparece.
3. Escribe el valor de cada orden y agrégalas.

**Generar el PDF y enviarla**

1. En **Enviar por email**, pulsa **Generar PDF**. Si la cuenta estaba **Sin emitir**, al generar el PDF queda **Emitida**. Para emitirla, el total debe ser mayor que cero.
2. Pulsa **Enviar por email**. Se envía al correo de la clínica. Si quieres otro destino, marca **Enviar a otra dirección** y escribe el correo.
3. Si cambias la cuenta, pulsa **Regenerar PDF**.

**Registrar un pago**

1. En una cuenta emitida, usa **Registrar pago**.
2. Escribe el **monto** y la **fecha del pago**, y elige el **método** (efectivo, transferencia, cheque u otro).
3. Si quieres, escribe una referencia y notas.
4. Pulsa **Registrar pago**. La cuenta pasa a **Pago parcial** o **Pagada** según el total.

Para corregir un pago, usa **Anular** junto a ese pago en la lista de pagos.

Cuando la clínica sube un comprobante de pago, aparece en esa lista de pagos y ahí puedes abrir el comprobante.

### 1.10 Instalar el panel como app en el celular

El panel se puede instalar como una aplicación, sin pasar por una tienda.

1. Abre el panel en el navegador del celular. Debes estar en una dirección segura (https). **[POR CONFIRMAR: dirección definitiva]**
2. Abre el menú del navegador.
3. Elige **Instalar aplicación** o **Agregar a pantalla de inicio** (el nombre exacto depende del navegador y del teléfono).
4. Confirma. Aparece el ícono "OrthoProLab Admin".

Al abrirla, la app inicia directamente en **Órdenes**. Sin internet, la app muestra una pantalla de "sin conexión": necesita internet para trabajar.

---

## 2. Portal de clientes (clínicas)

El portal es para las clínicas. Entra con la cuenta que el laboratorio creó para tu clínica (rol **Administrador de clínica**).

El menú tiene: **Inicio**, **Mis doctores**, **Pacientes**, **Órdenes** y **Cuentas de cobro**.

### 2.1 Iniciar sesión

1. Abre la dirección del portal de clientes. **[POR CONFIRMAR: dirección web definitiva]**
2. Escribe tu **correo** y tu **contraseña**.
3. Pulsa **Ingresar**.

Si olvidaste la contraseña, usa **¿Olvidaste tu contraseña?** (ver [sección 4](#4-qué-hacer-si-algo-falla)). Con una cuenta de administrador del laboratorio, el portal te indicará usar el panel de administración.

### 2.2 Ver tus órdenes y su estado

1. Entra a **Órdenes**. La lista abre en **Activas**.
2. Usa el filtro **Estado** (Activas, Terminadas, Canceladas) o la búsqueda por número, doctor o paciente.
3. Abre una orden para ver el detalle: trabajos, dientes, total, y el **Historial de estados**.

El estado se actualiza **en tiempo real**: cuando el laboratorio cambia una orden, tu lista se refresca sola.

### 2.3 Crear una orden

1. En **Órdenes**, pulsa **Nueva orden**.
2. Elige el **Doctor** y el paciente (escribe su cédula; si es nuevo, escribe su nombre).
3. Agrega las **clases de trabajo**: escribe el nombre (por ejemplo, "Corona de zirconia"), la cantidad y los dientes. Puedes agregar varias.
4. Escribe la **Fecha de entrega** si la hay y marca **Orden urgente** si aplica.
5. Pulsa **Crear orden**.

### 2.4 Editar, cancelar, confirmar o devolver una orden

- **Editar orden**: solo mientras está en estado **Creada**.
- **Cancelar orden**: mientras no esté Cancelada ni Terminada. Es definitivo.
- Cuando la orden llega a **En entrega**, aparecen dos opciones:
  - **Confirmar satisfacción**: si el trabajo quedó bien. La orden pasa a **Terminada**.
  - **Devolver para corrección**: si hay un problema. Escribe el **motivo** (obligatorio).

### 2.5 Pacientes

1. Entra a **Pacientes**. Puedes buscar por nombre.
2. Pulsa **Nuevo paciente** para registrar uno con su **cédula** y **nombre completo**.
3. Abre un paciente para corregir su **nombre**.

### 2.6 Doctores

1. Entra a **Mis doctores** para ver los doctores de tu clínica.
2. Pulsa **Nuevo doctor**, completa sus datos (nombres, apellidos y correo) y pulsa **Registrar doctor**.
3. Abre un doctor para **editarlo** o **Desactivarlo**. Un doctor inactivo no se puede asignar a órdenes nuevas; sus trabajos anteriores no cambian.

### 2.7 Cuentas de cobro

1. Entra a **Cuentas de cobro**. Solo ves las cuentas ya emitidas por el laboratorio.
2. Filtra por estado o busca por número.
3. Abre una cuenta para ver el total, las fechas, el PDF (**Ver cuenta de cobro (PDF)**), los **Métodos bancarios** y los **Pagos registrados**.

**Informar un pago**

1. En la cuenta, en **Registrar pago**, escribe el **monto**, la **fecha** y la **referencia** de la transacción.
2. Sube el **comprobante** (PDF o imagen, máximo 5 MB).
3. Guarda. Los administradores del laboratorio reciben un aviso por correo.

Si la cuenta ya no admite pagos, el portal lo indica.

### 2.8 Instalar el portal como app en el celular

Es igual que en el panel administrativo:

1. Abre el portal en el navegador del celular.
2. Abre el menú del navegador.
3. Elige **Instalar aplicación** o **Agregar a pantalla de inicio**.
4. Confirma. La app abre en **Inicio**.

### 2.9 Vincular tu número de WhatsApp

En **Inicio** hay un bloque **Usar el bot de WhatsApp**. Ver [sección 3](#3-asistente-de-whatsapp).

---

## 3. Asistente de WhatsApp

El asistente atiende por WhatsApp a las personas de las clínicas. Escribe en español y responde con frases cortas.

### 3.1 Antes de usarlo: vincular tu número

El asistente solo atiende números **vinculados** a una clínica.

1. Entra al portal de clientes, a **Inicio**.
2. En **Usar el bot de WhatsApp**, pulsa **Generar código**. Aparece un código de 6 dígitos.
3. Desde el WhatsApp de la persona que lo usará, envía al número del asistente: `VINCULAR 123456` (cambia los números por tu código).
4. El asistente confirma con "Ya quedó vinculado este número".

El código vence en **10 minutos** y sirve **una sola vez**. Si no funciona, genera uno nuevo. Un número ya vinculado a una clínica no se puede pasar a otra por su cuenta: el laboratorio debe desvincularlo primero.

Número de WhatsApp del asistente: **[POR CONFIRMAR]**.

### 3.2 Qué puede hacer

- **Consultar el estado de un pedido.** Dile el número de la orden, el nombre del paciente o el día en que la hiciste ("la orden que te hice el martes").
- **Enviarte el control de trabajos** de una orden o una **cuenta de cobro**, en PDF.
- **Tomar un pedido nuevo.** Te hace una pregunta a la vez: doctor, servicio, cantidad, dientes, color y paciente. Antes de guardar, te muestra un resumen y debes responder **sí** para crear la orden o **no** para cancelar.
- **Cambiar una orden que ya existe**, por ejemplo agregar o quitar dientes, cambiar la cantidad, el color o la fecha de entrega, marcarla urgente o dejar una observación. Te muestra el cambio y debes confirmar con **sí**. Si la orden ya está en un estado que no permite cambios, el asistente te lo dice.
- **Pedir una llamada del laboratorio.** Escribe **ayuda** y el laboratorio te llama a ese número.

### 3.3 Consejos de uso

- Escribe **0**, **cancelar**, **menú**, **volver** o **inicio** para empezar de nuevo.
- El asistente **no entiende audios, imágenes ni archivos**: escríbele en texto.
- No da precios ni consejos clínicos. Los precios solo aparecen en la cuenta de cobro.
- No muestra datos de pacientes ni de otras clínicas.
- No borra órdenes por el chat.

> **[POR CONFIRMAR]** El asistente está en fase de prueba (se conecta como un dispositivo vinculado de WhatsApp). Falta acordar con el equipo cuándo y con qué número se usará en producción.

---

## 4. Qué hacer si algo falla

### 4.1 Olvidé mi contraseña

**Opción A: pedir un enlace por correo (tú mismo)**

1. En la pantalla de inicio de sesión, pulsa **¿Olvidaste tu contraseña?**
2. Escribe tu correo y pulsa **Enviar enlace**.
3. Revisa tu correo (y la carpeta de spam) y abre el enlace.
4. Escribe la **nueva contraseña** dos veces. Debe tener **mínimo 12 caracteres**.
5. Vuelves a la pantalla de inicio de sesión: ingresa con la nueva contraseña.

El mensaje siempre dice "Si el correo existe en el sistema, recibirás un enlace…", exista o no el correo. Si el enlace venció, pide uno nuevo.

**Opción B: que un administrador la restablezca**

Un administrador del laboratorio puede darte una contraseña nueva:

1. Entra al panel administrativo, a **Usuarios y permisos**.
2. Abre al usuario.
3. Pulsa **Regenerar credenciales** y confirma con **Sí, regenerar y enviar**.
4. El sistema crea una contraseña aleatoria y la envía al correo del usuario. La anterior deja de servir.
5. El usuario entra con la contraseña recibida.

### 4.2 No llega un correo

Esto aplica a contraseñas nuevas, enlaces de recuperación, cuentas de cobro y avisos de pago.

1. Revisa la carpeta de **spam** o **correo no deseado**.
2. Confirma que el correo está bien escrito (en el usuario, en la clínica o en el envío de la cuenta de cobro).
3. Espera unos minutos y vuelve a intentar.
4. Si es una **contraseña** para un usuario o una clínica nueva, usa **Regenerar credenciales** (ver 4.1, opción B).
5. Si es una **cuenta de cobro**, usa **Enviar a otra dirección** y escribe un correo alternativo.
6. Si el problema sigue, avisa al soporte técnico. **[POR CONFIRMAR: contacto de soporte]**

> **Importante:** si al crear un usuario, crear una clínica o regenerar credenciales el correo no se puede enviar, el panel muestra el aviso "No se pudo enviar el correo con la contraseña". En ese caso entra al detalle del usuario y usa **Definir contraseña** para fijar una nueva (mínimo 12 caracteres) y entrégasela a la persona por otro medio. Si el aviso no aparece pero la persona dice que no le llegó nada, sigue los pasos de arriba.

### 4.3 No puedo entrar

- Revisa que el correo y la contraseña estén bien escritos. El mensaje "Correo o contraseña incorrectos" aparece en cualquiera de los dos casos.
- Si aparece una cuenta regresiva, estás bloqueado por demasiados intentos. Espera a que termine.
- Si aparece "Esta cuenta no tiene acceso al portal de administración", estás usando una cuenta de clínica en el panel del laboratorio. Entra por el portal de clientes.
- Si tu usuario fue **desactivado**, pide a un administrador que lo active.

### 4.4 Un mensaje de error en pantalla

Si ves un error con un código corto, anótalo o toma una foto y envíalo a soporte: con ese código se puede encontrar qué pasó. **[POR CONFIRMAR: contacto de soporte]**

### 4.5 El asistente de WhatsApp no responde

- Si el asistente dice "No pude identificar tu número", el número no está vinculado: ver [3.1](#31-antes-de-usarlo-vincular-tu-número).
- Si dice que no pudo consultar algo, espera un rato y vuelve a intentar.
- Escribe **ayuda** para que el laboratorio te llame.
