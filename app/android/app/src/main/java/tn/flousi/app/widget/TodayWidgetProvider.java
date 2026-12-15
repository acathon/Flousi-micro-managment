package tn.flousi.app.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import java.util.HashMap;
import java.util.Map;
import tn.flousi.app.R;

/**
 * "Today" widget, resizable from 2×1 to 4×2 and more:
 *  2×1 → today's amount · 2×2 → amount, bar, days to payday
 *  4×1 → amount + Scan / Add · 4×2 → today, what's left this month, both buttons
 */
public class TodayWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        update(context, manager, id);
    }

    static void update(Context context, AppWidgetManager manager, int id) {
        WidgetData d = WidgetData.load(context);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // Android 12+: the launcher picks the largest layout that fits, also while resizing
            Map<SizeF, RemoteViews> layouts = new HashMap<>();
            layouts.put(new SizeF(100f, 40f), build(context, d, R.layout.widget_today_small));
            layouts.put(new SizeF(100f, 100f), build(context, d, R.layout.widget_today_square));
            layouts.put(new SizeF(230f, 40f), build(context, d, R.layout.widget_today_bar));
            layouts.put(new SizeF(230f, 100f), build(context, d, R.layout.widget_today_wide));
            manager.updateAppWidget(id, new RemoteViews(layouts));
        } else {
            Bundle options = manager.getAppWidgetOptions(id);
            int w = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH);
            int h = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
            int layout = w >= 230
                ? (h >= 100 ? R.layout.widget_today_wide : R.layout.widget_today_bar)
                : (h >= 100 ? R.layout.widget_today_square : R.layout.widget_today_small);
            manager.updateAppWidget(id, build(context, d, layout));
        }
    }

    private static RemoteViews build(Context context, WidgetData d, int layout) {
        RemoteViews v = new RemoteViews(context.getPackageName(), layout);
        boolean hasExtra = layout == R.layout.widget_today_square || layout == R.layout.widget_today_wide;
        boolean hasActions = layout == R.layout.widget_today_bar || layout == R.layout.widget_today_wide;
        boolean wide = layout == R.layout.widget_today_wide;
        v.setOnClickPendingIntent(R.id.widget_root, WidgetRender.open(context, "today"));

        if (!d.hasPlan() || d.needsApp()) {
            // nothing to show yet, or a new salary month the app has to open first
            String label = d.hasPlan() ? d.text("openLabel") : d.text("setupLabel");
            v.setTextViewText(R.id.today_label, "Flousi");
            v.setTextViewText(R.id.today_amount, label.isEmpty() ? "Flousi" : label);
            v.setTextViewText(R.id.today_currency, "");
            if (hasExtra) v.setViewVisibility(R.id.today_extra, View.GONE);
            if (hasActions) v.setViewVisibility(R.id.today_actions, View.GONE);
            if (wide) v.setViewVisibility(R.id.today_status, View.GONE);
            return v;
        }

        v.setTextViewText(R.id.today_label, d.text("todayLabel"));
        v.setTextViewText(R.id.today_amount, (d.leftTodayNegative() ? "−" : "") + d.leftToday());
        v.setTextViewText(R.id.today_currency, d.text("currency"));
        v.setTextColor(R.id.today_amount, context.getColor(d.leftTodayNegative() ? R.color.widget_amber : R.color.widget_ink));

        if (hasExtra) {
            v.setViewVisibility(R.id.today_extra, View.VISIBLE);
            v.setProgressBar(R.id.today_progress, 100, d.todayLeftPct(), false);
            v.setTextViewText(R.id.today_payin, d.payIn());
        }
        if (wide) {
            v.setViewVisibility(R.id.today_status, View.VISIBLE);
            v.setTextViewText(R.id.today_status, d.statusLabel());
            v.setTextColor(R.id.today_status, context.getColor(d.statusOk() ? R.color.widget_green_text : R.color.widget_amber));
            v.setTextViewText(R.id.month_label, d.text("leftCycleLabel"));
            v.setTextViewText(R.id.month_amount, d.text("leftCycle") + " " + d.text("currency"));
        }
        if (hasActions) {
            v.setViewVisibility(R.id.today_actions, View.VISIBLE);
            v.setOnClickPendingIntent(R.id.btn_scan, WidgetRender.open(context, "scan"));
            v.setOnClickPendingIntent(R.id.btn_add, WidgetRender.open(context, "add"));
            v.setContentDescription(R.id.btn_scan, d.text("scanLabel"));
            v.setContentDescription(R.id.btn_add, d.text("addLabel"));
        }
        return v;
    }
}
