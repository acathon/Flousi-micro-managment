package tn.flousi.app.widget;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The summary the app last sent (see src/app/core/flousi.store.ts → publishWidget).
 * Texts arrive already translated and formatted. When the app has not been opened
 * since yesterday, today's budget is worked out again here from the raw numbers,
 * exactly like the app does: (flexible − spent this month) ÷ days left.
 */
final class WidgetData {

    private static final String PREFS = "flousi_widget";
    private static final String KEY = "data";

    private final JSONObject json;
    private final boolean newDay;
    private final long daysLeft;

    private WidgetData(JSONObject json) {
        this.json = json;
        String day = json.optString("day", "");
        String payday = json.optString("nextPayday", "");
        LocalDate today = LocalDate.now();
        boolean changed = !day.isEmpty() && !today.toString().equals(day);
        long left = -1;
        if (!payday.isEmpty()) {
            try {
                left = ChronoUnit.DAYS.between(today, LocalDate.parse(payday));
            } catch (RuntimeException ignored) {
                left = -1;
            }
        }
        this.newDay = changed && left > 0;
        this.daysLeft = left;
    }

    static void save(Context context, String data) {
        prefs(context).edit().putString(KEY, data).apply();
    }

    static WidgetData load(Context context) {
        String raw = prefs(context).getString(KEY, null);
        try {
            return new WidgetData(raw == null ? new JSONObject() : new JSONObject(raw));
        } catch (JSONException e) {
            return new WidgetData(new JSONObject());
        }
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    String text(String key) {
        return json.optString(key, "");
    }

    boolean hasPlan() {
        return json.optBoolean("hasPlan", false);
    }

    /** a new salary month started and the app has not been opened yet */
    boolean needsApp() {
        return hasPlan() && daysLeft <= 0 && !json.optString("nextPayday", "").isEmpty();
    }

    String leftToday() {
        if (!newDay) return text("leftToday");
        return money(daily());
    }

    boolean leftTodayNegative() {
        return !newDay && json.optBoolean("leftTodayNegative", false);
    }

    /** share of today's budget still available, 0–100 */
    int todayLeftPct() {
        if (newDay) return 100;
        return Math.max(0, Math.min(100, json.optInt("todayLeftPct", 0)));
    }

    String payIn() {
        if (!newDay) return text("payIn");
        return text("payInPattern").replace("{n}", String.valueOf(daysLeft));
    }

    String statusLabel() {
        return newDay ? text("statusOkLabel") : text("statusLabel");
    }

    boolean statusOk() {
        return newDay || "ok".equals(json.optString("status", "ok"));
    }

    JSONArray categories() {
        JSONArray list = json.optJSONArray("categories");
        return list == null ? new JSONArray() : list;
    }

    JSONArray deals() {
        JSONArray list = json.optJSONArray("deals");
        return list == null ? new JSONArray() : list;
    }

    int dealsMore() {
        return json.optInt("dealsMore", 0);
    }

    int budgetUsed() {
        return Math.max(0, Math.min(100, json.optInt("budgetUsed", 0)));
    }

    private double daily() {
        double flexible = json.optDouble("rawFlexible", 0);
        double spent = json.optDouble("rawSpentCycle", 0);
        return Math.max(0, flexible - spent) / Math.max(1, daysLeft);
    }

    private String money(double value) {
        String sep = json.optString("decimalSep", ",");
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(Locale.ROOT);
        symbols.setDecimalSeparator(sep.isEmpty() ? ',' : sep.charAt(0));
        symbols.setGroupingSeparator(' ');
        return new DecimalFormat("#,##0.000", symbols).format(Math.floor(value * 1000) / 1000);
    }
}
