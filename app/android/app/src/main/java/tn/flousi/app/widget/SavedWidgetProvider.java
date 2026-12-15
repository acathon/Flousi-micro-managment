package tn.flousi.app.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;
import tn.flousi.app.R;

/** 2×1: how much the plan has put aside so far. */
public class SavedWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
    }

    static void update(Context context, AppWidgetManager manager, int id) {
        WidgetData d = WidgetData.load(context);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_saved);
        v.setOnClickPendingIntent(R.id.widget_root, WidgetRender.open(context, "today"));
        if (!d.hasPlan()) {
            v.setTextViewText(R.id.saved_label, "Flousi");
            String setup = d.text("setupLabel");
            v.setTextViewText(R.id.saved_amount, setup.isEmpty() ? "Flousi" : setup);
            v.setTextViewText(R.id.saved_currency, "");
        } else {
            v.setTextViewText(R.id.saved_label, d.text("savedLabel"));
            v.setTextViewText(R.id.saved_amount, d.text("saved"));
            v.setTextViewText(R.id.saved_currency, d.text("currency"));
        }
        manager.updateAppWidget(id, v);
    }
}
