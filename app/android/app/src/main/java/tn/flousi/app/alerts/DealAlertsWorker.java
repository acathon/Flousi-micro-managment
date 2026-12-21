package tn.flousi.app.alerts;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.ExistingWorkPolicy;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import tn.flousi.app.R;

/**
 * At the chosen time: reads the day's deals (the copy GitHub makes, src/app/config.ts → DEALS_URL),
 * finds the list's products (DealMatcher) and posts one notification. Nothing is posted when no
 * product of the list is on promotion. Tapping it opens the "Ma liste" tab (flousi://list).
 *
 * When GitHub's copy is not from today yet, it tries again 20, 40 and 60 minutes later
 * (WorkManager backoff), then waits for tomorrow.
 */
public class DealAlertsWorker extends Worker {

    private static final int NOTIFICATION_ID = 4210;
    private static final int MAX_ATTEMPTS = 4;
    private static final int MAX_LINES = 6;

    public DealAlertsWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        boolean test = getInputData().getBoolean(DealAlerts.INPUT_TEST, false);
        JSONObject config = DealAlerts.config(context);
        LocalTime time = DealAlerts.timeOf(config);
        if (!test && (!config.optBoolean("on", false) || time == null)) return Result.success();

        String today = LocalDate.now().toString();
        if (!test && today.equals(DealAlerts.sentDay(context))) return next(context, time);

        JSONObject deals;
        try {
            deals = new JSONObject(download(config.optString("dealsUrl", "")));
        } catch (IOException | JSONException e) {
            return test ? Result.success() : retryOrNext(context, time);
        }
        if (!test && !today.equals(dayOf(deals.optString("updated_at", "")))) return retryOrNext(context, time);

        List<String> items = new ArrayList<>();
        JSONArray list = config.optJSONArray("items");
        for (int i = 0; list != null && i < list.length(); i++) items.add(list.optString(i));
        List<DealMatcher.Deal> found = DealMatcher.best(items, products(deals));

