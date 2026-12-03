package com.personallifeultra.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.AppOpsManager;
import android.app.PendingIntent;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.pm.ApplicationInfo;
import android.location.Location;
import android.location.LocationManager;
import android.provider.Settings;
import java.util.Calendar;
import java.util.List;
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
        // Pedidos de permissão na primeira abertura: notificações e localização.
        // (O compartilhamento só acontece se a própria pessoa ativar no app.)
        java.util.ArrayList<String> ask = new java.util.ArrayList<>();
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) ask.add(Manifest.permission.POST_NOTIFICATIONS);
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            ask.add(Manifest.permission.ACCESS_FINE_LOCATION);
            ask.add(Manifest.permission.ACCESS_COARSE_LOCATION);
        }
        if (!ask.isEmpty()) requestPermissions(ask.toArray(new String[0]), 1);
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

        /** Última localização conhecida do aparelho, ou "" sem permissão/sinal. */
        @JavascriptInterface
        public String getLocation() {
            try {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
                    && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) return "";
                LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
                Location best = null;
                for (String p : lm.getProviders(true)) {
                    Location l = lm.getLastKnownLocation(p);
                    if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
                }
                if (best == null) return "";
                JSONObject o = new JSONObject();
                o.put("lat", best.getLatitude());
                o.put("lng", best.getLongitude());
                o.put("accuracy", best.getAccuracy());
                o.put("time", best.getTime());
                return o.toString();
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean hasLocationPermission() {
            return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestLocationPermission() {
            runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 2));
        }

        /** O acesso ao uso de apps é liberado pelo usuário numa tela do sistema. */
        @JavascriptInterface
        public boolean hasUsageAccess() {
            AppOpsManager ops = (AppOpsManager) getSystemService(Context.APP_OPS_SERVICE);
            int mode = ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), getPackageName());
            return mode == AppOpsManager.MODE_ALLOWED;
        }

        @JavascriptInterface
        public void openUsageAccessSettings() {
            Intent i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        }

        /** Tempo de uso (minutos) por app hoje: [{name, package, minutes}]. */
        @JavascriptInterface
        public String getUsageToday() {
            try {
                if (!hasUsageAccess()) return "[]";
                UsageStatsManager um = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
                Calendar c = Calendar.getInstance();
                c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0);
                List<UsageStats> list = um.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, c.getTimeInMillis(), System.currentTimeMillis());
                JSONArray out = new JSONArray();
                PackageManager pm = getPackageManager();
                for (UsageStats u : list) {
                    long ms = u.getTotalTimeInForeground();
                    if (ms < 60000 || u.getPackageName().equals(getPackageName())) continue;
                    String label = u.getPackageName();
                    try {
                        ApplicationInfo ai = pm.getApplicationInfo(u.getPackageName(), 0);
                        label = pm.getApplicationLabel(ai).toString();
                    } catch (Exception ignored) { }
                    JSONObject o = new JSONObject();
                    o.put("name", label);
                    o.put("package", u.getPackageName());
                    o.put("minutes", Math.round(ms / 60000.0));
                    out.put(o);
                }
                return out.toString();
            } catch (Exception e) {
                return "[]";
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
