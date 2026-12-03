package com.personallifeultra.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * PERSONAL LIFE ULTRA para Android: abre o aplicativo (interface + núcleo em
 * WebAssembly) empacotado dentro do APK. Funciona sem internet; os dados ficam
 * no armazenamento do próprio aplicativo neste aparelho.
 *
 * Ponte "Android" para a página:
 *  - saveFile: salva arquivos gerados (relatórios, backups) na pasta Downloads;
 *  - scheduleReminders: agenda lembretes que tocam mesmo com o app fechado;
 *  - showNotification: notificação imediata.
 */
public class MainActivity extends Activity {
    static final String CHANNEL = "lembretes";
    private static final int PICK_FILE = 41;
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        createChannel(this);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(i, "Selecionar arquivo"), PICK_FILE);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        setContentView(web);
        if (state != null) {
            web.restoreState(state);
        } else {
            web.loadUrl("file:///android_asset/index.html");
        }
    }

    static void createChannel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Lembretes", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Compromissos, tarefas, contas e outros lembretes");
            c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_FILE || fileCallback == null) return;
        Uri[] result = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                result = new Uri[n];
                for (int k = 0; k < n; k++) result[k] = data.getClipData().getItemAt(k).getUri();
            } else if (data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
        }
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    class Bridge {
        @JavascriptInterface
        public String saveFile(String name, String base64, String mime) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                    v.put(MediaStore.Downloads.MIME_TYPE, mime);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                        out.write(bytes);
                    }
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    try (FileOutputStream out = new FileOutputStream(new File(dir, safe))) {
                        out.write(bytes);
                    }
                }
                return "Downloads/" + safe;
            } catch (Exception e) {
                return "erro: " + e.getMessage();
            }
        }

        /** Recebe [{id, at (ms), title, body}] e agenda alarmes locais (substitui os anteriores). */
        @JavascriptInterface
        public void scheduleReminders(String json) {
            try {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                android.content.SharedPreferences prefs = getSharedPreferences("lembretes", MODE_PRIVATE);
                String old = prefs.getString("ids", "");
                for (String id : old.split(",")) {
                    if (id.isEmpty()) continue;
                    am.cancel(pending(Integer.parseInt(id), "", ""));
                }
                JSONArray arr = new JSONArray(json);
                StringBuilder ids = new StringBuilder();
                long now = System.currentTimeMillis();
                for (int i = 0; i < arr.length() && i < 60; i++) {
                    JSONObject o = arr.getJSONObject(i);
                    long at = o.getLong("at");
                    if (at <= now) continue;
                    int code = o.getString("id").hashCode();
                    PendingIntent pi = pending(code, o.optString("title"), o.optString("body"));
                    if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                    else am.set(AlarmManager.RTC_WAKEUP, at, pi);
                    if (ids.length() > 0) ids.append(',');
                    ids.append(code);
                }
                prefs.edit().putString("ids", ids.toString()).apply();
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void showNotification(String title, String body) {
            ReminderReceiver.notify(MainActivity.this, (int) System.currentTimeMillis(), title, body);
        }
    }

    private PendingIntent pending(int code, String title, String body) {
        Intent i = new Intent(this, ReminderReceiver.class);
        i.putExtra("title", title);
        i.putExtra("body", body);
        i.putExtra("code", code);
        return PendingIntent.getBroadcast(this, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