        if (!found.isEmpty()) {
            post(context, config, found);
        } else if (test) {
            postEmpty(context, config);
        }
        if (test) return Result.success();
        DealAlerts.markSent(context, today);
        return next(context, time);
    }

    private Result retryOrNext(Context context, LocalTime time) {
        if (getRunAttemptCount() + 1 < MAX_ATTEMPTS) return Result.retry();
        return next(context, time);
    }

    /** Plans tomorrow's run once this one is over. */
    private Result next(Context context, LocalTime time) {
        DealAlerts.plan(context, time, ExistingWorkPolicy.APPEND_OR_REPLACE);
        return Result.success();
    }

    private static String download(String address) throws IOException {
        if (!address.startsWith("https://")) throw new IOException("no deals address");
        HttpURLConnection http = (HttpURLConnection) new URL(address).openConnection();
        http.setConnectTimeout(20_000);
        http.setReadTimeout(20_000);
        http.setUseCaches(false);
        http.setRequestProperty("Cache-Control", "no-cache");
        try {
            if (http.getResponseCode() != HttpURLConnection.HTTP_OK) throw new IOException("HTTP " + http.getResponseCode());
            try (InputStream in = http.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buffer = new byte[16_384];
                for (int n; (n = in.read(buffer)) != -1; ) out.write(buffer, 0, n);
                return out.toString(StandardCharsets.UTF_8.name());
            }
        } finally {
            http.disconnect();
        }
    }

    /** Local day of an ISO time such as 2026-12-21T08:12:45.429Z, or "" when unreadable. */
    private static String dayOf(String iso) {
        try {
            return Instant.parse(iso).atZone(ZoneId.systemDefault()).toLocalDate().toString();
        } catch (RuntimeException e) {
            return "";
        }
    }

    private static List<DealMatcher.Deal> products(JSONObject deals) {
        List<DealMatcher.Deal> out = new ArrayList<>();
        JSONArray list = deals.optJSONArray("products");
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject p = list.optJSONObject(i);
            if (p == null) continue;
            out.add(new DealMatcher.Deal(
                p.optString("id"),
                p.optString("name"),
                p.isNull("brand") ? "" : p.optString("brand"),
                p.optDouble("price", 0),
                p.isNull("discount_pct") ? 0 : p.optInt("discount_pct", 0),
                p.optString("url"),
                p.isNull("shop_name") ? "" : p.optString("shop_name")
            ));
        }
        return out;
    }

    private static void post(Context context, JSONObject config, List<DealMatcher.Deal> found) {
        Map<String, String> stores = stores(config);
        String sep = config.optString("decimalSep", ",");
        List<String> lines = new ArrayList<>();
        for (DealMatcher.Deal d : found) {
            String store = DealMatcher.storeOf(d, stores);
            String pattern = d.pct > 0
                ? DealAlerts.text(config, "lineOff", "{name} · {store} : {price} DT (−{pct} %)")
                : DealAlerts.text(config, "line", "{name} · {store} : {price} DT");
            lines.add(pattern
                .replace("{name}", d.name)
                .replace("{store}", store.isEmpty() ? "prefero" : store)
                .replace("{price}", money(d.price, sep))
                .replace("{pct}", String.valueOf(d.pct)));
        }
        String title = found.size() == 1
            ? DealAlerts.text(config, "titleOne", "1 produit de ta liste en promo")
            : DealAlerts.text(config, "title", "{n} produits de ta liste en promo").replace("{n}", String.valueOf(found.size()));

        NotificationCompat.InboxStyle style = new NotificationCompat.InboxStyle().setBigContentTitle(title);
        for (int i = 0; i < Math.min(MAX_LINES, lines.size()); i++) style.addLine(lines.get(i));
        if (lines.size() > MAX_LINES) {
            style.setSummaryText(DealAlerts.text(config, "more", "+ {n} autres").replace("{n}", String.valueOf(lines.size() - MAX_LINES)));
        }
        show(context, config, builder(context, title, lines.get(0)).setStyle(style).setNumber(found.size()));
    }

    /** Only for the test button: says that nothing matched today. */
    private static void postEmpty(Context context, JSONObject config) {
        String text = DealAlerts.text(config, "testEmpty", "Aucun produit de ta liste n'est en promo aujourd'hui.");
        show(context, config, builder(context, DealAlerts.text(config, "channel", "Promos de ma liste"), text));
    }

    private static NotificationCompat.Builder builder(Context context, String title, String text) {
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse("flousi://list"));
        open.setPackage(context.getPackageName());
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(
            context,
            NOTIFICATION_ID,
            open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        return new NotificationCompat.Builder(context, DealAlerts.CHANNEL)
            .setSmallIcon(R.drawable.ic_launcher_monochrome)
            .setColor(context.getColor(R.color.widget_green))
            .setContentTitle(title)
            .setContentText(text)
            .setContentIntent(tap)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION);
    }

    private static void show(Context context, JSONObject config, NotificationCompat.Builder builder) {
        NotificationManagerCompat manager = NotificationManagerCompat.from(context);
        if (!manager.areNotificationsEnabled()) return;
        DealAlerts.createChannel(context, config);
        try {
            manager.notify(NOTIFICATION_ID, builder.build());
        } catch (SecurityException e) {
            // notifications turned off since the check above
        }
    }

    private static Map<String, String> stores(JSONObject config) {
        Map<String, String> names = new HashMap<>();
        JSONObject stores = config.optJSONObject("stores");
        if (stores == null) return names;
        for (Iterator<String> keys = stores.keys(); keys.hasNext(); ) {
            String slug = keys.next();
            names.put(slug, stores.optString(slug));
        }
        return names;
    }

    /** 1,290 or 1.290: three decimals like the app. */
    private static String money(double value, String sep) {
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(Locale.ROOT);
        symbols.setDecimalSeparator(sep.isEmpty() ? ',' : sep.charAt(0));
        symbols.setGroupingSeparator(' ');
        return new DecimalFormat("#,##0.000", symbols).format(value);
    }
}
