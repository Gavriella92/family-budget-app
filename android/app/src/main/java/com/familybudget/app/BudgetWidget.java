package com.familybudget.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Home-screen widget: this month's spending vs. budget, variable spending, and what waits for tagging. */
public class BudgetWidget extends AppWidgetProvider {
    static final String ACTION_REFRESH = "com.familybudget.app.REFRESH";
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private static final String[] MONTHS = {"ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"};

    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        refresh(context, goAsync());
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (ACTION_REFRESH.equals(intent.getAction())) {
            render(context, Prefs.lastJson(context), "מתעדכן…");
            refresh(context, goAsync());
            return;
        }
        super.onReceive(context, intent);
    }

    static void refreshAll(Context context) {
        refresh(context.getApplicationContext(), null);
    }

    private static void refresh(Context context, PendingResult pending) {
        IO.execute(() -> {
            try {
                String server = Prefs.server(context);
                String token = Prefs.token(context);
                if (server == null || token == null) {
                    render(context, null, null);
                    return;
                }
                String body = null;
                String note = null;
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL(server + "/api/widget").openConnection();
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(20000);
                    c.setRequestProperty("X-Widget-Token", token);
                    c.setRequestProperty("Accept", "application/json");
                    int code = c.getResponseCode();
                    if (code == 200) {
                        body = read(c.getInputStream());
                        Prefs.setLastJson(context, body);
                    } else if (code == 401) {
                        note = "הווידג׳ט נותק – לחברו מחדש בהגדרות";
                    } else {
                        note = "השרת לא זמין כרגע";
                    }
                    c.disconnect();
                } catch (Exception e) {
                    note = "אין חיבור – מוצג המידע האחרון";
                }
                if (body == null && note != null && note.startsWith("הווידג׳ט נותק")) {
                    Prefs.setLastJson(context, null);
                    render(context, null, note);
                } else {
                    render(context, body != null ? body : Prefs.lastJson(context), note);
                }
            } finally {
                if (pending != null) pending.finish();
            }
        });
    }

    private static String read(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
        return out.toString("UTF-8");
    }

    static String ils(long v) {
        NumberFormat f = NumberFormat.getIntegerInstance(Locale.US);
        return "₪" + f.format(Math.abs(v));
    }

    static PendingIntent open(Context context, String path, int req) {
        Intent i = new Intent(context, EntryActivity.class);
        i.setAction(Intent.ACTION_VIEW);
        i.setData(Uri.parse("familybudget://open?path=" + Uri.encode(path)));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void render(Context context, String json, String note) {
        renderSmall(context, json, note);
        CategoriesWidget.render(context, json, note);
    }

    static PendingIntent refreshIntent(Context context) {
        Intent r = new Intent(context, BudgetWidget.class).setAction(ACTION_REFRESH);
        return PendingIntent.getBroadcast(context, 1, r, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static String syncedLabel(JSONObject d) {
        try {
            SimpleDateFormat in = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            in.setTimeZone(TimeZone.getTimeZone("UTC"));
            String s = d.isNull("synced_at") ? d.optString("updated_at") : d.optString("synced_at");
            Date t = in.parse(s.substring(0, 19));
            SimpleDateFormat out = new SimpleDateFormat("HH:mm", Locale.US);
            out.setTimeZone(TimeZone.getTimeZone("Asia/Jerusalem"));
            return "סונכרן " + out.format(t);
        } catch (Exception e) {
            return "";
        }
    }

    static String monthName(String month) {
        int mi = month != null && month.length() >= 7 ? Integer.parseInt(month.substring(5, 7)) - 1 : -1;
        return mi >= 0 && mi < 12 ? MONTHS[mi] : "התקציב שלנו";
    }

    private static void renderSmall(Context context, String json, String note) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget);
        WidgetTheme th = WidgetTheme.load(context);
        th.frame(v);
        v.setTextColor(R.id.title, th.muted);
        v.setTextColor(R.id.sub, th.muted);
        v.setTextColor(R.id.var, th.ink);
        v.setTextColor(R.id.updated, th.muted);

        v.setOnClickPendingIntent(R.id.refresh, refreshIntent(context));

        boolean ready = Prefs.server(context) != null && Prefs.token(context) != null;
        if (!ready) {
            Intent setup = new Intent(context, EntryActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(context, 2, setup, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        } else {
            v.setOnClickPendingIntent(R.id.root, open(context, "#home", 3));
            v.setOnClickPendingIntent(R.id.waiting, open(context, "#classify", 4));
        }

        if (json == null) {
            v.setTextViewText(R.id.title, "💰 התקציב שלנו");
            v.setTextViewText(R.id.left, ready ? "טוען…" : "עוד לא מחובר");
            v.setTextColor(R.id.left, th.ink);
            v.setTextViewText(R.id.sub, note != null ? note : (ready ? "" : "באפליקציה: הגדרות ← אפליקציה לטלפון ← חיבור"));
            v.setViewVisibility(R.id.waiting, View.GONE);
            v.setViewVisibility(R.id.barBad, View.GONE);
            v.setViewVisibility(R.id.barGood, View.VISIBLE);
            v.setProgressBar(R.id.barGood, 100, 0, false);
            v.setTextViewText(R.id.var, "");
            v.setTextViewText(R.id.updated, "");
            push(context, v);
            return;
        }

        try {
            JSONObject d = new JSONObject(json);
            v.setTextViewText(R.id.title, "💰 " + monthName(d.optString("month", "")));

            long spent = d.optLong("spent"), budget = d.optLong("budget"), left = d.optLong("left");
            boolean over = budget > 0 && left < 0;
            if (budget > 0) {
                v.setTextViewText(R.id.left, over ? "חריגה של " + ils(left) : "נשאר " + ils(left));
                v.setTextColor(R.id.left, over ? th.bad : th.ink);
                v.setTextViewText(R.id.sub, "הוצאתם " + ils(spent) + " מתוך " + ils(budget));
            } else {
                v.setTextViewText(R.id.left, "הוצאתם " + ils(spent));
                v.setTextColor(R.id.left, th.ink);
                v.setTextViewText(R.id.sub, "עוד לא הוגדר תקציב");
            }
            int pct = budget > 0 ? (int) Math.min(100, Math.round(spent * 100.0 / budget)) : 0;
            v.setViewVisibility(R.id.barGood, over ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.barBad, over ? View.VISIBLE : View.GONE);
            v.setProgressBar(R.id.barGood, 100, pct, false);

            StringBuilder line = new StringBuilder();
            JSONObject var = d.optJSONObject("variable");
            if (var != null) {
                line.append(var.optString("icon", "🛍️")).append(' ').append(var.optString("name", "בזבוזים"))
                    .append(' ').append(ils(var.optLong("spent")));
                if (!var.isNull("budget")) line.append(" / ").append(ils(var.optLong("budget")));
            }
            JSONArray overs = d.optJSONArray("over");
            int overCount = overs != null ? overs.length() : 0;
            if (overCount > 0) line.append(line.length() > 0 ? "  ·  " : "").append("⚠️ ").append(overCount).append(overCount == 1 ? " קטגוריה בחריגה" : " קטגוריות בחריגה");
            v.setTextViewText(R.id.var, line.toString());

            int waiting = d.optInt("waiting");
            v.setViewVisibility(R.id.waiting, waiting > 0 ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.waiting, "🏷️ " + waiting + " לסיווג");

            String when = syncedLabel(d);
            v.setTextViewText(R.id.updated, note != null ? note : when);
        } catch (Exception e) {
            v.setTextViewText(R.id.sub, "שגיאה בקריאת הנתונים");
        }
        push(context, v);
    }

    private static void push(Context context, RemoteViews v) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        mgr.updateAppWidget(new ComponentName(context, BudgetWidget.class), v);
    }
}
