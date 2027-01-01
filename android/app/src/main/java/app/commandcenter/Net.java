package app.commandcenter;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.webkit.CookieManager;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** Talks to the site with the sign-in made inside this app. One request at a time. */
final class Net {
    private Net() {}

    static String site = "https://command-center-one-lime.vercel.app"; // tests point this at a local copy
    private static final ExecutorService LINE = Executors.newSingleThreadExecutor();
    private static final int JOB = 1;

    /** Sends what is waiting and fetches the latest view, now and again later if there is no connection. */
    static void kick(Context c) {
        Context app = c.getApplicationContext();
        JobScheduler jobs = app.getSystemService(JobScheduler.class);
        // The job is the safety net: Android may stop this process the moment the tap is over.
        jobs.schedule(new JobInfo.Builder(JOB, new ComponentName(app, SyncJob.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setExpedited(true).build());
        LINE.execute(() -> { if (sync(app)) jobs.cancel(JOB); });
    }
    static void later(Context c, Runnable then) { LINE.execute(() -> { sync(c.getApplicationContext()); then.run(); }); }

    /** True when the phone and the site agree, or when only signing in can help. */
    static synchronized boolean sync(Context c) {
        boolean ok = false;
        try {
            for (int i = 0; i < 5; i++) { // again if something was ticked while sending
                JSONArray q = Store.queue(c);
                int code = once(c, q);
                if (code == 401) { Store.state(c, "out"); ok = true; break; }
                if (code != 200) { Store.state(c, "off"); break; }
                ok = true;
                if (Store.queue(c).length() == 0) break;
            }
        } catch (Exception e) {
            ok = false;
            Store.state(c, "off");
        }
        Board.draw(c);
        return ok;
    }

    private static int once(Context c, JSONArray q) throws Exception {
        CookieManager jar = CookieManager.getInstance();
        String cookie = jar.getCookie(site);
        if (cookie == null || !cookie.contains("auth-token")) return 401;
        int n = Math.min(q.length(), 50);
        HttpURLConnection h = (HttpURLConnection) new URL(site + "/api/widget").openConnection();
        try {
            h.setInstanceFollowRedirects(false);
            h.setUseCaches(false);
            h.setConnectTimeout(12000);
            h.setReadTimeout(35000);
            h.setRequestProperty("Cookie", cookie);
            h.setRequestProperty("X-Command-Center", "widget");
            if (n > 0) {
                JSONArray ops = new JSONArray();
                for (int i = 0; i < n; i++) ops.put(q.get(i));
                h.setRequestMethod("POST");
                h.setDoOutput(true);
                h.setRequestProperty("Content-Type", "application/json");
                try (OutputStream o = h.getOutputStream()) { o.write(new JSONObject().put("ops", ops).toString().getBytes(StandardCharsets.UTF_8)); }
            }
            int code = h.getResponseCode();
            // The site renews the sign-in as it goes: keep the new one.
            for (Map.Entry<String, List<String>> e : h.getHeaderFields().entrySet())
                if ("set-cookie".equalsIgnoreCase(e.getKey())) for (String v : e.getValue()) jar.setCookie(site, v);
            jar.flush();
            if (code >= 300 && code < 400) return 401; // sent to the sign-in page
            if (code != 200) return code;
            JSONObject v = new JSONObject(read(h.getInputStream()));
            if (!v.optBoolean("ok")) return 500;
            Store.fresh(c, v, n);
            return 200;
        } finally { h.disconnect(); }
    }
    private static String read(InputStream in) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] x = new byte[8192];
        for (int n; (n = in.read(x)) > 0; ) b.write(x, 0, n);
        return b.toString("UTF-8");
    }
}
