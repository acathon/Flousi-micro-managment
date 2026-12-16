package tn.flousi.app.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;
import tn.flousi.app.R;

/** 4×2: the month's spending as a donut, with the top 3 categories. */
public class MonthWidgetProvider extends AppWidgetProvider {

    private static final int[] DOTS = { R.id.cat1_dot, R.id.cat2_dot, R.id.cat3_dot };
    private static final int[] NAMES = { R.id.cat1_name, R.id.cat2_name, R.id.cat3_name };
    private static final int[] PCTS = { R.id.cat1_pct, R.id.cat2_pct, R.id.cat3_pct };
    private static final int[] ROWS = { R.id.cat1, R.id.cat2, R.id.cat3 };

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
    }

    static void update(Context context, AppWidgetManager manager, int id) {
        WidgetData d = WidgetData.load(context);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_month);
        v.setOnClickPendingIntent(R.id.widget_root, WidgetRender.open(context, "expenses"));

        JSONArray cats = d.hasPlan() ? d.categories() : new JSONArray();
        v.setImageViewBitmap(R.id.donut, WidgetRender.donut(context, cats, d.hasPlan() ? d.budgetUsed() : 0, 96));
        v.setContentDescription(R.id.donut, d.budgetUsed() + "% " + d.text("budgetUsedLabel"));
        if (!d.hasPlan()) {
            String setup = d.text("setupLabel");
            v.setTextViewText(R.id.donut_pct, "");
            v.setTextViewText(R.id.donut_label, "");
            v.setTextViewText(R.id.month_label, "Flousi");
            v.setTextViewText(R.id.month_amount, setup.isEmpty() ? "Flousi" : setup);
            v.setTextViewText(R.id.month_currency, "");
        } else {
            v.setTextViewText(R.id.donut_pct, d.budgetUsed() + "%");
            v.setTextViewText(R.id.donut_label, d.text("budgetUsedLabel"));
            v.setTextViewText(R.id.month_label, d.text("monthLabel"));
            v.setTextViewText(R.id.month_amount, d.text("spentCycle"));
            v.setTextViewText(R.id.month_currency, d.text("currency"));
        }

        for (int i = 0; i < ROWS.length; i++) {
            JSONObject c = cats.optJSONObject(i);
            if (c == null) {
                v.setViewVisibility(ROWS[i], android.view.View.GONE);
                continue;
            }
            v.setViewVisibility(ROWS[i], android.view.View.VISIBLE);
            v.setTextColor(DOTS[i], WidgetRender.color(c.optString("color"), 0xFFB9B2D6));
            v.setTextViewText(NAMES[i], c.optString("label"));
            v.setTextViewText(PCTS[i], c.optInt("pct") + "%");
        }
        manager.updateAppWidget(id, v);
    }
}
