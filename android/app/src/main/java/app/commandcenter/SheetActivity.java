package app.commandcenter;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.BaseAdapter;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The sheet that slides over the home screen for anything that needs typing or a list. */
public class SheetActivity extends Activity {
    static Intent open(Context c, String what, String id) {
        return new Intent(c, SheetActivity.class).setData(android.net.Uri.parse("sheet:" + what)).putExtra("what", what).putExtra("id", id == null ? "" : id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
    }
    LinearLayout sheet;
    private String kind = "Task";

    @Override protected void onCreate(Bundle b) { super.onCreate(b); build(); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); build(); }

    private void build() {
        FrameLayout back = new FrameLayout(this);
        back.setFitsSystemWindows(true);
        back.setOnClickListener(v -> finish());
        sheet = Ui.box(this, false);
        sheet.setBackgroundResource(R.drawable.sheet);
        sheet.setPadding(Ui.dp(this, 20), Ui.dp(this, 22), Ui.dp(this, 20), Ui.dp(this, 20));
        sheet.setClickable(true);
        back.addView(sheet, new FrameLayout.LayoutParams(Ui.FILL, Ui.WRAP, Gravity.BOTTOM));
        setContentView(back);
        JSONObject v = Store.view(this);
        if (v == null || Store.state(this).equals("out")) { startActivity(new Intent(this, MainActivity.class)); finish(); return; }
        try {
            String what = getIntent().getStringExtra("what"), id = getIntent().getStringExtra("id");
            if ("food".equals(what)) food(v.getJSONObject("athlete"), id);
            else if ("task".equals(what)) task(v.getJSONObject("cockpit"), id);
            else add(v.getJSONObject("cockpit"));
        } catch (JSONException e) { finish(); }
    }

