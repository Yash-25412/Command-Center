package app.commandcenter;

import static org.junit.Assert.*;
import android.content.Context;
import android.graphics.*;
import android.view.*;
import android.webkit.CookieManager;
import android.widget.*;
import java.io.*;
import org.json.*;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.*;

/** Draws the widget and sheets, and ticks against a local copy of the site. Run with -Dcc.site and -Dcc.cookie. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, qualifiers = "w393dp-h873dp-440dpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class Look {
    Context c;
    @Before public void up() {
        c = RuntimeEnvironment.getApplication();
        if (System.getProperty("cc.site").isEmpty()) return;
        Net.site = System.getProperty("cc.site");
        CookieManager.getInstance().setCookie(Net.site, System.getProperty("cc.cookie"));
    }
    View widget(boolean full, int w, int h, String name) throws Exception {
        FrameLayout f = new android.appwidget.AppWidgetHostView(c);
        View v = Board.build(c, full).apply(c, f);
        f.addView(v);
        shot(f, w, h, name);
        return v;
    }
    void shot(View v, int w, int h, String name) throws Exception {
        int W = Ui.dp(c, w), H = Ui.dp(c, h);
        v.measure(View.MeasureSpec.makeMeasureSpec(W, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(H, View.MeasureSpec.EXACTLY));
        v.layout(0, 0, W, H);
        Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
        v.measure(View.MeasureSpec.makeMeasureSpec(W, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(H, View.MeasureSpec.EXACTLY));
        v.layout(0, 0, W, H);
        Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas k = new Canvas(b);
        k.drawColor(0xFF55606A);
        v.draw(k);
        new File("/home/claude/shots").mkdirs();
        try (OutputStream o = new FileOutputStream("/home/claude/shots/" + name + ".png")) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
    }
    JSONObject work() throws Exception { return Store.view(c).getJSONObject("cockpit"); }
    JSONObject body() throws Exception { return Store.view(c).getJSONObject("athlete"); }
    JSONObject row(String id) throws Exception { JSONArray a = work().getJSONArray("rows"); for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).optString("id").equals(id)) return a.getJSONObject(i); return null; }

    @Test public void all() throws Exception {
        Assume.assumeFalse(System.getProperty("cc.site").isEmpty());
        widget(true, 360, 380, "0-loading");
        assertTrue(Net.sync(c));
        int left = work().getInt("left");
        widget(true, 360, 380, "1-cockpit"); widget(false, 360, 180, "2-short"); widget(true, 280, 260, "3-narrow");
        // tick: shown before it is sent, then kept by the site, then undone
        JSONArray rows = work().getJSONArray("rows"); String id = null;
        for (int i = 0; i < rows.length(); i++) if (rows.getJSONObject(i).optString("kind").equals("task") && rows.getJSONObject(i).getBoolean("tick")) { id = rows.getJSONObject(i).getString("id"); break; }
        Store.add(c, new JSONObject().put("do", "done").put("id", id));
        assertEquals(left - 1, work().getInt("left")); assertTrue(row(id).getBoolean("on"));
        widget(true, 317, 317, "4-ticked");
        String good = Net.site; Net.site = "http://localhost:1"; CookieManager.getInstance().setCookie(Net.site, System.getProperty("cc.cookie"));
        assertFalse(Net.sync(c)); assertEquals(1, Store.queue(c).length());
        widget(true, 360, 380, "5-offline");
        Net.site = good; assertTrue(Net.sync(c)); assertEquals(0, Store.queue(c).length()); assertTrue(row(id).getBoolean("on")); assertEquals(left - 1, work().getInt("left"));
        Store.add(c, new JSONObject().put("do", "undo").put("id", id)); assertTrue(Net.sync(c)); assertFalse(row(id).getBoolean("on")); assertEquals(left, work().getInt("left"));
        // athlete
        Store.athlete(c, true);
        for (int i = 0; i < 3; i++) Store.add(c, new JSONObject().put("do", "step").put("day", body().getString("day")).put("sid", body().getString("sid")).put("i", i).put("on", true));
        Store.add(c, new JSONObject().put("do", "food").put("day", body().getString("day")).put("items", new JSONObject().put("oats", 2).put("banana", 1).put("whey", 2).put("milk", 1)));
        Store.add(c, new JSONObject().put("do", "food").put("day", body().getString("day")).put("id", "broccoli").put("d", 1.5));
        int kcal = body().getInt("kcal"), p = body().getInt("p");
        assertTrue(Net.sync(c)); assertEquals(3, body().getInt("done")); assertEquals(kcal, body().getInt("kcal")); assertEquals(p, body().getInt("p"));
        ListView l = widget(true, 317, 317, "6-athlete").findViewById(R.id.list); assertTrue(l.getCount() > 10);
        widget(false, 360, 180, "7-athlete-short"); widget(true, 360, 1100, "8-athlete-long"); widget(true, 280, 300, "9-athlete-narrow");
        // a tap on a row goes through TapActivity
        android.content.Intent t = new android.content.Intent().putExtra("do", "step").putExtra("day", body().getString("day")).putExtra("sid", body().getString("sid")).putExtra("i", 4).putExtra("on", true);
        Robolectric.buildActivity(TapActivity.class, t).create(); assertEquals(4, body().getInt("done"));
        // sheets
        sheet("food", "", "a-food"); sheet("add", "", "b-add"); sheet("task", id, "c-task");
        for (int i = 0; i < rows.length(); i++) if (rows.getJSONObject(i).has("tick") && !rows.getJSONObject(i).getBoolean("tick")) { sheet("task", rows.getJSONObject(i).getString("id"), "d-held"); break; }
        // signed out
        Store.state(c, "out"); widget(true, 360, 380, "e-out");
    }
    void sheet(String what, String id, String name) throws Exception {
        SheetActivity a = Robolectric.buildActivity(SheetActivity.class, SheetActivity.open(c, what, id)).setup().get();
        shot(a.getWindow().getDecorView(), 393, 780, name);
        if (what.equals("add")) { ((ViewGroup) a.sheet.getChildAt(0)).getChildAt(1).performClick(); shot(a.getWindow().getDecorView(), 393, 780, name + "-update"); }
    }
    @Test public void links() {
        Net.site = "https://command-center-one-lime.vercel.app";
        String want = Net.site + "/auth/callback?token_hash=pkce_1&type=magiclink", raw = "https://abc.supabase.co/auth/v1/verify?token=pkce_1&type=magiclink&redirect_to=" + Net.site + "/auth/callback";
        for (String t : new String[] {raw, "Sign in: " + raw, raw.replace("&", "&amp;"), "https://www.google.com/url?q=" + android.net.Uri.encode(raw) + "&sa=D", "https://safe.example.com/?u=" + android.net.Uri.encode(android.net.Uri.encode(raw))}) assertEquals(t, want, MainActivity.link(t));
        assertNotNull(MainActivity.link("Sign in: https://abc.supabase.co/auth/v1/verify?token=pkce_1&type=magiclink&redirect_to=x"));
        assertNotNull(MainActivity.link("https://command-center-one-lime.vercel.app/auth/callback?code=1"));
        for (String bad : new String[] {"https://evil.com/auth/callback?code=1", "http://command-center-one-lime.vercel.app/auth/callback", "https://command-center-one-lime.vercel.app.evil.com/auth/callback", "https://command-center-one-lime.vercel.app@evil.com/auth/callback", "hello", "https://supabase.co.evil.com/auth/v1/verify"}) assertNull(bad, MainActivity.link(bad));
    }
    @Test public void paste() throws Exception {
        Net.site = "https://command-center-one-lime.vercel.app";
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        a.web.getWebViewClient().onPageFinished(a.web, Net.site + "/login");
        android.content.ClipboardManager b = a.getSystemService(android.content.ClipboardManager.class);
        String[][] T = {{null, "Nothing is copied"}, {"hello", "isn't a link"}, {"https://click.example.com/abc", "click.example.com"}};
        for (String[] t : T) {
            if (t[0] != null) b.setPrimaryClip(android.content.ClipData.newPlainText("", t[0]));
            a.bar.getChildAt(a.bar.getChildCount() - 1).performClick();
            assertTrue(((TextView) a.bar.getChildAt(0)).getText().toString().contains(t[1]));
        }
        shot(a.bar, 393, 190, "f-paste");
        b.setPrimaryClip(android.content.ClipData.newPlainText("", "https://abc.supabase.co/auth/v1/verify?token=pkce_1&type=magiclink&redirect_to=x"));
        a.bar.getChildAt(a.bar.getChildCount() - 1).performClick();
        assertEquals(Net.site + "/auth/callback?token_hash=pkce_1&type=magiclink", Shadows.shadowOf(a.web).getLastLoadedUrl());
    }
}
