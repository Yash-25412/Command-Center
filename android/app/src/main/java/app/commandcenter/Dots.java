package app.commandcenter;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;

/** Widgets can't use their own fonts, so the dot-matrix numbers are drawn as small pictures. */
final class Dots {
    private Dots() {}
    static final int INK = 0xFFF5F5F5, DIM = 0xFF2E2E31, RED = 0xFFD71921;

    /** `main` in white and `rest` in grey, `dp` high. */
    static Bitmap text(Context c, String main, String rest, int dp) {
        float d = c.getResources().getDisplayMetrics().density;
        Typeface f = c.getResources().getFont(R.font.doto);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setTypeface(f);
        Rect cap = new Rect();
        p.setTextSize(100);
        p.getTextBounds("0", 0, 1, cap);
        float h = dp * d;
        p.setTextSize(100 * h / cap.height());
        p.getTextBounds("0", 0, 1, cap);
        Paint small = new Paint(p);
        small.setTextSize(p.getTextSize() * 0.55f);
        float w = p.measureText(main), w2 = rest.isEmpty() ? 0 : small.measureText(rest);
        Bitmap b = Bitmap.createBitmap(Math.max(1, (int) Math.ceil(w + w2)), (int) Math.ceil(h) + 1, Bitmap.Config.ARGB_8888);
        b.setDensity(c.getResources().getDisplayMetrics().densityDpi);
        Canvas v = new Canvas(b);
        p.setColor(INK);
        v.drawText(main, 0, -cap.top, p);
        small.setColor(0xFF8A8A90);
        if (w2 > 0) v.drawText(rest, w, -cap.top, small);
        return b;
    }

    /** One dot for each thing today: white is cleared, the red one is next. */
    static Bitmap grid(Context c, int done, int total, int dp) {
        float d = c.getResources().getDisplayMetrics().density;
        int rows = 4, max = 40, n = Math.min(max, Math.max(total, 1));
        int on = total <= max ? done : Math.round(done * (float) max / total);
        int cols = Math.max(3, (n + rows - 1) / rows);
        float step = dp * d / rows, r = step * 0.33f;
        Bitmap b = Bitmap.createBitmap((int) Math.ceil(cols * step), (int) Math.ceil(dp * d), Bitmap.Config.ARGB_8888);
        b.setDensity(c.getResources().getDisplayMetrics().densityDpi);
        Canvas v = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        for (int i = 0; i < n; i++) {
            p.setColor(total == 0 || i < on ? INK : i == on ? RED : DIM);
            v.drawCircle((i % cols) * step + step / 2, (i / cols) * step + step / 2, r, p);
        }
        return b;
    }
}
