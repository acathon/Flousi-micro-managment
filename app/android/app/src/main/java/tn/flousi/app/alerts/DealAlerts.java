package tn.flousi.app.alerts;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.concurrent.TimeUnit;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The daily notification of the list's deals: its settings (sent by the app, see
 * src/app/core/flousi.store.ts → publishAlerts) and its schedule.
 *
 * One background job (DealAlertsWorker) waits until the chosen time, reads the day's deals,
 * posts the notification and plans the next day. WorkManager keeps it across reboots and
 * app updates; Android may start it a few minutes late to save battery.
 */
final class DealAlerts {

    static final String CHANNEL = "deal_alerts";
    static final String DAILY = "flousi-deal-alerts";
    static final String TEST = "flousi-deal-alerts-test";
    static final String INPUT_TEST = "test";

    private static final String PREFS = "flousi_alerts";
    private static final String KEY_CONFIG = "config";
    private static final String KEY_PLANNED = "planned";
    private static final String KEY_SENT = "sentDay";

    private DealAlerts() {}

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static JSONObject config(Context context) {
        String raw = prefs(context).getString(KEY_CONFIG, null);
        try {
            return raw == null ? new JSONObject() : new JSONObject(raw);
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    static String sentDay(Context context) {
        return prefs(context).getString(KEY_SENT, "");
    }

    static void markSent(Context context, String day) {
        prefs(context).edit().putString(KEY_SENT, day).apply();
    }

    /**
     * Saves the app's settings. The job is planned again only when it is switched on or off or
     * its time changes, so a job waiting to retry this morning is not pushed to tomorrow.
     */
    static void configure(Context context, String data) throws JSONException {
        JSONObject config = new JSONObject(data);
        boolean on = config.optBoolean("on", false);
        LocalTime time = timeOf(config);
        String planned = on && time != null ? time.toString() : "off";
        boolean changed = !planned.equals(prefs(context).getString(KEY_PLANNED, ""));
        prefs(context).edit().putString(KEY_CONFIG, data).putString(KEY_PLANNED, planned).apply();
        createChannel(context, config);
        if (!on || time == null) {
            WorkManager.getInstance(context).cancelUniqueWork(DAILY);
        } else {
            plan(context, time, changed ? ExistingWorkPolicy.REPLACE : ExistingWorkPolicy.KEEP);
        }
    }

    /** Next run at {@code time}; called by the app (REPLACE/KEEP) and by the job itself (APPEND_OR_REPLACE). */
    static void plan(Context context, LocalTime time, ExistingWorkPolicy policy) {
        OneTimeWorkRequest work = new OneTimeWorkRequest.Builder(DealAlertsWorker.class)
            .setInitialDelay(delayUntil(LocalDateTime.now(), time).toMillis(), TimeUnit.MILLISECONDS)
            .setConstraints(online())
            .setBackoffCriteria(BackoffPolicy.LINEAR, 20, TimeUnit.MINUTES)
            .build();
        WorkManager.getInstance(context).enqueueUniqueWork(DAILY, policy, work);
    }

    /** Builds today's notification now, whatever the time (the "send it now" button). */
    static void test(Context context) {
        OneTimeWorkRequest work = new OneTimeWorkRequest.Builder(DealAlertsWorker.class)
            .setConstraints(online())
            .setInputData(new Data.Builder().putBoolean(INPUT_TEST, true).build())
            .build();
        WorkManager.getInstance(context).enqueueUniqueWork(TEST, ExistingWorkPolicy.REPLACE, work);
    }

    /** Time until the next {@code time} strictly after now (tomorrow if it has passed today). */
    static Duration delayUntil(LocalDateTime now, LocalTime time) {
        LocalDateTime next = now.toLocalDate().atTime(time);
        if (!next.isAfter(now)) next = next.plusDays(1);
        return Duration.between(now, next);
    }

    static LocalTime timeOf(JSONObject config) {
        try {
            return LocalTime.parse(config.optString("time", ""));
        } catch (RuntimeException e) {
            return null;
        }
    }

    static String text(JSONObject config, String key, String fallback) {
        JSONObject texts = config.optJSONObject("texts");
        String value = texts == null ? "" : texts.optString(key, "");
        return value.isEmpty() ? fallback : value;
    }

    /** Its name shows in Android's settings, in the app's language. */
    static void createChannel(Context context, JSONObject config) {
        NotificationChannel channel = new NotificationChannel(
            CHANNEL,
            text(config, "channel", "Promos de ma liste"),
            NotificationManager.IMPORTANCE_DEFAULT
        );
        channel.setDescription(text(config, "channelNote", ""));
        context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }

    private static Constraints online() {
        return new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
    }
}
