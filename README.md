# Descargador de Videos de Telegram (Bypass Restricciones)

Este es un descargador interactivo de videos de Telegram para la terminal (CLI) desarrollado en **Node.js** utilizando la biblioteca **GramJS** y gestionado con **pnpm**. 

Permite descargar videos de cualquier canal al que tengas acceso (incluyendo **canales privados y públicos con la opción de restringir/desactivar descargas**).

---

## 🔥 Características

- **Evade restricciones de descarga:** Descarga videos directamente a través de la API MTProto de Telegram, eludiendo la protección de contenido del lado del cliente.
- **Flujo de inicio de sesión seguro e interactivo:** Soporta autenticación de dos factores (2FA) y almacena de forma segura la sesión en un archivo local (`.session`) para no tener que iniciar sesión de nuevo.
- **Barra de progreso detallada:** Muestra el progreso de la descarga en megabytes (MB), porcentaje de descarga, velocidad de descarga en tiempo real (MB/s) y tiempo estimado de finalización (ETA).
- **Multiprocesamiento paralelo (Workers):** Utiliza múltiples conexiones simultáneas para descargar el video a la máxima velocidad posible de tu conexión.
- **Guardado automático de credenciales:** Guarda las credenciales de API ID y API Hash en un archivo `.env` después de introducirlas la primera vez.

---

## 🛠️ Requisitos

Antes de comenzar, asegúrate de tener instalado:
- [Node.js](https://nodejs.org/) (versión 18 o superior recomendada).
- [pnpm](https://pnpm.io/es/installation) (gestor de paquetes rápido y eficiente).

---

## 🚀 Instalación y Uso

1. **Instalar dependencias:**
   Ejecuta el siguiente comando en la carpeta raíz del proyecto para instalar las dependencias necesarias:
   ```bash
   pnpm install
   ```

2. **Ejecutar la aplicación:**
   Inicia la herramienta interactiva con:
   ```bash
   pnpm start
   ```

---

## 🔑 Obtener las Credenciales de Telegram API

Para poder comunicarte con la API de Telegram como un usuario legítimo, necesitas tu `api_id` y `api_hash`. 
Si no los tienes, sigue estos pasos:

1. Ve al sitio oficial de Telegram: [https://my.telegram.org/apps](https://my.telegram.org/apps).
2. Ingresa tu número de teléfono con el código de país (ej. `+34600123456`) y confirma el código que te llegará a la aplicación oficial de Telegram.
3. En la sección **API development tools**, crea una nueva aplicación (puedes poner cualquier título y nombre corto, por ejemplo: `MiDescargador` y `midesc`).
4. Al crear la app, verás en pantalla tu **App api_id** y tu **App api_hash**.
5. La primera vez que ejecutes el descargador, la terminal te pedirá que los ingreses y los guardará automáticamente en un archivo `.env`.

---

## 📂 Formato de los Enlaces del Mensaje

Para descargar un video, debes copiar el enlace del mensaje específico que contiene el video:

- **Canal público:** `https://t.me/nombre_del_canal/101`
- **Canal privado:** `https://t.me/c/123456789/101` (Asegúrate de estar unido a este canal privado en tu cuenta de Telegram para que el descargador pueda acceder a él).

---

## 📁 Carpeta de Descargas

Todos los archivos descargados se guardarán automáticamente en la carpeta `downloads/` dentro de este proyecto, conservando su nombre original o usando un nombre genérico enumerado si el archivo no tenía un nombre establecido en los metadatos.

---

## 🛡️ Seguridad de Datos

- **Tus claves y datos de sesión son 100% privados y locales.** Se almacenan en tu propia máquina dentro de los archivos `.env` y `.session`.
- **Nunca compartas tu archivo `.session` o archivo `.env`**, ya que contienen las claves de acceso para controlar tu cuenta de Telegram.
