package app.commandcenter;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The home-screen widget. */
public class Board extends AppWidgetProvider {
    static final String TAB0 = "app.commandcenter.COCKPIT", TAB1 = "app.commandcenter.ATHLETE", REFRESH = "app.commandcenter.REFRESH";
    private static final int MAX = 80;

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c); Net.kick(c); }
    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (TAB0.equals(a) || TAB1.equals(a)) { Store.athlete(c, TAB1.equals(a)); draw(c); if (stale(c)) Net.kick(c); }
        else if (REFRESH.equals(a)) Net.kick(c);
        else super.onReceive(c, i);
    }
    private static boolean stale(Context c) { JSONObject v = Store.view(c); return v == null || !v.optString("today").equals(Store.today()); }

    static int count(Context c) { return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, Board.class)).length; }
    static void draw(Context c) {
        if (count(c) == 0) return;
        AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c, Board.class),
            new RemoteViews(Map.of(new SizeF(200, 100), build(c, false), new SizeF(200, 250), build(c, true))));
    }

    static RemoteViews build(Context c, boolean full) {
        RemoteViews w = new RemoteViews(c.getPackageName(), full ? R.layout.w_full : R.layout.w_short);
        boolean ath = Store.athlete(c);
        for (int i = 0; i < 2; i++) {
            int id = i == 0 ? R.id.tab0 : R.id.tab1;
            boolean on = ath == (i == 1);
            w.setInt(id, "setBackgroundResource", on ? R.drawable.pill_on : 0);
            w.setColor(id, "setTextColor", on ? R.color.bg : R.color.sub);
            w.setContentDescription(id, (i == 0 ? "Cockpit" : "Athlete") + (on ? ", showing" : ""));
            w.setOnClickPendingIntent(id, PendingIntent.getBroadcast(c, 10 + i, new Intent(c, Board.class).setAction(i == 0 ? TAB0 : TAB1), PendingIntent.FLAG_IMMUTABLE));
        }
        w.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(c, 12, new Intent(c, Board.class).setAction(REFRESH), PendingIntent.FLAG_IMMUTABLE));
        w.setOnClickPendingIntent(R.id.add, PendingIntent.getActivity(c, ath ? 14 : 13, SheetActivity.open(c, ath ? "food" : "add", ""), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        w.setContentDescription(R.id.add, ath ? "Log food" : "Add or log something");

        JSONObject v = Store.view(c);
        boolean out = Store.state(c).equals("out");
        if (v == null || out) return blank(c, w, out ? "Sign in to Command Center\nTap here to open the app" : Store.state(c).equals("off") ? "Can't reach Command Center\nTap to try again" : "Loading", out);
        try {
            RemoteViews.RemoteCollectionItems.Builder rows = new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(false).setViewTypeCount(4);
            if (ath) athlete(c, w, v.getJSONObject("athlete"), rows, full); else cockpit(c, w, v.getJSONObject("cockpit"), rows, full);
            w.setRemoteAdapter(R.id.list, rows.build());
            w.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, 20, new Intent(c, TapActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION), PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        } catch (JSONException e) { return blank(c, w, "This view needs a newer version of the app", false); }
        w.setViewVisibility(R.id.list, View.VISIBLE);
        w.setViewVisibility(R.id.empty, View.GONE);
        return w;
    }

    private static RemoteViews blank(Context c, RemoteViews w, String say, boolean out) {
        w.setViewVisibility(R.id.list, View.GONE);
        w.setViewVisibility(R.id.empty, View.VISIBLE);
        w.setViewVisibility(R.id.hero, View.GONE);
        w.setViewVisibility(R.id.num, View.GONE);
        w.setViewVisibility(R.id.line, View.GONE);
        w.setTextViewText(R.id.empty, say);
        w.setOnClickPendingIntent(R.id.empty, out ? PendingIntent.getActivity(c, 15, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE)
            : PendingIntent.getBroadcast(c, 12, new Intent(c, Board.class).setAction(REFRESH), PendingIntent.FLAG_IMMUTABLE));
        return w;
    }

    /** What needs saying first: something not saved, waiting, or from an earlier day. Else the usual line. */
    private static void line(Context c, RemoteViews w, String usual) {
        int n = Store.queue(c).length();
        String note = Store.note(c);
        boolean off = Store.state(c).equals("off");
        boolean bad = !note.isEmpty() || off;
        w.setTextViewText(R.id.line, !note.isEmpty() ? note : off ? (n > 0 ? n + (n == 1 ? " change" : " changes") + " waiting for a connection" : "No connection, showing the last update") : usual);
        w.setColor(R.id.line, "setTextColor", bad ? R.color.red : R.color.sub);
        w.setViewVisibility(R.id.line, View.VISIBLE);
    }
    private static String two(int n) { return n < 10 ? "0" + n : String.valueOf(n); }

    private static void cockpit(Context c, RemoteViews w, JSONObject v, RemoteViews.RemoteCollectionItems.Builder rows, boolean full) throws JSONException {
        int left = v.getInt("left"), done = v.getInt("done");
        w.setImageViewBitmap(R.id.num, Dots.text(c, two(left), "", full ? 46 : 26));
        w.setContentDescription(R.id.num, left + " left today");
        if (full) {
            w.setTextViewText(R.id.cap, left == 0 ? "All clear" : "Left today");
            w.setImageViewBitmap(R.id.num2, Dots.grid(c, done, done + left, 46));
            w.setContentDescription(R.id.num2, done + " of " + (done + left) + " cleared");
            w.setTextViewText(R.id.cap2, done + " of " + (done + left) + " cleared");
            line(c, w, v.getString("line"));
        }
        JSONArray a = v.getJSONArray("rows");
        long k = 0;
        if (a.length() == 0) head(c, rows, k++, "Nothing due today", false);
        for (int i = 0; i < a.length() && i < MAX; i++) {
            JSONObject r = a.getJSONObject(i);
            if (r.has("h")) { head(c, rows, k++, r.getString("h"), r.optBoolean("red")); continue; }
            boolean on = r.getBoolean("on"), red = r.optString("tone").equals("red"), rem = r.getString("kind").equals("rem"), tick = r.getBoolean("tick");
            RemoteViews x = row(c, r.getString("title"), r.getString("sub"), on, red);
            if (tick || on) {
                Intent t = new Intent().putExtra("do", rem ? "rem" : on ? "undo" : r.getString("kind").equals("run") ? "run" : "done").putExtra("id", r.getString("id")).putExtra("on", !on);
                if (r.getString("kind").equals("run")) t.putExtra("due", r.optString("due"));
                x.setOnClickFillInIntent(R.id.tick, t);
                x.setContentDescription(R.id.tick, (on ? "Undo " : "Tick off ") + r.getString("title"));
                if (rem || on) { x.setOnClickFillInIntent(R.id.body, t); x.setViewVisibility(R.id.go, View.GONE); }
            } else { // someone else has it: nothing to tick, open it instead
                x.setImageViewResource(R.id.tick, R.drawable.held);
                x.setContentDescription(R.id.tick, "Open " + r.getString("title"));
                x.setOnClickFillInIntent(R.id.tick, new Intent().putExtra("sheet", "task").putExtra("id", r.getString("id")));
            }
            if (!rem && !on) x.setOnClickFillInIntent(R.id.row, new Intent().putExtra("sheet", "task").putExtra("id", r.getString("id")));
            rows.addItem(k++, x);
        }
    }

    private static void athlete(Context c, RemoteViews w, JSONObject v, RemoteViews.RemoteCollectionItems.Builder rows, boolean full) throws JSONException {
        int done = v.getInt("done"), total = v.getInt("total"), kcal = v.getInt("kcal");
        String day = v.getString("day");
        w.setImageViewBitmap(R.id.num, Dots.text(c, two(done), full ? "/" + total : "", full ? 46 : 26));
        w.setContentDescription(R.id.num, done + " of " + total + " steps done");
        if (full) {
            w.setTextViewText(R.id.cap, v.getString("name"));
            w.setImageViewBitmap(R.id.num2, Dots.text(c, String.valueOf(kcal), "", 28));
            w.setContentDescription(R.id.num2, kcal + " calories eaten");
            w.setTextViewText(R.id.cap2, "of " + v.getInt("kcalT") + " kcal");
            line(c, w, v.getString("label") + " · Protein " + v.getInt("p") + " of " + v.getInt("pT") + " g");
        }
        long k = 0;
        head(c, rows, k++, (full ? "" : v.getString("name") + " · ") + "Today's session", false);
        JSONArray s = v.getJSONArray("steps");
        for (int i = 0; i < s.length(); i++) {
            JSONObject e = s.getJSONObject(i);
            boolean on = e.getBoolean("on");
            RemoteViews x = row(c, e.getString("name"), e.getString("rx"), on, false);
            x.setViewVisibility(R.id.go, View.GONE);
            x.setContentDescription(R.id.tick, on ? "Done" : "Not done");
            x.setOnClickFillInIntent(R.id.row, new Intent().putExtra("do", "step").putExtra("day", day).putExtra("sid", v.getString("sid")).putExtra("i", e.getInt("i")).putExtra("on", !on));
            rows.addItem(k++, x);
        }
        head(c, rows, k++, full ? "Fuel" : "Fuel · " + kcal + " of " + v.getInt("kcalT") + " kcal", false);
        JSONArray eaten = v.getJSONArray("eaten");
        for (int i = 0; i < eaten.length(); i++) {
            JSONObject e = eaten.getJSONObject(i), f = Store.food(v, e.getString("id"));
            if (f == null) continue;
            double q = e.getDouble("q");
            RemoteViews x = new RemoteViews(c.getPackageName(), R.layout.i_food);
            x.setTextViewText(R.id.title, f.getString("name"));
            x.setTextViewText(R.id.sub, f.getString("serving") + " · " + Math.round(q * f.getDouble("kcal")) + " kcal");
            x.setTextViewText(R.id.qty, Store.qty(q));
            x.setOnClickFillInIntent(R.id.less, food(day, e.getString("id"), -1));
            x.setOnClickFillInIntent(R.id.plus, food(day, e.getString("id"), 1));
            x.setContentDescription(R.id.less, "One less " + f.getString("name"));
            x.setContentDescription(R.id.plus, "One more " + f.getString("name"));
            x.setOnClickFillInIntent(R.id.body, new Intent().putExtra("sheet", "food").putExtra("id", e.getString("id")));
            rows.addItem(k++, x);
        }
        RemoteViews b = new RemoteViews(c.getPackageName(), R.layout.i_btn);
        b.setTextViewText(R.id.title, "Log food");
        b.setOnClickFillInIntent(R.id.title, new Intent().putExtra("sheet", "food"));
        rows.addItem(k, b);
    }
    private static Intent food(String day, String id, double d) { return new Intent().putExtra("do", "food").putExtra("day", day).putExtra("id", id).putExtra("d", d); }

    private static void head(Context c, RemoteViews.RemoteCollectionItems.Builder rows, long k, String text, boolean red) {
        RemoteViews x = new RemoteViews(c.getPackageName(), R.layout.i_head);
        x.setTextViewText(R.id.title, text);
        x.setColor(R.id.title, "setTextColor", red ? R.color.red : R.color.sub);
        rows.addItem(k, x);
    }
    private static RemoteViews row(Context c, String title, String sub, boolean on, boolean red) {
        RemoteViews x = new RemoteViews(c.getPackageName(), R.layout.i_row);
        x.setTextViewText(R.id.title, title);
        x.setColor(R.id.title, "setTextColor", on ? R.color.sub : R.color.ink);
        x.setInt(R.id.title, "setPaintFlags", on ? 17 : 1); // 16 is the line through finished things
        x.setTextViewText(R.id.sub, sub);
        x.setViewVisibility(R.id.sub, sub.isEmpty() ? View.GONE : View.VISIBLE);
        x.setColor(R.id.sub, "setTextColor", red && !on ? R.color.red : R.color.sub);
        x.setImageViewResource(R.id.tick, on ? R.drawable.ring_on : red ? R.drawable.ring_red : R.drawable.ring);
        x.setViewVisibility(R.id.go, View.VISIBLE);
        return x;
    }
}
