package com.onrender.lanternport;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Bitmap;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Shows the live site, so players in the app and in a browser share the same rooms and an update of
 * the site needs no new app. The app adds what a browser tab would do around it.
 */
public final class MainActivity extends Activity {
    private static final Uri SERVER = Uri.parse(BuildConfig.SERVER_URL);
    private static final String ROOM = "room";
    private static final String ROOM_SAVED_AT = "roomSavedAt";
    /** After this long a room is surely gone, so start on the home screen. */
    private static final long ROOM_KEPT_MS = 6 * 60 * 60 * 1000L;
    /** The free server sleeps when nobody plays. A slow first answer usually means that. */
    private static final long WAKING_NOTICE_MS = 4000;
    private static final long RETRY_MS = 5000;
    private static final long CRASH_AGAIN_MS = 30_000;
    /** The oldest browser engine that knows the styles of the site. */
    private static final int MIN_WEBVIEW = 111;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable sayWaking = () -> showCover(R.string.waking, false);
    private final Runnable reload = this::retry;
    private final PageBridge bridge = new PageBridge(this);

    private FrameLayout root;
    private WebView web;
    private View cover;
    private TextView coverText;
    private Button coverButton;
    private boolean failed;
    private String wantedUrl;
    private long crashedAt;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundResource(R.color.table);
        root.setOnApplyWindowInsetsListener(MainActivity::keepClearOfBars);
        setContentView(root);
        addWeb();
        addCover();
        warnAboutOldWebView();

