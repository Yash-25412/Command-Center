package app.commandcenter;

import android.content.Context;
import android.graphics.Typeface;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The few pieces the sheets are made of. */
final class Ui {
    private Ui() {}
    static final int FILL = ViewGroup.LayoutParams.MATCH_PARENT, WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;

    static int dp(Context c, float x) { return Math.round(x * c.getResources().getDisplayMetrics().density); }
    static LinearLayout.LayoutParams at(Context c, int w, int h, float weight, int top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w > 0 ? dp(c, w) : w, h > 0 ? dp(c, h) : h, weight);
        p.topMargin = dp(c, top);
        return p;
    }
    static LinearLayout box(Context c, boolean row) { LinearLayout l = new LinearLayout(c); l.setOrientation(row ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL); if (row) l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    static TextView text(Context c, String s, float sp, int color) { TextView t = new TextView(c); t.setText(s); t.setTextSize(sp); t.setTextColor(c.getColor(color)); return t; }
    static TextView cap(Context c, String s) { TextView t = text(c, s.toUpperCase(), 11, R.color.sub); t.setTypeface(Typeface.MONOSPACE); t.setLetterSpacing(0.04f); return t; }
    static TextView line(TextView t) { t.setMaxLines(1); t.setEllipsize(TextUtils.TruncateAt.END); return t; }
    static TextView button(Context c, String s, boolean main, View.OnClickListener go) {
        TextView t = text(c, s, 15, main ? R.color.bg : R.color.ink);
        t.setGravity(Gravity.CENTER);
        t.setBackgroundResource(main ? R.drawable.pill_main : R.drawable.pill);
        t.setPadding(dp(c, 18), 0, dp(c, 18), 0);
        t.setMinHeight(dp(c, 48));
        line(t);
        t.setOnClickListener(go);
        t.setAccessibilityDelegate(new View.AccessibilityDelegate() { @Override public void onInitializeAccessibilityNodeInfo(View v, android.view.accessibility.AccessibilityNodeInfo i) { super.onInitializeAccessibilityNodeInfo(v, i); i.setClassName("android.widget.Button"); } });
        return t;
    }
    static ImageView icon(Context c, int src, String say, View.OnClickListener go) {
        ImageView v = new ImageView(c);
        v.setImageResource(src);
        v.setPadding(dp(c, 11), dp(c, 11), dp(c, 11), dp(c, 11));
        v.setContentDescription(say);
        v.setOnClickListener(go);
        return v;
    }
    static EditText field(Context c, String hint, boolean lines) {
        EditText e = new EditText(c);
        e.setHint(hint);
        e.setHintTextColor(c.getColor(R.color.sub));
        e.setTextColor(c.getColor(R.color.ink));
        e.setTextSize(16);
        e.setBackgroundResource(R.drawable.box);
        e.setPadding(dp(c, 16), dp(c, 14), dp(c, 16), dp(c, 14));
        e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES | InputType.TYPE_TEXT_FLAG_AUTO_CORRECT | (lines ? InputType.TYPE_TEXT_FLAG_MULTI_LINE : 0));
        if (lines) { e.setMinLines(2); e.setMaxLines(5); e.setGravity(Gravity.TOP); }
        return e;
    }
}