    private void send(JSONObject op, boolean close) {
        Store.add(this, op);
        Board.draw(this);
        Net.kick(this);
        if (close) { Toast.makeText(this, Store.state(this).equals("off") ? "Kept on the phone, sends when you're online" : "Saved", Toast.LENGTH_SHORT).show(); finish(); }
    }
    private static JSONObject op(Object... kv) {
        try { JSONObject o = new JSONObject(); for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]); return o; } catch (JSONException e) { throw new IllegalStateException(e); }
    }
    private void type(EditText e) { e.requestFocus(); getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE | WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE); }

    /* ---------- one task ---------- */
    private void task(JSONObject v, String id) throws JSONException {
        JSONArray rows = v.getJSONArray("rows");
        JSONObject r = null;
        for (int i = 0; i < rows.length(); i++) if (rows.getJSONObject(i).optString("id").equals(id)) r = rows.getJSONObject(i);
        if (r == null) { finish(); return; }
        sheet.addView(Ui.cap(this, r.getString("sub")));
        TextView t = Ui.text(this, r.getString("title"), 20, R.color.ink);
        t.setMaxLines(3);
        sheet.addView(t, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 8));
        if (!r.optString("more").isEmpty()) { TextView m = Ui.text(this, r.getString("more"), 14, R.color.sub); m.setMaxLines(4); m.setEllipsize(android.text.TextUtils.TruncateAt.END); sheet.addView(m, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 8)); }
        EditText e = Ui.field(this, "What happened, or what it changed", true);
        sheet.addView(e, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 18));
        JSONArray acts = r.optJSONArray("acts");
        LinearLayout line = null;
        for (int i = 0; acts != null && i < acts.length(); i++) {
            JSONObject a = acts.getJSONObject(i);
            String need = a.getString("text"), act = a.getString("do"), due = r.optString("due");
            if (i % 2 == 0) { line = Ui.box(this, true); sheet.addView(line, Ui.at(this, Ui.FILL, Ui.WRAP, 0, i == 0 ? 14 : 8)); }
            LinearLayout.LayoutParams p = Ui.at(this, 0, 48, 1, 0);
            if (i % 2 == 1) p.leftMargin = Ui.dp(this, 8);
            line.addView(Ui.button(this, a.getString("label"), i == 0, x -> {
                String s = e.getText().toString().trim();
                if (need.equals("need") && s.isEmpty()) { Toast.makeText(this, "Write a line first", Toast.LENGTH_SHORT).show(); type(e); return; }
                JSONObject o = op("do", act, "id", id, "text", s);
                // Words typed before a button that takes none are still worth keeping.
                if (need.equals("no") && !s.isEmpty()) Store.add(this, op("do", "log", "id", id, "text", s));
                if (act.equals("run")) try { o.put("due", due); } catch (JSONException ignored) {}
                send(o, true);
            }), p);
        }
        TextView full = Ui.text(this, "Open in the app", 14, R.color.sub);
        full.setGravity(Gravity.CENTER);
        full.setOnClickListener(x -> { startActivity(new Intent(this, MainActivity.class).putExtra("path", "/tasks?task=" + id)); finish(); });
        sheet.addView(full, Ui.at(this, Ui.FILL, 44, 0, 8));
    }

    /* ---------- something new ---------- */
    private void add(JSONObject v) throws JSONException {
        sheet.removeAllViews();
        LinearLayout tabs = Ui.box(this, true);
        tabs.setBackgroundResource(R.drawable.pill);
        int q = Ui.dp(this, 4);
        tabs.setPadding(q, q, q, q);
        for (String k : new String[] {"Task", "Update", "Reminder", "Note"}) {
            TextView t = Ui.text(this, k, 14, k.equals(kind) ? R.color.bg : R.color.sub);
            t.setGravity(Gravity.CENTER);
            if (k.equals(kind)) t.setBackgroundResource(R.drawable.pill_on);
            t.setSelected(k.equals(kind));
            t.setOnClickListener(x -> { kind = k; try { add(v); } catch (JSONException e) { finish(); } });
            tabs.addView(t, Ui.at(this, 0, 40, 1, 0));
        }
        sheet.addView(tabs, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 0));
        if (kind.equals("Update")) { update(v); return; }
        boolean task = kind.equals("Task"), note = kind.equals("Note");
        EditText e = Ui.field(this, task ? "Jyoti: fix GRN report by Tue" : note ? "Anything to sort out later" : "Call the vendor on Friday", note), pr = Ui.field(this, "What problem does it solve?", true);
        sheet.addView(e, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 14));
        if (task) sheet.addView(pr, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 8));
        sheet.addView(Ui.button(this, task ? "Add task" : note ? "Save note" : "Add reminder", true, x -> {
            String s = e.getText().toString().trim();
            if (s.isEmpty()) { type(e); return; }
            send(op("do", task ? "addTask" : note ? "addNote" : "addRem", "text", s, "problem", pr.getText().toString().trim()), true);
        }), Ui.at(this, Ui.FILL, 50, 0, 14));
        type(e);
    }

    /** Log on any open task: find it, then write. */
    private void update(JSONObject v) throws JSONException {
        List<JSONObject> all = list(v.getJSONArray("open")), shown = new ArrayList<>(all);
        EditText find = Ui.field(this, "Find a task", false);
        sheet.addView(find, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 14));
        ListView l = lv();
        BaseAdapter a = new Rows(shown) {
            @Override View row(JSONObject r, View old) {
                LinearLayout b = Ui.box(SheetActivity.this, false);
                b.setGravity(Gravity.CENTER_VERTICAL);
                b.setMinimumHeight(Ui.dp(SheetActivity.this, 56));
                b.addView(Ui.line(Ui.text(SheetActivity.this, r.optString("title"), 15, R.color.ink)));
                if (!r.optString("who").isEmpty()) b.addView(Ui.text(SheetActivity.this, r.optString("who"), 12, R.color.sub));
                return b;
            }
        };
        l.setAdapter(a);
        sheet.addView(l, Ui.at(this, Ui.FILL, 300, 0, 8));
        filter(find, all, shown, a, "title", "who");
        l.setOnItemClickListener((p, x, i, k) -> write(shown.get(i)));
    }
    private void write(JSONObject t) {
        sheet.removeAllViews();
        sheet.addView(Ui.cap(this, "Update"));
        TextView n = Ui.text(this, t.optString("title"), 20, R.color.ink);
        n.setMaxLines(3);
        sheet.addView(n, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 8));
        EditText e = Ui.field(this, "Waiting on Aakar till Friday", true);
        sheet.addView(e, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 18));
        sheet.addView(Ui.button(this, "Log update", true, x -> { String s = e.getText().toString().trim(); if (s.isEmpty()) type(e); else send(op("do", "log", "id", t.optString("id"), "text", s), true); }), Ui.at(this, Ui.FILL, 50, 0, 14));
        type(e);
    }

    /* ---------- food ---------- */
    private void food(JSONObject first, String id) throws JSONException {
        String day = first.getString("day");
        JSONObject[] v = {first};
        LinearLayout top = Ui.box(this, true);
        ImageView num = new ImageView(this);
        TextView cap = Ui.cap(this, "");
        top.addView(num, Ui.at(this, Ui.WRAP, Ui.WRAP, 0, 0));
        LinearLayout.LayoutParams cp = Ui.at(this, 0, Ui.WRAP, 1, 0);
        cp.leftMargin = Ui.dp(this, 12);
        cap.setLineSpacing(Ui.dp(this, 3), 1);
        top.addView(cap, cp);
        LinearLayout.LayoutParams dp = Ui.at(this, Ui.WRAP, 44, 0, 0);
        top.addView(Ui.button(this, "Done", false, x -> finish()), dp);
        sheet.addView(top, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 0));
        Runnable head = () -> { num.setImageBitmap(Dots.text(this, v[0].optString("kcal"), "", 34)); cap.setText(("of " + v[0].optInt("kcalT") + " kcal\n" + v[0].optInt("p") + " of " + v[0].optInt("pT") + " g protein").toUpperCase()); };
        head.run();
        EditText find = Ui.field(this, "Find a food or meal", false);
        sheet.addView(find, Ui.at(this, Ui.FILL, Ui.WRAP, 0, 16));

        List<JSONObject> all = new ArrayList<>(), shown;
        for (JSONObject e : list(first.getJSONArray("eaten"))) { JSONObject f = Store.food(first, e.getString("id")); if (f != null) all.add(new JSONObject(f.toString()).put("group", "Eaten today")); }
        for (JSONObject m : list(first.getJSONArray("meals"))) all.add(m.put("group", "Meals"));
        List<String> seen = new ArrayList<>();
        for (JSONObject f : all) if (f.has("id")) seen.add(f.getString("id"));
        for (JSONObject f : list(first.getJSONArray("foods"))) if (!seen.contains(f.getString("id"))) all.add(f);
        shown = new ArrayList<>(all);
        ListView l = lv();
        Rows[] ad = {null};
        java.util.function.Consumer<JSONObject> eat = o -> {
            send(o, false);
            try { v[0] = Store.view(this).getJSONObject("athlete"); } catch (JSONException ignored) {}
            head.run();
            ad[0].notifyDataSetChanged();
        };
        ad[0] = new Rows(shown) {
            @Override View row(JSONObject r, View old) {
                Context c = SheetActivity.this;
                LinearLayout out = Ui.box(c, false), b = Ui.box(c, true), words = Ui.box(c, false);
                int i = shown.indexOf(r);
                if (i == 0 || !shown.get(i - 1).optString("group").equals(r.optString("group"))) { TextView h = Ui.cap(c, r.optString("group")); h.setPadding(0, Ui.dp(c, 14), 0, Ui.dp(c, 4)); out.addView(h); }
                b.setMinimumHeight(Ui.dp(c, 54));
                boolean meal = r.has("items");
                words.addView(Ui.line(Ui.text(c, r.optString("name"), 15, R.color.ink)));
                if (!meal) words.addView(Ui.line(Ui.text(c, r.optString("serving") + " · " + Math.round(r.optDouble("kcal")) + " kcal · " + Store.qty(r.optDouble("p")) + " g protein", 12, R.color.sub)));
                b.addView(words, Ui.at(c, 0, Ui.WRAP, 1, 0));
                if (meal) b.addView(Ui.icon(c, R.drawable.plus, "Add " + r.optString("name"), x -> { eat.accept(op("do", "food", "day", day, "items", r.optJSONObject("items"))); Toast.makeText(c, "Meal added", Toast.LENGTH_SHORT).show(); }), Ui.at(c, 46, 46, 0, 0));
                else {
                    String f = r.optString("id");
                    double q = 0;
                    try { q = Store.eaten(v[0], f); } catch (JSONException ignored) {}
                    if (q > 0) {
                        b.addView(Ui.icon(c, R.drawable.minus, "One less " + r.optString("name"), x -> eat.accept(op("do", "food", "day", day, "id", f, "d", -1))), Ui.at(c, 46, 46, 0, 0));
                        TextView n = Ui.text(c, Store.qty(q), 16, R.color.ink);
                        n.setGravity(Gravity.CENTER);
                        n.setMinWidth(Ui.dp(c, 26));
                        b.addView(n);
                    }
                    b.addView(Ui.icon(c, R.drawable.plus, "One more " + r.optString("name"), x -> eat.accept(op("do", "food", "day", day, "id", f, "d", 1))), Ui.at(c, 46, 46, 0, 0));
                    words.setOnClickListener(x -> amount(r, v[0], day, eat));
                    words.setContentDescription("Set the amount of " + r.optString("name"));
                }
                out.addView(b);
                return out;
            }
        };
        l.setAdapter(ad[0]);
        sheet.addView(l, Ui.at(this, Ui.FILL, Math.min(460, (int) (getResources().getConfiguration().screenHeightDp * 0.55)), 0, 4));
        filter(find, all, shown, ad[0], "name", "group");
        if (id != null && !id.isEmpty()) { JSONObject f = Store.food(first, id); if (f != null) amount(f, first, day, eat); }
    }

    /** An exact amount, in grams or ml when the food has a weight, else in servings. */
    private void amount(JSONObject f, JSONObject v, String day, java.util.function.Consumer<JSONObject> eat) {
        double g = f.optDouble("g", 0), now;
        try { now = Store.eaten(v, f.getString("id")); } catch (JSONException e) { return; }
        EditText e = Ui.field(this, g > 0 ? "0" : "0", false);
        e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        if (now > 0) e.setText(Store.qty(g > 0 ? Math.round(now * g) : now));
        e.setSelectAllOnFocus(true);
        FrameLayout wrap = new FrameLayout(this);
        int p = Ui.dp(this, 22);
        wrap.setPadding(p, p / 2, p, 0);
        wrap.addView(e);
        AlertDialog d = new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle(f.optString("name")).setMessage(g > 0 ? "Amount eaten today, in " + (f.optString("unit").equals("ml") ? "ml" : "grams") : "Servings eaten today (" + f.optString("serving") + ")").setView(wrap)
            .setPositiveButton("Save", (x, y) -> {
                double n;
                try { n = Double.parseDouble(e.getText().toString().trim()); } catch (NumberFormatException z) { return; }
                double by = Store.round((g > 0 ? n / g : n) - now);
                if (by != 0) eat.accept(op("do", "food", "day", day, "id", f.optString("id"), "d", by));
            }).setNegativeButton("Cancel", null).create();
        d.show();
        e.requestFocus();
        d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
    }

    /* ---------- lists ---------- */
    private abstract static class Rows extends BaseAdapter {
        final List<JSONObject> shown;
        Rows(List<JSONObject> shown) { this.shown = shown; }
        abstract View row(JSONObject r, View old);
        @Override public int getCount() { return shown.size(); }
        @Override public Object getItem(int i) { return shown.get(i); }
        @Override public long getItemId(int i) { return i; }
        @Override public View getView(int i, View old, ViewGroup p) { return row(shown.get(i), old); }
    }
    private ListView lv() { ListView l = new ListView(this); l.setDivider(null); l.setVerticalScrollBarEnabled(false); l.setItemsCanFocus(true); return l; }
    private static List<JSONObject> list(JSONArray a) throws JSONException { List<JSONObject> l = new ArrayList<>(); for (int i = 0; i < a.length(); i++) l.add(a.getJSONObject(i)); return l; }
    private static void filter(EditText e, List<JSONObject> all, List<JSONObject> shown, BaseAdapter a, String... keys) {
        e.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int i, int j, int k) {}
            @Override public void onTextChanged(CharSequence s, int i, int j, int k) {}
            @Override public void afterTextChanged(Editable s) {
                String q = s.toString().trim().toLowerCase();
                shown.clear();
                for (JSONObject o : all) { boolean hit = false; for (String k : keys) hit |= o.optString(k).toLowerCase().contains(q); if (hit) shown.add(o); }
                a.notifyDataSetChanged();
            }
        });
    }
}
