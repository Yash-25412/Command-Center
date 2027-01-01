package app.commandcenter;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Command Center itself, full screen. Signing in here is what lets the widget in. */
public class MainActivity extends Activity {
    WebView web;
    LinearLayout bar;
    private boolean in, failed;
    private String told = ""; // what went wrong with the last paste, kept on screen

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout all = Ui.box(this, false);
        all.setFitsSystemWindows(true);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setWebChromeClient(new android.webkit.WebChromeClient()); // so the site's own "are you sure" boxes show
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (ours(r.getUrl()) || link(r.getUrl().toString()) != null || !r.isForMainFrame()) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException ignored) {}
                return true;
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap i) { failed = false; }
            @Override public void onPageFinished(WebView v, String url) { where(url); }
            @Override public void doUpdateVisitedHistory(WebView v, String url, boolean re) { where(url); }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) { failed = true; bar.removeAllViews(); say("Can't reach Command Center. Check your connection."); bar.addView(Ui.button(MainActivity.this, "Try again", true, x -> v.reload()), Ui.at(MainActivity.this, Ui.FILL, 48, 0, 12)); bar.setVisibility(View.VISIBLE); }
            }
        });
        bar = Ui.box(this, false);
        int p = Ui.dp(this, 18);
        bar.setPadding(p, p, p, p);
        bar.setBackgroundColor(getColor(R.color.panel));
        bar.setVisibility(View.GONE);
        all.addView(web, Ui.at(this, Ui.FILL, 0, 1, 0));
        all.addView(bar, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 0));
        setContentView(all);
        if (b == null || web.restoreState(b) == null) go(getIntent());
    }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); if (i.hasExtra("path") || i.getData() != null || Intent.ACTION_SEND.equals(i.getAction())) go(i); }

    private void go(Intent i) {
        String text = Intent.ACTION_SEND.equals(i.getAction()) ? i.getStringExtra(Intent.EXTRA_TEXT) : i.getDataString();
        String link = text == null ? null : link(text), path = i.getStringExtra("path");
        if (text != null && link == null) told = "That isn't a Command Center sign-in link.";
        web.loadUrl(link != null ? link : Net.site + (path != null && path.startsWith("/") ? path : "/"));
    }

    private static boolean ours(Uri u) { return "https".equals(u.getScheme()) && Uri.parse(Net.site).getHost().equals(u.getHost()); }
    private static final Pattern URL = Pattern.compile("https://[^\\s<>\"]+");
    /**
     * The page that signs in with the link found in some text, or null. Mail apps sometimes wrap links in
     * their own, so it looks inside those too. Only our own sign-in address is ever opened.
     */
    static String link(String text) {
        String t = text;
        for (int i = 0; i < 4; i++) {
            Matcher m = URL.matcher(t);
            while (m.find()) {
                Uri u = Uri.parse(m.group().replace("&amp;", "&"));
                String h = u.getHost(), p = u.getPath();
                if (h == null || p == null || u.getUserInfo() != null) continue;
                if (ours(u) && p.equals("/auth/callback")) return u.toString();
                // The link's own token signs in anywhere. Opening the link itself would need the browser that asked for it.
                if (h.endsWith(".supabase.co") && p.equals("/auth/v1/verify")) {
                    String token = u.getQueryParameter("token"), type = u.getQueryParameter("type");
                    if (token != null && type != null) return Net.site + "/auth/callback?token_hash=" + Uri.encode(token) + "&type=" + Uri.encode(type);
                }
            }
            t = Uri.decode(t).replaceAll("(?<=.)https://", " https://");
        }
        return null;
    }

    private void help() {
        bar.removeAllViews();
        if (!told.isEmpty()) { TextView t = Ui.text(this, told, 14, R.color.red); t.setLineSpacing(Ui.dp(this, 3), 1); t.setPadding(0, 0, 0, Ui.dp(this, 10)); t.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE); bar.addView(t); }
        say("In the email, press and hold the sign-in link and copy it. Then come back and tap Paste. Don't open it first, it only works once.");
        bar.addView(Ui.button(this, "Paste sign-in link", true, x -> paste()), Ui.at(this, Ui.FILL, 48, 0, 12));
    }
    private void say(String s) { TextView t = Ui.text(this, s, 14, R.color.ink); t.setLineSpacing(Ui.dp(this, 3), 1); bar.addView(t); }
    /** Shows the help that fits the page: signing in, then placing the widget. */
    private void where(String url) {
        Uri u = Uri.parse(url);
        if (failed || !ours(u) || u.getPath() == null || u.getPath().startsWith("/auth")) return;
        bar.removeAllViews();
        if (u.getPath().startsWith("/login")) {
            Store.state(this, "out"); // unsent changes stay, and go out after the next sign-in
            if (in) Board.draw(this);
            in = false;
            help();
            bar.setVisibility(View.VISIBLE);
            return;
        }
        if (!in) { in = true; CookieManager.getInstance().flush(); Store.state(this, ""); Net.kick(this); }
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        boolean ask = Board.count(this) == 0 && m.isRequestPinAppWidgetSupported() && !Store.prefs(this).getBoolean("asked", false);
        bar.setVisibility(ask ? View.VISIBLE : View.GONE);
        if (!ask) return;
        say("You're signed in. Put the widget on your home screen?");
        LinearLayout l = Ui.box(this, true);
        l.addView(Ui.button(this, "Add widget", true, x -> { done(); m.requestPinAppWidget(new ComponentName(this, Board.class), null, null); }), Ui.at(this, 0, 48, 1, 0));
        LinearLayout.LayoutParams q = Ui.at(this, 0, 48, 1, 0);
        q.leftMargin = Ui.dp(this, 8);
        l.addView(Ui.button(this, "Not now", false, x -> done()), q);
        bar.addView(l, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 12));
    }
    private void done() { Store.prefs(this).edit().putBoolean("asked", true).apply(); bar.setVisibility(View.GONE); }
    private void paste() {
        ClipData c = getSystemService(ClipboardManager.class).getPrimaryClip();
        CharSequence s = c == null || c.getItemCount() == 0 ? null : c.getItemAt(0).coerceToText(this);
        String link = s == null ? null : link(s.toString());
        if (link != null) {
            told = "";
            bar.removeAllViews();
            say("Signing you in\u2026");
            web.loadUrl(link);
            return;
        }
        Matcher m = s == null ? null : URL.matcher(s);
        told = s == null || s.toString().trim().isEmpty() ? "Nothing is copied yet."
            : m.find() ? "The copied link goes to " + Uri.parse(m.group()).getHost() + ", not to your sign-in."
            : "What you copied isn't a link. Press and hold the link itself and choose Copy link.";
        help();
    }

    // Changes made in here should be on the widget by the time the home screen shows.
    @Override protected void onStop() { super.onStop(); CookieManager.getInstance().flush(); if (in) Net.kick(this); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
