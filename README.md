![BlueChat · Agentes en tu navegador y tu móvil](docs/screenshots/bluechat-banner.png)

BlueChat reúne Claude Code, Codex y Gemini CLI en un servidor que puedes alojar en tu PC o VPS. Accede a las mismas conversaciones desde la web y el móvil.

![BlueChat en el navegador y en una pantalla móvil](docs/screenshots/bluechat-demo.png)

[BlueChat v2.7.1](https://github.com/lizasodev/BlueChat/releases/tag/v2.7.1)

## Empezar

Necesitas Node.js 22 o superior y pnpm.

```bash
pnpm install
cp .env.example .env
```

Configura `BLUECHAT_USER` y `BLUECHAT_PASSWORD` en `.env`, ejecuta `pnpm start` y abre `http://localhost:5050`. Las opciones del servidor están en [.env.example](.env.example).

Como administrador, abre **Cuenta → Clave y modo** para instalar o actualizar los CLI. El panel muestra el comando para iniciar sesión en el servidor y permite comprobar la conexión.

### Actualizaciones de la app de Android

El código es privado, así que la app no puede leer sus versiones. Las versiones con el APK se copian a
[lizasodev/BlueChat-releases](https://github.com/lizasodev/BlueChat-releases), que es público, y la app comprueba ese repositorio.
Tras publicar una versión aquí, ejecuta `bash scripts/publish-app-release.sh vX.Y.Z`: espera a que GitHub compile el APK y lo publica en el repositorio de versiones.

## Cola de mensajes

Mientras Blue trabaja puedes seguir escribiendo: el mensaje queda en una cola encima del cuadro de texto y se envía solo cuando termina la tarea. **Enviar ya** detiene lo que está haciendo y le manda ese mensaje al momento; también puedes editar o quitar cada mensaje de la cola.

## En el móvil

Puedes instalar la web desde el menú del navegador o conectar la app de Android a la dirección de tu servidor. Con **BlueChat Connect** puedes vincular el móvil por QR e iniciar sesión con Google. Para activarlo, configura el origen HTTPS y el cliente OAuth en [.env.example](.env.example).

[Licencia MIT](LICENSE)
