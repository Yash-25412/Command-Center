package app.commandcenter;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import org.json.JSONException;
import org.json.JSONObject;

/** Takes a tap from the widget's list: saves it and closes at once, or opens the sheet. Never visible. */
public class TapActivity extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Intent i = getIntent();
        if (i.hasExtra("sheet")) startActivity(SheetActivity.open(this, i.getStringExtra("sheet"), i.getStringExtra("id")));
        else if (i.hasExtra("do")) {
            try {
                JSONObject op = new JSONObject();
                for (String k : new String[] {"do", "id", "on", "due", "day", "sid", "i", "d"}) { Object v = i.getExtras().get(k); if (v != null) op.put(k, v); }
                Store.add(this, op);
            } catch (JSONException e) { throw new IllegalStateException(e); }
            Board.draw(this);
            Net.kick(this);
        }
        finish();
    }
}
