package tn.flousi.app.alerts;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.Test;

/** Same cases as src/app/core/watchlist.spec.ts and goals.spec.ts (cheapestMatch). */
public class DealMatcherTest {

    private static DealMatcher.Deal deal(String id, String name, String brand, double price, String store) {
        return new DealMatcher.Deal(id, name, brand, price, 20, "https://www.prefero.tn/promos/" + store + "/catalogue-1?productId=" + id);
    }

    private final List<DealMatcher.Deal> deals = Arrays.asList(
        deal("1", "Lait Délice demi-écrémé 1L", null, 1.35, "aziza"),
        deal("2", "Lait DELICE entier 1L", null, 1.29, "magasin-generale"),
        deal("3", "Café moulu 250g", "Bondin", 8.9, "monoprix"),
        deal("4", "Écouteurs SHE3555", "PHILIPS", 14.99, "fnac"),
        deal("5", "Lait Délice offert", null, 0, "aziza")
    );

    @Test
    public void normalizesLikeTheApp() {
        assertEquals("lait delice demi ecreme 1l", DealMatcher.normalize("  Lait Délice demi-écrémé 1L! "));
    }

    @Test
    public void findsTheCheapestDealHoldingEveryWord() {
        assertEquals("2", DealMatcher.cheapest("LAIT délice", deals).id);
        assertEquals("3", DealMatcher.cheapest("cafe bondin", deals).id);
        assertEquals("4", DealMatcher.cheapest("ecouteurs philips", deals).id);
    }

    @Test
    public void ignoresShortWordsAndMisses() {
        assertNull(DealMatcher.cheapest("a", deals));
        assertNull(DealMatcher.cheapest("huile olive", deals));
    }

    @Test
    public void keepsTheListOrderAndEachDealOnce() {
        List<DealMatcher.Deal> best = DealMatcher.best(Arrays.asList("huile", "cafe", "lait delice", "lait entier"), deals);
        assertEquals(2, best.size());
        assertEquals("3", best.get(0).id);
        assertEquals("2", best.get(1).id);
    }

    @Test
    public void namesStores() {
        Map<String, String> names = new HashMap<>();
        names.put("magasin-generale", "MG");
        assertEquals("MG", DealMatcher.storeOf(deals.get(1).url, names));
        assertEquals("Yves Rocher", DealMatcher.storeOf("https://www.prefero.tn/promos/yves-rocher/x?productId=9", names));
        assertEquals("", DealMatcher.storeOf("https://example.com", names));
    }

    @Test
    public void namesTheShopOfDealsFromOtherSites() {
        Map<String, String> names = new HashMap<>();
        DealMatcher.Deal cpromo = new DealMatcher.Deal("cpromo-ab12", "Casque bluetooth P9", "", 20, 80, "https://cpromo.tn/voir/ab12/", "Bestphone");
        assertEquals("Bestphone", DealMatcher.storeOf(cpromo, names));
        names.put("magasin-generale", "MG");
        assertEquals("MG", DealMatcher.storeOf(deals.get(1), names));
    }
}
