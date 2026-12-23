package com.onrender.lanternport;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** What the page cannot do inside an app by itself: copy the invite link and save the game log. */
final class PageBridge {
    static final String NAME = "LanternportApp";
    static final int CHOOSE_FILE = 1;

    /** Runs in every page. The site needs no code of its own for the app. */
    static final String SCRIPT =
            "(() => {"
                    + "const app = window." + NAME + ";"
                    + "if (!app || window.lanternportAppReady) return;"
                    + "window.lanternportAppReady = true;"
                    + "if (navigator.clipboard) navigator.clipboard.writeText = async (text) => app.copy(String(text));"
                    + "const click = HTMLAnchorElement.prototype.click;"
                    + "HTMLAnchorElement.prototype.click = function () {"
                    + "  if (!this.download || !this.href.startsWith('blob:')) return click.call(this);"
                    + "  const name = this.download;"
                    + "  fetch(this.href).then((file) => file.text()).then((text) => app.save(name, text));"
                    + "};"
                    + "})()";

    private final Activity activity;
    private String waitingText;

    PageBridge(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void copy(String text) {
        activity.runOnUiThread(() -> activity.getSystemService(ClipboardManager.class)
                .setPrimaryClip(ClipData.newPlainText(activity.getString(R.string.app_name), text)));
    }

    @JavascriptInterface
    public void save(String name, String text) {
        activity.runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues file = new ContentValues();
                file.put(MediaStore.Downloads.DISPLAY_NAME, name);
                file.put(MediaStore.Downloads.MIME_TYPE, "text/plain");
                file.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                write(activity.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, file), text);
            } else {
                // Older phones need a permission for the downloads folder, so let the player choose a place.
                waitingText = text;
                activity.startActivityForResult(
                        new Intent(Intent.ACTION_CREATE_DOCUMENT)
                                .addCategory(Intent.CATEGORY_OPENABLE)
                                .setType("text/plain")
                                .putExtra(Intent.EXTRA_TITLE, name),
                        CHOOSE_FILE);
            }
        });
    }

    void onFileChosen(Uri uri) {
        if (waitingText != null) write(uri, waitingText);
        waitingText = null;
    }

    private void write(Uri uri, String text) {
        try {
            if (uri == null) throw new IOException("No file");
            try (OutputStream out = activity.getContentResolver().openOutputStream(uri)) {
                if (out == null) throw new IOException("No stream");
                out.write(text.getBytes(StandardCharsets.UTF_8));
            }
        } catch (IOException error) {
            Toast.makeText(activity, R.string.log_not_saved, Toast.LENGTH_LONG).show();
        }
    }
}
