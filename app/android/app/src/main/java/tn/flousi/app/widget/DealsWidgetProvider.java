package tn.flousi.app.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;
import tn.flousi.app.R;

/** 4×2: the two supermarket catalogues that end soonest. */
public class DealsWidgetProvider extends AppWidgetProvider {

    private static final int[] ROWS = { R.id.deal1, R.id.deal2 };
    private static final int[] MARKS = { R.id.deal1_mark, R.id.deal2_mark };
    private static final int[] TITLES = { R.id.deal1_title, R.id.deal2_title };
    private static final int[] STORES = { R.id.deal1_store, R.id.deal2_store };
    private static final int[] BADGES = { R.id.deal1_badge, R.id.deal2_badge };

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
    }

    static void update(Context context, AppWidgetManager manager, int id) {
        WidgetData d = WidgetData.load(context);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_deals);
        v.setOnClickPendingIntent(R.id.widget_root, WidgetRender.open(context, "deals"));
        String title = d.text("dealsTitle");
        v.setTextViewText(R.id.deals_title, title.isEmpty() ? "Bons plans" : title);

        JSONArray deals = d.deals();
        for (int i = 0; i < ROWS.length; i++) {
            JSONObject deal = deals.optJSONObject(i);
            if (deal == null) {
                v.setViewVisibility(ROWS[i], View.GONE);
                continue;
            }
            String store = deal.optString("store");
            v.setViewVisibility(ROWS[i], View.VISIBLE);
            v.setTextViewText(MARKS[i], mark(store));
            v.setTextViewText(TITLES[i], deal.optString("title"));
            v.setTextViewText(STORES[i], store);
            v.setTextViewText(BADGES[i], deal.optString("badge"));
            boolean urgent = deal.optBoolean("urgent");
            v.setInt(BADGES[i], "setBackgroundResource", urgent ? R.drawable.widget_badge_urgent : R.drawable.widget_badge);
            v.setTextColor(BADGES[i], context.getColor(urgent ? R.color.widget_amber : R.color.widget_ink_2));
        }
        v.setViewVisibility(R.id.deals_empty, deals.length() == 0 ? View.VISIBLE : View.GONE);
        int more = d.dealsMore();
        v.setViewVisibility(R.id.deals_more, more > 0 ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.deals_more, "+ " + more);
        manager.updateAppWidget(id, v);
    }

    private static String mark(String store) {
        if (store == null || store.isEmpty()) return "";
        String[] words = store.trim().split("\\s+");
        String mark = words.length > 1 ? "" + words[0].charAt(0) + words[1].charAt(0) : store;
        return mark.substring(0, Math.min(2, mark.length())).toUpperCase();
    }
}
