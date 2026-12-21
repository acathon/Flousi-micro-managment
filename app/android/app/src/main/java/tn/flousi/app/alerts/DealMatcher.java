package tn.flousi.app.alerts;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Finds the list's products in the day's deals. Same rules as the app
 * (src/app/core/goals.ts → normalize, cheapestMatch; src/app/core/watchlist.ts → storeOf):
 * lower case, no accents, every word of two letters or more must appear in the deal's
 * name or brand, and the cheapest deal wins. Change both together.
 *
 * Plain Java, no Android classes: tested in src/test (DealMatcherTest).
 */
public final class DealMatcher {

    private static final Pattern MARKS = Pattern.compile("[\\u0300-\\u036f]");
    private static final Pattern NOT_WORD = Pattern.compile("[^\\p{L}\\p{N}]+");
    private static final Pattern STORE = Pattern.compile("/promos/([^/?#]+)");

    private DealMatcher() {}

    /** One product of deals.json ("products"). */
    public static final class Deal {
        public final String id;
        public final String name;
        public final String brand;
        public final double price;
        /** discount in percent, or 0 when unknown */
        public final int pct;
        public final String url;
        /** the shop's name as deals.json gives it ("shop_name"), or "" */
        public final String shop;

        public Deal(String id, String name, String brand, double price, int pct, String url) {
            this(id, name, brand, price, pct, url, "");
        }

        public Deal(String id, String name, String brand, double price, int pct, String url, String shop) {
            this.id = id == null ? "" : id;
            this.name = name == null ? "" : name;
            this.brand = brand == null ? "" : brand;
            this.price = price;
            this.pct = pct;
            this.url = url == null ? "" : url;
            this.shop = shop == null ? "" : shop;
        }
    }

    /** Lower case, no accents, single spaces. */
    public static String normalize(String text) {
        if (text == null) return "";
        String lower = Normalizer.normalize(text.toLowerCase(Locale.ROOT), Normalizer.Form.NFD);
        return NOT_WORD.matcher(MARKS.matcher(lower).replaceAll("")).replaceAll(" ").trim();
    }

    /** Cheapest deal whose name and brand hold every word of {@code watch}, or null. */
    public static Deal cheapest(String watch, List<Deal> deals) {
        List<String> words = new ArrayList<>();
        for (String w : normalize(watch).split(" ")) {
            if (w.length() >= 2) words.add(w);
        }
        if (words.isEmpty()) return null;
        Deal best = null;
        for (Deal d : deals) {
            if (!(d.price > 0)) continue;
            String text = normalize(d.name + " " + d.brand);
            boolean all = true;
            for (String w : words) {
                if (!text.contains(w)) {
                    all = false;
                    break;
                }
            }
            if (all && (best == null || d.price < best.price)) best = d;
        }
        return best;
    }

    /** The cheapest deal of each item, in the list's order, each deal once. */
    public static List<Deal> best(List<String> items, List<Deal> deals) {
        List<Deal> found = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (String item : items) {
            Deal d = cheapest(item, deals);
            if (d != null && seen.add(d.id.isEmpty() ? d.url : d.id)) found.add(d);
        }
        return found;
    }

    /** The store of a deal: from a prefero link (/promos/<store>/…), else the shop deals.json names. */
    public static String storeOf(Deal deal, Map<String, String> names) {
        String store = storeOf(deal.url, names);
        return store.isEmpty() ? deal.shop : store;
    }

    /** The store of a prefero link (/promos/<store>/…), by the app's names when known. */
    public static String storeOf(String url, Map<String, String> names) {
        Matcher m = STORE.matcher(url == null ? "" : url);
        if (!m.find()) return "";
        String slug = m.group(1);
        String known = names.get(slug);
        if (known != null) return known;
        StringBuilder out = new StringBuilder();
        for (String w : slug.split("-")) {
            if (w.isEmpty()) continue;
            if (out.length() > 0) out.append(' ');
            out.append(Character.toUpperCase(w.charAt(0))).append(w.substring(1));
        }
        return out.toString();
    }
}
