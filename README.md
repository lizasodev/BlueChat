![BlueChat · Agentes en tu navegador y tu móvil](docs/screenshots/bluechat-banner.png)

BlueChat reúne Claude Code, Codex y Gemini CLI en un servidor que puedes alojar en tu PC o VPS. Accede a las mismas conversaciones desde la web y el móvil.

![BlueChat en el navegador y en una pantalla móvil](docs/screenshots/bluechat-demo.png)

*Vista previa de BlueChat 2.0 en desarrollo.*

## Empezar

Necesitas Node.js 22 o superior y pnpm.

```bash
pnpm install
cp .env.example .env
```

Configura `BLUECHAT_USER` y `BLUECHAT_PASSWORD` en `.env`, ejecuta `pnpm start` y abre `http://localhost:5050`. Las opciones del servidor están en [.env.example](.env.example).

## En el móvil

Puedes instalar la web desde el menú del navegador o conectar la app de Android a la dirección de tu servidor. En la versión 2.0 en desarrollo, **BlueChat Connect** añade el QR y el acceso con Google.

[Licencia MIT](LICENSE)
