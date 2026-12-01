package gg.vault.catalog;

import gg.vault.common.VaultProperties;
import java.io.File;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * Imports data/catalog.json (built by tools/build-catalog.mjs) on first start.
 * Official cases use Valve's disclosed tier odds; custom cases use inverse-price weights.
 * Case prices are derived from market EV and the configured target RTP — no fake discounts.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CatalogImporter {

    private final CatalogService catalog;
    private final GameCaseRepository cases;
    private final ItemRepository items;
    private final VaultProperties props;
    private final JsonMapper json;
    private final TransactionTemplate tx;

    record Snapshot(List<SnapshotItem> items, List<SnapshotCase> cases) {}

    record SnapshotItem(String marketHashName, String name, String weapon, String skin, String wear, boolean statTrak, String rarity, String imageUrl, int priceCents) {}

    record SnapshotCase(String slug, String name, String kind, String category, String imageUrl, String firstSaleDate, String description, List<Entry> entries) {}

    record Entry(String marketHashName, String tier) {}

    @EventListener(ApplicationReadyEvent.class)
    public void importIfEmpty() {
        if (cases.count() > 0) return;
        File file = new File(props.catalog().snapshotPath());
        if (!file.exists()) {
            log.warn("Catalog snapshot not found at {} — skipping import", file.getAbsolutePath());
            return;
        }
        try {
            Snapshot snap = json.readValue(file, Snapshot.class);
            tx.executeWithoutResult(s -> importSnapshot(snap));
            log.info("Imported catalog: {} items, {} cases", snap.items().size(), snap.cases().size());
        } catch (Exception e) {
            log.error("Catalog import failed — the API keeps running with an empty catalog", e);
        }
    }

    void importSnapshot(Snapshot snap) {
        Map<String, Item> byName = new HashMap<>();
        List<Item> toSave = new ArrayList<>();
        for (SnapshotItem si : snap.items()) {
            Item i = new Item();
            i.setMarketHashName(si.marketHashName());
            i.setName(si.name());
            i.setWeapon(si.weapon());
            i.setSkin(si.skin());
            i.setWear(si.wear());
            i.setStatTrak(si.statTrak());
            i.setRarity(si.rarity());
            i.setImageUrl(si.imageUrl());
            i.setPriceCents(Math.max(1, si.priceCents()));
            toSave.add(i);
        }
        for (Item saved : items.saveAll(toSave)) byName.put(saved.getMarketHashName(), saved);
        items.flush();

        int sort = 0;
        LocalDate newCutoff = LocalDate.now().minusMonths(18);
        for (SnapshotCase sc : snap.cases()) {
            List<Item> caseItems = new ArrayList<>();
            List<String> tiers = new ArrayList<>();
            for (Entry e : sc.entries()) {
                Item i = byName.get(e.marketHashName());
                if (i != null) {
                    caseItems.add(i);
                    tiers.add(e.tier());
                }
            }
            if (caseItems.size() < 2) continue;
            boolean official = "official".equals(sc.kind());
            int[] weights = official ? officialWeights(caseItems, tiers) : customWeights(caseItems);

            // sort by price ascending → stable ticket ranges and readable odds tables
            List<Integer> order = new ArrayList<>();
            for (int k = 0; k < caseItems.size(); k++) order.add(k);
            order.sort((a, b) -> Integer.compare(caseItems.get(b).getPriceCents(), caseItems.get(a).getPriceCents()));
            List<CatalogService.NewVersion.Entry> entries = new ArrayList<>();
            List<Economy.Weighted> w = new ArrayList<>();
            for (int k : order) {
                entries.add(new CatalogService.NewVersion.Entry(caseItems.get(k).getId(), weights[k]));
                w.add(new Economy.Weighted(weights[k], caseItems.get(k).getPriceCents()));
            }
            double targetRtp = official ? props.catalog().officialCaseRtp() : props.catalog().customCaseRtp();
            int price = Economy.priceForTargetRtp(w, targetRtp);

            String badge = null;
            if (sc.firstSaleDate() != null && LocalDate.parse(sc.firstSaleDate().replace('/', '-'), java.time.format.DateTimeFormatter.ofPattern("yyyy-M-d")).isAfter(newCutoff)) badge = "NEW";
            if (!official && "premium".equals(sc.category())) badge = "HOT";

            GameCase gc = new GameCase();
            gc.setSlug(sc.slug());
            gc.setName(sc.name());
            gc.setDescription(sc.description());
            gc.setCategory(sc.category());
            gc.setImageUrl(sc.imageUrl());
            gc.setBadge(badge);
            gc.setStatus(GameCase.Status.ACTIVE);
            gc.setSortOrder(sort++);
            cases.saveAndFlush(gc);
            catalog.publishVersion(gc.getId(), new CatalogService.NewVersion(price, entries, "Imported from catalog snapshot"), null);
        }
    }

    /** Tier probability split equally among skins of the tier, then by wear share among present wears. */
    static int[] officialWeights(List<Item> list, List<String> tiers) {
        Map<String, Map<String, List<Integer>>> byTierSkin = new LinkedHashMap<>();
        for (int i = 0; i < list.size(); i++) {
            byTierSkin.computeIfAbsent(tiers.get(i), t -> new LinkedHashMap<>()).computeIfAbsent(list.get(i).getName(), n -> new ArrayList<>()).add(i);
        }
        double presentTierMass = byTierSkin.keySet().stream().mapToDouble(t -> Economy.VALVE_TIER_ODDS.getOrDefault(t, 0.001)).sum();
        double[] probs = new double[list.size()];
        byTierSkin.forEach((tier, skins) -> {
            double tierProb = Economy.VALVE_TIER_ODDS.getOrDefault(tier, 0.001) / presentTierMass;
            double perSkin = tierProb / skins.size();
            skins.values().forEach(idxs -> {
                double shareSum = idxs.stream().mapToDouble(ix -> wearShare(list.get(ix).getWear())).sum();
                for (int ix : idxs) probs[ix] = perSkin * wearShare(list.get(ix).getWear()) / shareSum;
            });
        });
        return Economy.probabilitiesToWeights(probs, Economy.WEIGHT_SCALE);
    }

    static int[] customWeights(List<Item> list) {
        long[] prices = list.stream().mapToLong(Item::getPriceCents).toArray();
        return Economy.inversePriceWeights(prices, 1.1);
    }

    private static double wearShare(String wear) {
        return wear == null ? 1.0 : Economy.WEAR_SHARE.getOrDefault(wear, 0.2);
    }
}
