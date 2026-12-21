package tn.flousi.app.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.net.Uri;
import org.json.JSONArray;
import org.json.JSONObject;

/** Shared helpers for the three widgets. */
final class WidgetRender {

    private WidgetRender() {}

    /** Opens the app on a screen: flousi://today, flousi://scan, flousi://add, flousi://expenses, flousi://deals */
    static PendingIntent open(Context context, String screen) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("flousi://" + screen));
        intent.setPackage(context.getPackageName());
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(
            context,
            screen.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    static boolean isNight(Context context) {
        int mode = context.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    static int color(String hex, int fallback) {
        try {
            return Color.parseColor(hex);
        } catch (RuntimeException e) {
            return fallback;
        }
    }

    /**
     * The month's donut: the ring fills up to the share of the budget already spent,
     * split into one arc per category (pct = the category's share of the spending).
     */
    static Bitmap donut(Context context, JSONArray categories, int usedPct, int sizeDp) {
        float density = context.getResources().getDisplayMetrics().density;
        int size = Math.round(sizeDp * density);
        float stroke = size * 0.15f;
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(stroke);
        RectF box = new RectF(stroke / 2, stroke / 2, size - stroke / 2, size - stroke / 2);

        paint.setColor(isNight(context) ? Color.parseColor("#0E3A3B") : Color.parseColor("#DFF7E2"));
        canvas.drawArc(box, 0, 360, false, paint);

        float start = -90;
        int count = categories.length();
        float gap = count > 1 ? 2f : 0f;
        for (int i = 0; i < count; i++) {
            JSONObject c = categories.optJSONObject(i);
            if (c == null) continue;
            float sweep = (float) (c.optDouble("pct", 0) * usedPct / 100.0 * 3.6);
            if (sweep <= gap) {
                start += sweep;
                continue;
            }
            int fallback = Color.GRAY;
            int col = color(c.optString("color", "#B6BBD8"), fallback);
            if (isNight(context) && col == Color.parseColor("#093030")) col = Color.parseColor("#DFF7E2");
            paint.setColor(col);
            canvas.drawArc(box, start, sweep - gap, false, paint);
            start += sweep;
        }
        return bitmap;
    }

    /** Redraws every Flousi widget on the home screen. */
    static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (int id : manager.getAppWidgetIds(new ComponentName(context, TodayWidgetProvider.class))) {
            TodayWidgetProvider.update(context, manager, id);
        }
        for (int id : manager.getAppWidgetIds(new ComponentName(context, MonthWidgetProvider.class))) {
            MonthWidgetProvider.update(context, manager, id);
        }
        for (int id : manager.getAppWidgetIds(new ComponentName(context, DealsWidgetProvider.class))) {
            DealsWidgetProvider.update(context, manager, id);
        }
        for (int id : manager.getAppWidgetIds(new ComponentName(context, SavedWidgetProvider.class))) {
            SavedWidgetProvider.update(context, manager, id);
        }
    }
}
