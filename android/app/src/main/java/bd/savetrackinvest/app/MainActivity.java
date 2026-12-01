package bd.savetrackinvest.app;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/** Full-screen shell around the live site: no address bar, updates arrive with the website itself. */
public class MainActivity extends Activity {
    private static final String HOME = "https://savetrackinvest.vercel.app/";
    private static final String HOST = "savetrackinvest.vercel.app";
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private GeolocationPermissions.Callback geoCb;
    private String geoOrigin;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setLoadWithOverviewMode(false);
        s.setUserAgentString(s.getUserAgentString() + " STIApp/1");
        CookieManager.getInstance().setAcceptCookie(true);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* no app for it */ }
                return true;
            }
            @Override public void onPageFinished(WebView v, String url) {
                // window.print() does nothing in a WebView; route it to Android's print / save-as-PDF
                v.evaluateJavascript("window.print=function(){Android.print()};(function(){var l='';setInterval(function(){var m=document.querySelector('meta[name=theme-color]');var c=m&&m.content;if(c&&c!==l){l=c;Android.bars(c)}},1200)})();", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                try { startActivityForResult(p.createIntent(), 7); } catch (Exception e) { chooser = null; return false; }
                return true;
            }
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) { cb.invoke(origin, true, false); return; }
                geoCb = cb; geoOrigin = origin;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 8);
            }
            @Override public void onPermissionRequest(PermissionRequest r) { r.deny(); }
        });
        web.setDownloadListener((url, ua, cd, mime, len) -> {
            String name = android.webkit.URLUtil.guessFileName(url, cd, mime);
            if (url.startsWith("blob:")) {
                String js = "(async()=>{try{const r=await fetch('" + url + "');const b=await r.blob();const f=new FileReader();f.onloadend=()=>Android.save(f.result,'" + name.replace("'", "") + "');f.readAsDataURL(b)}catch(e){}})()";
                web.evaluateJavascript(js, null);
            } else if (url.startsWith("data:")) {
                save(url, name);
            } else {
                DownloadManager.Request q = new DownloadManager.Request(Uri.parse(url));
                q.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                q.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(q);
                Toast.makeText(this, name, Toast.LENGTH_SHORT).show();
            }
        });
        bars("#0A4A41");
        web.loadUrl(HOME);
    }

    private void bars(String css) {
        try {
            final int c = Color.parseColor(css.length() > 7 ? css.substring(0, 7) : css);
            final boolean light = (0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c)) > 160;
            runOnUiThread(() -> {
                Window w = getWindow();
                w.setStatusBarColor(c);
                w.setNavigationBarColor(c);
                int f = w.getDecorView().getSystemUiVisibility();
                if (Build.VERSION.SDK_INT >= 23) f = light ? (f | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR) : (f & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
                if (Build.VERSION.SDK_INT >= 26) f = light ? (f | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR) : (f & ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
                w.getDecorView().setSystemUiVisibility(f);
            });
        } catch (Exception e) { /* keep current colours */ }
    }

    private void save(String dataUrl, String name) {
        try {
            String b64 = dataUrl.substring(dataUrl.indexOf(',') + 1);
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            String mime = android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(android.webkit.MimeTypeMap.getFileExtensionFromUrl(name));
            if (mime == null) mime = "application/octet-stream";
            OutputStream out;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                v.put(MediaStore.Downloads.MIME_TYPE, mime);
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                out = getContentResolver().openOutputStream(getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v));
            } else {
                File d = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                out = new FileOutputStream(new File(d, name));
            }
            out.write(bytes); out.close();
            runOnUiThread(() -> Toast.makeText(this, "Saved: " + name + " (Downloads)", Toast.LENGTH_LONG).show());
        } catch (Exception e) {
            runOnUiThread(() -> Toast.makeText(this, "Could not save the file", Toast.LENGTH_LONG).show());
        }
    }

    private class Bridge {
        @JavascriptInterface public void save(String dataUrl, String name) { MainActivity.this.save(dataUrl, name); }
        @JavascriptInterface public void bars(String css) { MainActivity.this.bars(css); }
        @JavascriptInterface public void print() {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                pm.print("Save-Track-Invest", web.createPrintDocumentAdapter("Save-Track-Invest"), new PrintAttributes.Builder().build());
            });
        }
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req == 7 && chooser != null) {
            chooser.onReceiveValue(res == RESULT_OK && data != null ? android.webkit.WebChromeClient.FileChooserParams.parseResult(res, data) : null);
            chooser = null;
        } else super.onActivityResult(req, res, data);
    }

    @Override public void onRequestPermissionsResult(int req, String[] p, int[] r) {
        if (req == 8 && geoCb != null) { geoCb.invoke(geoOrigin, r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED, false); geoCb = null; }
    }

    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else moveTaskToBack(true); }
    @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }
}
