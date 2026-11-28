package com.familybudget.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** Big widget: the month's total plus every category with how much of its budget is used (%). */
public class CategoriesWidget extends AppWidgetProvider {
    private static final String GOOD = "#2FA86B", WARN = "#E08A12", BAD = "#E14B4B", INK = "#1E2140", MUTED = "#6B7091";

    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        // one fetch updates both widgets
        context.sendBroadcast(new Intent(context, BudgetWidget.class).setAction(BudgetWidget.ACTION_REFRESH));
    }

    /** 0 = fine, 1 = close to the limit, 2 = over */
    private static int level(Integer pct, boolean fixed, boolean over) {
        if (over) return 2;
        if (pct == null) return 0;
        if (pct > 100) return 2;
        if (!fixed && pct >= 85) return 1;
        return 0;
    }

    private static void bars(RemoteViews v, int good, int warn, int bad, int level, int pct) {
        v.setViewVisibility(good, level == 0 ? View.VISIBLE : View.GONE);
        v.setViewVisibility(warn, level == 1 ? View.VISIBLE : View.GONE);
        v.setViewVisibility(bad, level == 2 ? View.VISIBLE : View.GONE);
        int p = Math.max(0, Math.min(100, pct));
        v.setProgressBar(good, 100, p, false);
        v.setProgressBar(warn, 100, p, false);
        v.setProgressBar(bad, 100, 100, false);
    }

    private static String color(int level) { return level == 2 ? BAD : level == 1 ? WARN : GOOD; }

    static void render(Context context, String json, String note) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_cats);
        WidgetTheme th = WidgetTheme.load(context);
        th.frame(v);
        v.setTextColor(R.id.title, th.ink);
        v.setTextColor(R.id.left, th.ink);
        v.setTextColor(R.id.sub, th.muted);
        v.setTextColor(R.id.updated, th.muted);
        v.setInt(R.id.divider, "setBackgroundColor", th.divider);
        v.setOnClickPendingIntent(R.id.refresh, BudgetWidget.refreshIntent(context));
        v.removeAllViews(R.id.list);

        boolean ready = Prefs.server(context) != null && Prefs.token(context) != null;
        if (!ready) {
            Intent setup = new Intent(context, EntryActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            v.setOnClickPendingIntent(R.id.root, android.app.PendingIntent.getActivity(context, 12, setup,
                    android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE));
        } else {
            v.setOnClickPendingIntent(R.id.root, BudgetWidget.open(context, "#home", 13));
            v.setOnClickPendingIntent(R.id.waiting, BudgetWidget.open(context, "#classify", 14));
        }

        if (json == null) {
            v.setTextViewText(R.id.left, ready ? "טוען…" : "עוד לא מחובר");
            v.setTextViewText(R.id.totalPct, "");
            v.setTextViewText(R.id.sub, note != null ? note : (ready ? "" : "באפליקציה: הגדרות ← אפליקציה לטלפון ← חיבור"));
            v.setViewVisibility(R.id.waiting, View.GONE);
            bars(v, R.id.barGood, R.id.barWarn, R.id.barBad, 0, 0);
            v.setTextViewText(R.id.updated, "");
            push(context, v);
            return;
        }

        try {
            JSONObject d = new JSONObject(json);
            v.setTextViewText(R.id.title, "💰 " + BudgetWidget.monthName(d.optString("month", "")));

            long spent = d.optLong("spent"), budget = d.optLong("budget"), left = d.optLong("left");
            Integer pct = d.isNull("pct") ? null : d.optInt("pct");
            int lvl = level(pct, false, budget > 0 && left < 0);
            if (budget > 0) {
                v.setTextViewText(R.id.left, left < 0 ? "חריגה של " + BudgetWidget.ils(left) : "נשאר " + BudgetWidget.ils(left));
                v.setTextColor(R.id.left, left < 0 ? th.bad : th.ink);
                v.setTextViewText(R.id.sub, "הוצאתם " + BudgetWidget.ils(spent) + " מתוך " + BudgetWidget.ils(budget));
            } else {
                v.setTextViewText(R.id.left, "הוצאתם " + BudgetWidget.ils(spent));
                v.setTextViewText(R.id.sub, "עוד לא הוגדר תקציב");
            }
            v.setTextViewText(R.id.totalPct, pct != null ? pct + "%" : "");
            v.setTextColor(R.id.totalPct, th.level(lvl));
            bars(v, R.id.barGood, R.id.barWarn, R.id.barBad, lvl, pct != null ? pct : 0);

            int waiting = d.optInt("waiting");
            v.setViewVisibility(R.id.waiting, waiting > 0 ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.waiting, "🏷️ " + waiting + " לסיווג");

            JSONArray cats = d.optJSONArray("categories");
            for (int i = 0; cats != null && i < cats.length(); i++) {
                JSONObject c = cats.getJSONObject(i);
                RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_cat_row);
                boolean fixed = "לקבועים".equals(c.optString("name"));
                Integer cp = c.isNull("pct") ? null : c.optInt("pct");
                int cl = level(cp, fixed, !c.isNull("budget") && c.optLong("spent") > c.optLong("budget"));
                row.setTextColor(R.id.name, th.ink);
                row.setTextColor(R.id.amt, th.muted);
                row.setTextViewText(R.id.name, c.optString("icon", "") + " " + c.optString("name"));
                String amt = BudgetWidget.ils(c.optLong("spent"));
                if (!c.isNull("budget")) amt += " / " + BudgetWidget.ils(c.optLong("budget"));
                row.setTextViewText(R.id.amt, amt);
                row.setTextViewText(R.id.pct, cp != null ? cp + "%" : "—");
                row.setTextColor(R.id.pct, cp != null ? th.level(cl) : th.muted);
                if (cp == null) {
                    row.setViewVisibility(R.id.barGood, View.INVISIBLE);
                    row.setViewVisibility(R.id.barWarn, View.GONE);
                    row.setViewVisibility(R.id.barBad, View.GONE);
                } else {
                    bars(row, R.id.barGood, R.id.barWarn, R.id.barBad, cl, cp);
                }
                if (ready && c.has("id")) row.setOnClickPendingIntent(R.id.row, BudgetWidget.open(context, "#cat/" + c.optInt("id"), 100 + i));
                v.addView(R.id.list, row);
            }
            v.setTextViewText(R.id.updated, note != null ? note : BudgetWidget.syncedLabel(d));
        } catch (Exception e) {
            v.setTextViewText(R.id.sub, "שגיאה בקריאת הנתונים");
        }
        push(context, v);
    }

    private static void push(Context context, RemoteViews v) {
        AppWidgetManager.getInstance(context).updateAppWidget(new ComponentName(context, CategoriesWidget.class), v);
    }
}
