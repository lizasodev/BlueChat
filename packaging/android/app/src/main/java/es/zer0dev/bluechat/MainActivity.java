package es.zer0dev.bluechat;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.inputmethod.EditorInfo;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.IOException;
import java.io.InputStream;
import java.net.ConnectException;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.URI;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import javax.net.ssl.SSLException;

import com.google.zxing.integration.android.IntentIntegrator;
import com.google.zxing.integration.android.IntentResult;

/**
 * App de Android de BlueChat: abre directamente el servidor de BlueChat (bluechat.zer0dev.es) a
 * pantalla completa, sin pedir la dirección. Desde la web se puede cambiar a otro servidor.
 */
public class MainActivity extends Activity {
    private static final String PREFS = "bluechat";
    private static final String KEY_SERVER = "server_url";
    /** Servidor al que se conecta la app sin preguntar */
    private static final String DEFAULT_SERVER = "https://bluechat.zer0dev.es";
    // Servidores de BlueChat: al tocar uno en la web se cambia dentro de la app y se recuerda
    private static final String[] KNOWN_SERVERS = { "https://bluechat.zer0dev.es", "https://betachat.zer0dev.es" };
    private static final int FILE_REQUEST = 1;

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());

    private FrameLayout root;
    private WebView webView;
    private View errorView;
    private ValueCallback<Uri[]> fileCallback;
    private String serverUrl;
    private EditText serverInput;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.bg));
        applySystemInsets(root);
        setContentView(root);

        // Sin dirección guardada se usa la de BlueChat directamente, sin pantalla de configuración
        serverUrl = prefs().getString(KEY_SERVER, DEFAULT_SERVER);
        showWeb();
        // ¿Se acaba de actualizar (novedades) o falló la última actualización?
        Updater.onAppStart(this);
    }

    // ------------------------------------------------------------------------
    // Pantalla de elegir servidor
    // ------------------------------------------------------------------------
    private void showSetup(String message) {
        destroyWebView();
        root.removeAllViews();

        // Pantalla de conexión inicial
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setGravity(Gravity.CENTER_HORIZONTAL);
        column.setPadding(dp(24), dp(24), dp(24), dp(24));
        column.setBackground(card());
        column.setElevation(dp(6));

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.bluechat_tile);
        column.addView(logo, new LinearLayout.LayoutParams(dp(64), dp(64)));

        TextView title = text("BlueChat Connect", 28, R.color.text);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        column.addView(title, matchWidth(dp(20)));

        TextView intro = text("Vincula este móvil con tu servidor para continuar con tus proyectos y conversaciones.", 14, R.color.muted);
        intro.setGravity(Gravity.CENTER);
        column.addView(intro, matchWidth(dp(8)));

        Button scan = new Button(this);
        scan.setText("Escanear código QR");
        scan.setAllCaps(false);
        scan.setTextColor(getColor(R.color.accent_text));
        scan.setBackground(rounded(R.color.accent, dp(12), false));
        column.addView(scan, buttonParams(dp(22)));
        scan.setOnClickListener(v -> new IntentIntegrator(this)
                .setDesiredBarcodeFormats(IntentIntegrator.QR_CODE)
                .setPrompt("Escanea el QR de Conectar móvil en BlueChat")
                .setBeepEnabled(false)
                .initiateScan());

        TextView label = text("O introduce la dirección del servidor", 13, R.color.text);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        column.addView(label, matchWidth(dp(24)));

        EditText input = new EditText(this);
        serverInput = input;
        input.setSingleLine(true);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setImeOptions(EditorInfo.IME_ACTION_GO);
        input.setHint("https://…");
        input.setTextColor(getColor(R.color.text));
        input.setHintTextColor(getColor(R.color.muted));
        input.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        input.setPadding(dp(14), dp(12), dp(14), dp(12));
        input.setBackground(rounded(R.color.field, dp(12), true));
        String last = prefs().getString(KEY_SERVER, null);
        if (last != null) input.setText(last);
        column.addView(input, matchWidth(dp(8)));

        TextView status = text(message == null ? "" : message, 13, R.color.error);
        status.setGravity(Gravity.CENTER);
        column.addView(status, matchWidth(dp(12)));

        Button connect = new Button(this);
        connect.setText("Conectar");
        connect.setAllCaps(false);
        connect.setTypeface(Typeface.DEFAULT_BOLD);
        connect.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        connect.setTextColor(getColor(R.color.text));
        connect.setBackground(rounded(R.color.field, dp(12), true));
        column.addView(connect, buttonParams(dp(12)));

        TextView hint = text("Después de conectar podrás iniciar sesión en tu servidor.", 12, R.color.muted);
        hint.setGravity(Gravity.CENTER);
        column.addView(hint, matchWidth(dp(16)));

        // Versión instalada: abre las novedades (y desde ahí, buscar actualizaciones)
        TextView version = text("v" + BuildConfig.VERSION_NAME + "  ·  Novedades", 12, R.color.muted);
        version.setTypeface(Typeface.MONOSPACE);
        version.setGravity(Gravity.CENTER);
        version.setPadding(dp(14), dp(6), dp(14), dp(6));
        version.setBackground(rounded(R.color.field, dp(999), true));
        version.setOnClickListener(v -> Updater.showWhatsNew(this, null));
        LinearLayout.LayoutParams versionParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        versionParams.topMargin = dp(16);
        versionParams.gravity = Gravity.CENTER_HORIZONTAL;
        column.addView(version, versionParams);

        View.OnClickListener go = v -> {
            String url = normalize(input.getText().toString());
            if (url == null) {
                status.setText("Introduce una dirección HTTP o HTTPS válida.");
                return;
            }
            connect.setEnabled(false);
            status.setTextColor(getColor(R.color.muted));
            status.setText("Conectando…");
            io.execute(() -> {
                String error = checkServer(url);
                main.post(() -> {
                    if (error == null) {
                        serverUrl = url;
                        prefs().edit().putString(KEY_SERVER, url).apply();
                        showWeb();
                    } else {
                        connect.setEnabled(true);
                        status.setTextColor(getColor(R.color.error));
                        status.setText(error);
                    }
                });
            });
        };
        connect.setOnClickListener(go);
        input.setOnEditorActionListener((v, actionId, event) -> {
            go.onClick(v);
            return true;
        });

        // La tarjeta va centrada sobre el fondo de la página, con margen a los lados
        FrameLayout page = new FrameLayout(this);
        page.setPadding(dp(20), dp(20), dp(20), dp(20));
        page.addView(column, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.addView(page);
        root.addView(scroll, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    /** Añade https:// si falta (http:// para IPs de la red local) y quita la barra final. */
    private static String normalize(String raw) {
        String url = raw.trim();
        if (url.isEmpty()) return null;
        if (!url.contains("://")) {
            boolean lanAddress = url.matches("^(\\d{1,3}\\.){3}\\d{1,3}(:\\d+)?(/.*)?$") || url.startsWith("localhost");
            url = (lanAddress ? "http://" : "https://") + url;
        }
        try {
            URI address = URI.create(url);
            String scheme = address.getScheme();
            if (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme)) return null;
            if (address.getHost() == null || address.getUserInfo() != null
                    || address.getQuery() != null || address.getFragment() != null
                    || (!address.getPath().isEmpty() && !"/".equals(address.getPath()))) return null;
            return scheme.toLowerCase(java.util.Locale.ROOT) + "://" + address.getRawAuthority();
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /** Devuelve null si la dirección es un servidor de BlueChat, o el motivo por el que no. */
    private static String checkServer(String url) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(url + "/manifest.json").openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(8000);
            int code = connection.getResponseCode();
            if (code != 200) return "El servidor ha respondido con el código " + code + ".";
            String body = readUpTo(connection.getInputStream(), 64 * 1024);
            if (!body.contains("\"start_url\"")) return "Esa dirección responde, pero no es un servidor de BlueChat.";
            return null;
        } catch (UnknownHostException e) {
            return "No se encuentra el servidor. Revisa la dirección y, si usas Tailscale, que esté activo en el móvil.";
        } catch (SSLException e) {
            return "El certificado HTTPS del servidor no es válido.";
        } catch (ConnectException e) {
            return "No hay ningún servidor de BlueChat en esa dirección. Comprueba que está arrancado, el puerto y que el móvil está en la misma red (o con Tailscale activo).";
        } catch (SocketTimeoutException e) {
            return "El servidor no responde. Comprueba que el móvil llega a él (misma Wi-Fi o Tailscale activo).";
        } catch (IOException | IllegalArgumentException e) {
            return "No se puede conectar: " + e.getMessage();
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static String readUpTo(InputStream in, int limit) throws IOException {
        byte[] buffer = new byte[limit];
        int total = 0;
        int read;
        while (total < limit && (read = in.read(buffer, total, limit - total)) != -1) total += read;
        in.close();
        return new String(buffer, 0, total, StandardCharsets.UTF_8);
    }

    // ------------------------------------------------------------------------
    // Web
    // ------------------------------------------------------------------------
    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    private void showWeb() {
        destroyWebView();
        root.removeAllViews();

        webView = new WebView(this);
        webView.setBackgroundColor(getColor(R.color.bg));
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        // La web usa esta marca y el puente para ofrecer «Cambiar de servidor»
        settings.setUserAgentString(settings.getUserAgentString() + " BlueChatAndroid/" + BuildConfig.VERSION_NAME);
        CookieManager.getInstance().setAcceptCookie(true);
        webView.addJavascriptInterface(new Bridge(), "BlueChatAndroid");
        webView.setWebViewClient(new Client());
        webView.setWebChromeClient(new Chrome());

        root.addView(webView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        webView.loadUrl(serverUrl);
        // ¿Hay una versión nueva de la app? (como mucho cada 6 horas)
        Updater.check(this, false);
    }

    private void showError(String detail) {
        if (errorView != null) root.removeView(errorView);

        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setGravity(Gravity.CENTER);
        column.setPadding(dp(28), dp(28), dp(28), dp(28));
        column.setBackgroundColor(getColor(R.color.bg));
        column.setClickable(true);

        TextView title = text("No se puede abrir BlueChat", 22, R.color.text);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        column.addView(title, matchWidth(0));

        TextView info = text(serverUrl + "\n\n" + detail + "\n\nComprueba que el servidor está encendido y que el móvil llega a él (misma Wi-Fi o Tailscale activo).", 15, R.color.muted);
        info.setGravity(Gravity.CENTER);
        column.addView(info, matchWidth(dp(12)));

        Button retry = new Button(this);
        retry.setText("Reintentar");
        retry.setAllCaps(false);
        retry.setTextColor(getColor(R.color.accent_text));
        retry.setBackground(rounded(R.color.accent, dp(14), false));
        retry.setOnClickListener(v -> {
            root.removeView(errorView);
            errorView = null;
            if (webView != null) webView.loadUrl(serverUrl);
        });
        column.addView(retry, matchWidth(dp(24)));

        Button change = new Button(this);
        change.setText("Cambiar de servidor");
        change.setAllCaps(false);
        change.setTextColor(getColor(R.color.text));
        change.setBackground(rounded(R.color.field, dp(14), true));
        change.setOnClickListener(v -> showSetup(null));
        column.addView(change, matchWidth(dp(10)));

        errorView = column;
        root.addView(errorView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private static String knownServer(Uri uri) {
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getPort() != -1) return null;
        for (String known : KNOWN_SERVERS) {
            if (uri.getHost().equalsIgnoreCase(Uri.parse(known).getHost())) return known;
        }
        return null;
    }

    private boolean isServerUrl(Uri uri) {
        Uri server = Uri.parse(serverUrl);
        return server.getScheme() != null && server.getScheme().equalsIgnoreCase(uri.getScheme())
                && server.getHost() != null && server.getHost().equalsIgnoreCase(uri.getHost())
                && server.getPort() == uri.getPort();
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (request.isForMainFrame() && !isServerUrl(uri)) {
                String other = knownServer(uri);
                if (other != null) {
                    serverUrl = other;
                    prefs().edit().putString(KEY_SERVER, other).apply();
                    return false;
                }
            }
            boolean sameServer = isServerUrl(uri);
            boolean opensGoogle = sameServer && "https".equalsIgnoreCase(uri.getScheme())
                    && "/api/connect/google".equals(uri.getPath());
            if (sameServer && !opensGoogle) return false;
            if (!request.isForMainFrame()) return true;
            if (!"https".equalsIgnoreCase(uri.getScheme()) && !"http".equalsIgnoreCase(uri.getScheme())) return true;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException ignored) {
            }
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) showError(String.valueOf(error.getDescription()));
        }

        @Override
        public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
            handler.cancel();
            showError("El certificado HTTPS del servidor no es válido.");
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            Intent intent = params.createIntent();
            if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            }
            try {
                startActivityForResult(intent, FILE_REQUEST);
                return true;
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                return false;
            }
        }
    }

    /** Puente con la web: window.BlueChatAndroid.changeServer() */
    private class Bridge {
        @JavascriptInterface
        public void changeServer() {
            main.post(() -> showSetup(null));
        }

        /** window.BlueChatAndroid.checkUpdates(): buscar una versión nueva de la app ahora */
        @JavascriptInterface
        public void checkUpdates() {
            main.post(() -> Updater.check(MainActivity.this, true));
        }

        @JavascriptInterface
        public String appVersion() {
            return BuildConfig.VERSION_NAME;
        }

        /** window.BlueChatAndroid.showWhatsNew(): novedades de la app y actualizar */
        @JavascriptInterface
        public void showWhatsNew() {
            main.post(() -> Updater.showWhatsNew(MainActivity.this, null));
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        IntentResult scan = IntentIntegrator.parseActivityResult(requestCode, resultCode, data);
        if (scan != null) {
            if (scan.getContents() != null && serverInput != null) {
                serverInput.setText(scan.getContents());
                serverInput.requestFocus();
            }
            return;
        }
        if (requestCode != FILE_REQUEST || fileCallback == null) {
            super.onActivityResult(requestCode, resultCode, data);
            return;
        }
        Uri[] result = null;
        if (resultCode == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null) {
                result = new Uri[clip.getItemCount()];
                for (int i = 0; i < clip.getItemCount(); i++) result[i] = clip.getItemAt(i).getUri();
            } else if (data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
        }
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (errorView == null && webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onResume() {
        super.onResume();
        // Volvemos de conceder el permiso de instalar apps: seguir con la actualización descargada
        Updater.onResume(this);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onDestroy() {
        destroyWebView();
        io.shutdownNow();
        super.onDestroy();
    }

    private void destroyWebView() {
        errorView = null;
        if (webView != null) {
            root.removeView(webView);
            webView.destroy();
            webView = null;
        }
    }

    // ------------------------------------------------------------------------
    // Utilidades de interfaz
    // ------------------------------------------------------------------------

    /** Deja hueco para la barra de estado, la de navegación y el teclado (Android 15 dibuja de borde a borde). */
    private static void applySystemInsets(View view) {
        view.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                // Consumidos: si llegan también al WebView, la web suma el safe-area otra vez
                return WindowInsets.CONSUMED;
            }
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
    }

    private SharedPreferences prefs() {
        return getSharedPreferences(PREFS, MODE_PRIVATE);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private TextView text(String value, int sp, int colorRes) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        view.setTextColor(getColor(colorRes));
        view.setLineSpacing(0, 1.2f);
        return view;
    }

    private LinearLayout.LayoutParams matchWidth(int topMargin) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = topMargin;
        return params;
    }

    private LinearLayout.LayoutParams buttonParams(int topMargin) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48));
        params.topMargin = topMargin;
        return params;
    }

    private GradientDrawable card() {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(getColor(R.color.card));
        shape.setCornerRadius(dp(24));
        shape.setStroke(dp(1), getColor(R.color.border));
        return shape;
    }

    private GradientDrawable rounded(int colorRes, int radius, boolean border) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(getColor(colorRes));
        shape.setCornerRadius(radius);
        if (border) shape.setStroke(dp(1), getColor(R.color.border));
        return shape;
    }
}