        String invited = roomIn(getIntent().getData());
        // Android repeats the old link when it restarts the app, and by then the player may have moved on.
        load(state == null && invited != null ? invited : savedRoom());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String invited = roomIn(intent.getData());
        if (invited == null || invited.equals(roomIn(currentUri()))) return;
        // Like a new tab, because a page that has a seat would go back to it. The old seat stays in the list on the home screen.
        replaceWeb();
        load(invited);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        root.removeAllViews();
        web.destroy();
        super.onDestroy();
    }

    /** Back closes what is open on top. Otherwise it leaves the app like Home does, so the game stays connected. */
    @SuppressLint("GestureBackNavigation") // The manifest turns the newer way off.
    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
                "(() => { const open = [...document.querySelectorAll('dialog[open]')].pop();"
                        + "open?.dispatchEvent(new Event('cancel', { cancelable: true })); return Boolean(open); })()",
                closed -> {
                    if (!"true".equals(closed)) moveTaskToBack(true);
                });
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == PageBridge.CHOOSE_FILE && result == RESULT_OK && data != null) bridge.onFileChosen(data.getData());
    }

    // --- Rooms ---------------------------------------------------------------

    private static boolean isServer(Uri uri) {
        return SERVER.getScheme().equals(uri.getScheme()) && SERVER.getAuthority().equals(uri.getAuthority());
    }

    /** The code in an invite link, or null. Links come from anywhere, so take nothing else from them. */
    private static String roomIn(Uri uri) {
        if (uri == null || !uri.isHierarchical() || !isServer(uri)) return null;
        String code = uri.getQueryParameter("room");
        return code != null && code.matches("[A-Za-z0-9]{4}") ? code.toUpperCase(java.util.Locale.ROOT) : null;
    }

    private Uri currentUri() {
        String url = web.getUrl();
        return url == null ? null : Uri.parse(url);
    }

    private void saveRoom(String room) {
        SharedPreferences.Editor saved = getPreferences(MODE_PRIVATE).edit();
        if (room == null) saved.remove(ROOM);
        else saved.putString(ROOM, room).putLong(ROOM_SAVED_AT, System.currentTimeMillis());
        saved.apply();
    }

    private String savedRoom() {
        SharedPreferences saved = getPreferences(MODE_PRIVATE);
        boolean recent = System.currentTimeMillis() - saved.getLong(ROOM_SAVED_AT, 0) < ROOM_KEPT_MS;
        return recent ? saved.getString(ROOM, null) : null;
    }

    private void load(String room) {
        wantedUrl = urlOf(room);
        retry();
    }

    private static String urlOf(String room) {
        return SERVER + "/" + (room == null ? "" : "?room=" + room);
    }

    private void retry() {
        handler.removeCallbacks(reload);
        failed = false;
        showCover(R.string.connecting, false);
        web.loadUrl(wantedUrl);
    }

    // --- Views ---------------------------------------------------------------

    private static WindowInsets keepClearOfBars(View view, WindowInsets insets) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Insets bars = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsets.CONSUMED;
        }
        view.setPadding(
                insets.getSystemWindowInsetLeft(),
                insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),
                insets.getSystemWindowInsetBottom());
        return insets.consumeSystemWindowInsets();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void addWeb() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.table));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        // The sound of your turn must also play when you have not touched the screen since the app opened.
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setUserAgentString(settings.getUserAgentString() + " LanternportApp/" + BuildConfig.VERSION_NAME);
        // Only pages of the server load in here. See shouldOverrideUrlLoading.
        web.addJavascriptInterface(bridge, PageBridge.NAME);
        web.setWebViewClient(new Client());
        root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));
    }

    private void replaceWeb() {
        root.removeView(web);
        web.destroy();
        addWeb();
    }

    private void addCover() {
        int gap = Math.round(24 * getResources().getDisplayMetrics().density);
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setGravity(Gravity.CENTER);
        column.setPadding(gap, gap, gap, gap);
        column.setBackgroundResource(R.color.table);
        column.setClickable(true);

        ImageView lantern = new ImageView(this);
        lantern.setImageResource(R.drawable.lantern);
        column.addView(lantern, new LinearLayout.LayoutParams(gap * 8, gap * 8));

        coverText = new TextView(this);
        coverText.setTextColor(getColor(R.color.paper));
        coverText.setTextSize(18);
        coverText.setGravity(Gravity.CENTER);
        coverText.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        column.addView(coverText);

        coverButton = new Button(this);
        coverButton.setText(R.string.retry);
        coverButton.setOnClickListener(view -> retry());
        LinearLayout.LayoutParams below = new LinearLayout.LayoutParams(-2, -2);
        below.topMargin = gap;
        column.addView(coverButton, below);

        cover = column;
        root.addView(cover, new FrameLayout.LayoutParams(-1, -1));
    }

    private void showCover(int text, boolean canRetry) {
        coverText.setText(text);
        coverButton.setVisibility(canRetry ? View.VISIBLE : View.INVISIBLE);
        cover.setVisibility(View.VISIBLE);
    }

    private void warnAboutOldWebView() {
        PackageInfo engine = WebView.getCurrentWebViewPackage();
        if (engine == null || engine.versionName == null) return;
        try {
            if (Integer.parseInt(engine.versionName.split("\\.")[0]) >= MIN_WEBVIEW) return;
        } catch (NumberFormatException unknown) {
            return;
        }
        new AlertDialog.Builder(this)
                .setMessage(R.string.old_webview)
                .setPositiveButton(android.R.string.ok, null)
                .show();
    }

    // --- The page ------------------------------------------------------------

    private final class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (isServer(request.getUrl())) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
            } catch (ActivityNotFoundException nothingOpensIt) {
                // Then the link does nothing, as in a browser.
            }
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            handler.removeCallbacks(sayWaking);
            handler.postDelayed(sayWaking, WAKING_NOTICE_MS);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            handler.removeCallbacks(sayWaking);
            if (failed) return;
            view.evaluateJavascript(PageBridge.SCRIPT, null);
            // While the server wakes up, its host may answer with a waiting page of its own.
            view.evaluateJavascript("document.getElementById('root') !== null", isGame -> {
                if (failed) return;
                if ("true".equals(isGame)) cover.setVisibility(View.GONE);
                else tryAgainSoon(R.string.waking);
            });
        }

        @Override
        public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
            // Turns of other players can take longer than the screen stays on.
            String room = roomIn(Uri.parse(url));
            view.setKeepScreenOn(room != null);
            // Android may end the app at any time without a word, so save it now.
            saveRoom(room);
            wantedUrl = urlOf(room);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) tryAgainSoon(R.string.offline);
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame()) tryAgainSoon(R.string.waking);
        }

        /** Android ends the page when memory is short. The app itself can go on with a new one. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view != web) return true;
            replaceWeb();
            long now = SystemClock.elapsedRealtime();
            boolean again = crashedAt != 0 && now - crashedAt < CRASH_AGAIN_MS;
            crashedAt = now;
            // An engine that keeps crashing must not keep the phone busy.
            if (again) tryAgainSoon(R.string.connecting);
            else retry();
            return true;
        }

        private void tryAgainSoon(int text) {
            failed = true;
            handler.removeCallbacks(sayWaking);
            handler.removeCallbacks(reload);
            handler.postDelayed(reload, RETRY_MS);
            showCover(text, true);
        }
    }
}
