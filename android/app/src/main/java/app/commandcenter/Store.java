package app.commandcenter;

import android.content.Context;
import android.content.SharedPreferences;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** What the phone remembers: the last view from the site, and the changes still waiting to be sent. */
final class Store {
    private Store() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("board", Context.MODE_PRIVATE); }
    static boolean athlete(Context c) { return prefs(c).getBoolean("athlete", false); }
    static void athlete(Context c, boolean on) { prefs(c).edit().putBoolean("athlete", on).commit(); }
    /** "" when fine, "out" when signed out, "off" when the site could not be reached. */
    static String state(Context c) { return prefs(c).getString("state", ""); }
    static void state(Context c, String s) { prefs(c).edit().putString("state", s).commit(); }
    static String note(Context c) { return prefs(c).getString("note", ""); }
    static String today() { return LocalDate.now(ZoneId.of("Asia/Kolkata")).toString(); }

    static JSONObject view(Context c) {
        try { String s = prefs(c).getString("view", null); return s == null ? null : new JSONObject(s); } catch (JSONException e) { return null; }
    }
    static JSONArray queue(Context c) {
        try { return new JSONArray(prefs(c).getString("queue", "[]")); } catch (JSONException e) { return new JSONArray(); }
    }

    /** Saves a change on the phone and shows it at once. Net sends it. */
    static synchronized void add(Context c, JSONObject op) {
        try {
            op.put("key", UUID.randomUUID().toString());
            JSONArray q = queue(c);
            q.put(op);
            JSONObject v = view(c);
            if (v != null) apply(v, op);
            prefs(c).edit().putString("queue", q.toString()).putString("view", v == null ? null : v.toString()).putString("note", "").commit();
        } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    /** A fresh view from the site. The first `sent` changes reached it; anything newer is shown on top. */
    static synchronized void fresh(Context c, JSONObject v, int sent) throws JSONException {
        JSONArray q = queue(c), rest = new JSONArray();
        for (int i = sent; i < q.length(); i++) { rest.put(q.get(i)); apply(v, q.getJSONObject(i)); }
        JSONArray bad = v.optJSONArray("errors");
        String note = bad != null && bad.length() > 0 ? "Not saved: " + bad.getJSONObject(0).optString("error") : "";
        prefs(c).edit().putString("queue", rest.toString()).putString("view", v.toString()).putString("state", "").putString("note", note).commit();
    }

    /** The same change, made on the phone's copy, so a tick shows without waiting. */
    static void apply(JSONObject v, JSONObject op) throws JSONException {
        String kind = op.getString("do"), id = op.optString("id");
        JSONObject work = v.getJSONObject("cockpit"), body = v.getJSONObject("athlete");
        if (kind.equals("step")) {
            if (!body.getString("day").equals(op.optString("day"))) return;
            JSONArray steps = body.getJSONArray("steps");
            int n = 0;
            for (int i = 0; i < steps.length(); i++) {
                JSONObject s = steps.getJSONObject(i);
                if (s.getInt("i") == op.getInt("i")) s.put("on", op.getBoolean("on"));
                if (s.getBoolean("on")) n++;
            }
            body.put("done", n);
        } else if (kind.equals("food")) {
            if (!body.getString("day").equals(op.optString("day"))) return;
            JSONObject items = op.optJSONObject("items");
            if (items == null) items = new JSONObject().put(id, op.getDouble("d"));
            for (java.util.Iterator<String> it = items.keys(); it.hasNext(); ) { String f = it.next(); eat(body, f, items.getDouble(f)); }
        } else {
            JSONArray rows = work.getJSONArray("rows");
            for (int i = 0; i < rows.length(); i++) {
                JSONObject r = rows.getJSONObject(i);
                if (!r.optString("id").equals(id) || id.isEmpty()) continue;
                boolean was = r.getBoolean("on"), on = was;
                switch (kind) {
                    case "rem": on = op.getBoolean("on"); break;
                    case "done": case "run": case "worked": case "later": on = true; break;
                    case "undo": on = false; break;
                    case "chase": r.put("sub", "Chased").put("tone", ""); break;
                    case "log": r.put("sub", op.optString("text")).put("tone", ""); break;
                    case "active": r.put("sub", "In progress").put("tone", ""); break;
                    default: break;
                }
                if (on == was) continue;
                int d = on ? 1 : -1;
                r.put("on", on);
                work.put("done", Math.max(0, work.getInt("done") + d)).put("left", Math.max(0, work.getInt("left") - d));
            }
        }
    }

    private static void eat(JSONObject body, String id, double d) throws JSONException {
        JSONObject food = food(body, id);
        if (food == null) return;
        JSONArray eaten = body.getJSONArray("eaten"), next = new JSONArray();
        double before = 0;
        boolean found = false;
        for (int i = 0; i < eaten.length(); i++) {
            JSONObject e = eaten.getJSONObject(i);
            if (e.getString("id").equals(id)) { found = true; before = e.getDouble("q"); double q = round(Math.max(0, before + d)); if (q > 0) next.put(new JSONObject().put("id", id).put("q", q)); } else next.put(e);
        }
        if (!found && d > 0) next.put(new JSONObject().put("id", id).put("q", round(d)));
        double real = Math.max(0, before + d) - before;
        body.put("eaten", next).put("kcal", Math.max(0, Math.round(body.getDouble("kcal") + real * food.getDouble("kcal")))).put("p", Math.max(0, Math.round(body.getDouble("p") + real * food.getDouble("p"))));
    }
    static JSONObject food(JSONObject body, String id) throws JSONException {
        JSONArray foods = body.getJSONArray("foods");
        for (int i = 0; i < foods.length(); i++) if (foods.getJSONObject(i).getString("id").equals(id)) return foods.getJSONObject(i);
        return null;
    }
    static double eaten(JSONObject body, String id) throws JSONException {
        JSONArray e = body.getJSONArray("eaten");
        for (int i = 0; i < e.length(); i++) if (e.getJSONObject(i).getString("id").equals(id)) return e.getJSONObject(i).getDouble("q");
        return 0;
    }
    static double round(double x) { return Math.round(x * 100) / 100.0; }
    static String qty(double q) { return q == Math.rint(q) ? String.valueOf((long) q) : String.valueOf(round(q)); }
}
