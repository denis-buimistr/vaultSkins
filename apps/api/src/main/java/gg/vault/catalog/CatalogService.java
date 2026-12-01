package gg.vault.catalog;

import gg.vault.catalog.CatalogDtos.CaseDetailDto;
import gg.vault.catalog.CatalogDtos.CaseItemDto;
import gg.vault.catalog.CatalogDtos.CaseSummaryDto;
import gg.vault.catalog.CatalogDtos.CaseVersionDto;
import gg.vault.catalog.CatalogDtos.ItemDto;
import gg.vault.catalog.CatalogDtos.OpenableCase;
import gg.vault.common.ApiException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CatalogService {

    private static final Duration LIST_CACHE_TTL = Duration.ofSeconds(30);

    private final ItemRepository items;
    private final GameCaseRepository cases;
    private final CaseVersionRepository versions;
    private final CaseVersionItemRepository versionItems;

    private volatile List<CaseSummaryDto> listCache;
    private volatile Instant listCachedAt = Instant.EPOCH;

    public record NewVersion(int priceCents, List<Entry> entries, String notes) {
        public record Entry(UUID itemId, int weight) {}
    }

    public record CaseMeta(String slug, String name, String description, String category, String imageUrl, String badge, Integer sortOrder, GameCase.Status status) {}

    // ───────────────────────── reads ─────────────────────────

    @Transactional(readOnly = true)
    public List<CaseSummaryDto> activeCases() {
        List<CaseSummaryDto> cached = listCache;
        if (cached != null && listCachedAt.plus(LIST_CACHE_TTL).isAfter(Instant.now())) return cached;
        List<CaseSummaryDto> fresh = summaries(cases.findByStatusOrderBySortOrderAscNameAsc(GameCase.Status.ACTIVE));
        listCache = fresh;
        listCachedAt = Instant.now();
        return fresh;
    }

    @Transactional(readOnly = true)
    public List<CaseSummaryDto> allCases() {
        return summaries(cases.findAllByOrderBySortOrderAscNameAsc());
    }

    private List<CaseSummaryDto> summaries(List<GameCase> list) {
        List<UUID> versionIds = list.stream().map(GameCase::getCurrentVersionId).filter(java.util.Objects::nonNull).toList();
        Map<UUID, CaseVersion> versionById = versions.findAllById(versionIds).stream().collect(Collectors.toMap(CaseVersion::getId, Function.identity()));
        Map<UUID, List<CaseVersionItem>> entriesByVersion = versionItems.findByCaseVersionIdIn(versionIds).stream()
                .collect(Collectors.groupingBy(CaseVersionItem::getCaseVersionId));
        Map<UUID, Item> itemById = itemsByIds(entriesByVersion.values().stream().flatMap(List::stream).map(CaseVersionItem::getItemId).collect(Collectors.toSet()));
        List<CaseSummaryDto> out = new ArrayList<>();
        for (GameCase c : list) {
            CaseVersion v = versionById.get(c.getCurrentVersionId());
            if (v == null) continue;
            List<CaseVersionItem> entries = entriesByVersion.getOrDefault(v.getId(), List.of());
            double rtp = Economy.rtp(weighted(entries, itemById), v.getPriceCents());
            int top = entries.stream().map(e -> itemById.get(e.getItemId())).filter(java.util.Objects::nonNull).mapToInt(Item::getPriceCents).max().orElse(0);
            out.add(new CaseSummaryDto(c.getId(), c.getSlug(), c.getName(), c.getCategory(), c.getImageUrl(), v.getPriceCents(), round4(rtp), entries.size(), c.getBadge(), c.getStatus().name(),
                    c.getTheme(), top));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public CaseDetailDto caseDetail(String slug, boolean includeInactive) {
        GameCase c = cases.findBySlug(slug).orElseThrow(() -> ApiException.notFound("Case"));
        if (!includeInactive && c.getStatus() != GameCase.Status.ACTIVE) throw ApiException.notFound("Case");
        return detail(c);
    }

    @Transactional(readOnly = true)
    public CaseDetailDto caseDetailById(UUID id) {
        return detail(cases.findById(id).orElseThrow(() -> ApiException.notFound("Case")));
    }

    private CaseDetailDto detail(GameCase c) {
        CaseVersion v = versions.findById(c.getCurrentVersionId()).orElseThrow(() -> ApiException.notFound("Case version"));
        List<CaseVersionItem> entries = versionItems.findByCaseVersionIdOrderByPositionAsc(v.getId());
        Map<UUID, Item> itemById = itemsByIds(entries.stream().map(CaseVersionItem::getItemId).toList());
        List<CaseItemDto> dtoItems = new ArrayList<>();
        long cursor = 0;
        for (CaseVersionItem e : entries) {
            Item item = itemById.get(e.getItemId());
            long from = cursor + 1;
            cursor += e.getWeight();
            dtoItems.add(new CaseItemDto(ItemDto.of(item), e.getWeight(), round4(100.0 * e.getWeight() / v.getTotalWeight()), from, cursor));
        }
        var w = weighted(entries, itemById);
        double ev = Economy.expectedValue(w);
        return new CaseDetailDto(c.getId(), c.getSlug(), c.getName(), c.getDescription(), c.getCategory(), c.getImageUrl(), c.getBadge(), c.getTheme(),
                v.getPriceCents(), round4(ev / v.getPriceCents()), v.getRtpAtPublish(), Math.round(ev * 100) / 100.0,
                v.getId(), v.getVersion(), v.getTotalWeight(), v.getPublishedAt(), dtoItems);
    }

    /** Loads the active version of a case for an opening. */
    @Transactional(readOnly = true)
    public OpenableCase openable(String slug) {
        GameCase c = cases.findBySlug(slug).orElseThrow(() -> ApiException.notFound("Case"));
        if (c.getStatus() != GameCase.Status.ACTIVE) throw new ApiException("CASE_UNAVAILABLE", "Case is not available", HttpStatus.CONFLICT);
        CaseVersion v = versions.findById(c.getCurrentVersionId()).orElseThrow();
        List<CaseVersionItem> entries = versionItems.findByCaseVersionIdOrderByPositionAsc(v.getId());
        Map<UUID, Item> itemById = itemsByIds(entries.stream().map(CaseVersionItem::getItemId).toList());
        List<Item> list = entries.stream().map(e -> itemById.get(e.getItemId())).toList();
        int[] weights = entries.stream().mapToInt(CaseVersionItem::getWeight).toArray();
        return new OpenableCase(c, v, list, weights);
    }

    @Transactional(readOnly = true)
    public Item item(UUID id) {
        return items.findById(id).orElseThrow(() -> ApiException.notFound("Item"));
    }

    @Transactional(readOnly = true)
    public Map<UUID, Item> itemsByIds(Collection<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        return items.findAllById(new HashSet<>(ids)).stream().collect(Collectors.toMap(Item::getId, Function.identity()));
    }

    @Transactional(readOnly = true)
    public List<ItemDto> searchItems(String q, int minCents, int maxCents, int limit) {
        String query = q == null ? "" : q.trim();
        return items.search(query, minCents, maxCents, Limit.of(Math.min(limit, 200))).stream().map(ItemDto::of).toList();
    }

    @Transactional(readOnly = true)
    public List<CaseVersionDto> versions(UUID caseId) {
        return versions.findByCaseIdOrderByVersionDesc(caseId).stream()
                .map(v -> new CaseVersionDto(v.getId(), v.getVersion(), v.getPriceCents(), v.getTotalWeight(), v.getRtpAtPublish(), v.getNotes(), v.getPublishedAt()))
                .toList();
    }

    // ───────────────────────── writes (admin / import) ─────────────────────────

    /** RTP preview for an unsaved version. */
    @Transactional(readOnly = true)
    public Map<String, Object> preview(NewVersion v) {
        Map<UUID, Item> itemById = itemsByIds(v.entries().stream().map(NewVersion.Entry::itemId).toList());
        List<Economy.Weighted> w = v.entries().stream().map(e -> new Economy.Weighted(e.weight(), require(itemById, e.itemId()).getPriceCents())).toList();
        double ev = Economy.expectedValue(w);
        return Map.of("expectedValueCents", Math.round(ev * 100) / 100.0, "rtp", v.priceCents() > 0 ? round4(ev / v.priceCents()) : 0,
                "suggestedPriceCents", w.isEmpty() ? 0 : Economy.priceForTargetRtp(w, 0.9));
    }

    @Transactional
    public CaseDetailDto createCase(CaseMeta meta, NewVersion version, UUID actor) {
        if (cases.findBySlug(meta.slug()).isPresent()) throw new ApiException("SLUG_TAKEN", "Slug already exists", HttpStatus.CONFLICT);
        validateSlug(meta.slug());
        GameCase c = new GameCase();
        applyMeta(c, meta);
        c.setStatus(meta.status() == null ? GameCase.Status.DRAFT : meta.status());
        cases.saveAndFlush(c);
        publishVersion(c.getId(), version, actor);
        return detail(cases.findById(c.getId()).orElseThrow());
    }

    @Transactional
    public CaseDetailDto updateMeta(UUID caseId, CaseMeta meta) {
        GameCase c = cases.findById(caseId).orElseThrow(() -> ApiException.notFound("Case"));
        if (meta.slug() != null && !meta.slug().equals(c.getSlug())) {
            validateSlug(meta.slug());
            if (cases.findBySlug(meta.slug()).isPresent()) throw new ApiException("SLUG_TAKEN", "Slug already exists", HttpStatus.CONFLICT);
        }
        applyMeta(c, meta);
        if (meta.status() != null) c.setStatus(meta.status());
        invalidate();
        return detail(c);
    }

    /** Publishes a new immutable version and makes it current. */
    @Transactional
    public CaseVersion publishVersion(UUID caseId, NewVersion nv, UUID actor) {
        GameCase c = cases.findForUpdate(caseId).orElseThrow(() -> ApiException.notFound("Case"));
        if (nv.entries() == null || nv.entries().size() < 2) throw new ApiException("INVALID_CASE", "A case needs at least 2 items");
        if (nv.entries().size() > 200) throw new ApiException("INVALID_CASE", "Too many items");
        if (nv.priceCents() <= 0) throw new ApiException("INVALID_CASE", "Price must be positive");
        Map<UUID, Item> itemById = itemsByIds(nv.entries().stream().map(NewVersion.Entry::itemId).toList());
        if (new HashSet<>(nv.entries().stream().map(NewVersion.Entry::itemId).toList()).size() != nv.entries().size()) {
            throw new ApiException("INVALID_CASE", "Duplicate items");
        }
        long total = 0;
        List<Economy.Weighted> w = new ArrayList<>();
        for (NewVersion.Entry e : nv.entries()) {
            if (e.weight() <= 0) throw new ApiException("INVALID_CASE", "Weights must be positive");
            total += e.weight();
            w.add(new Economy.Weighted(e.weight(), require(itemById, e.itemId()).getPriceCents()));
        }
        if (total > Integer.MAX_VALUE) throw new ApiException("INVALID_CASE", "Total weight too large");

        CaseVersion v = new CaseVersion();
        v.setCaseId(caseId);
        v.setVersion(versions.maxVersion(caseId) + 1);
        v.setPriceCents(nv.priceCents());
        v.setTotalWeight((int) total);
        v.setRtpAtPublish(round4(Economy.rtp(w, nv.priceCents())));
        v.setNotes(nv.notes());
        v.setCreatedBy(actor);
        versions.saveAndFlush(v);
        int pos = 0;
        List<CaseVersionItem> rows = new ArrayList<>();
        for (NewVersion.Entry e : nv.entries()) rows.add(new CaseVersionItem(v.getId(), e.itemId(), e.weight(), pos++));
        versionItems.saveAll(rows);
        c.setCurrentVersionId(v.getId());
        invalidate();
        return v;
    }

    @Transactional
    public Item upsertItem(Item incoming) {
        Item existing = items.findByMarketHashName(incoming.getMarketHashName()).orElse(null);
        if (existing != null) return existing;
        return items.save(incoming);
    }

    public void invalidate() {
        listCache = null;
    }

    private static void validateSlug(String slug) {
        if (slug == null || !slug.matches("[a-z0-9]+(-[a-z0-9]+)*") || slug.length() > 64) {
            throw new ApiException("INVALID_SLUG", "Slug must be lowercase letters, digits and dashes");
        }
    }

    private static void applyMeta(GameCase c, CaseMeta m) {
        if (m.slug() != null) c.setSlug(m.slug());
        if (m.name() != null) c.setName(m.name());
        if (m.description() != null) c.setDescription(m.description().isBlank() ? null : m.description());
        if (m.category() != null) c.setCategory(m.category());
        if (m.imageUrl() != null) c.setImageUrl(m.imageUrl());
        if (m.badge() != null) c.setBadge(m.badge().isBlank() ? null : m.badge());
        if (m.sortOrder() != null) c.setSortOrder(m.sortOrder());
    }

    private static Item require(Map<UUID, Item> map, UUID id) {
        Item i = map.get(id);
        if (i == null) throw new ApiException("INVALID_CASE", "Unknown item " + id);
        return i;
    }

    private static List<Economy.Weighted> weighted(List<CaseVersionItem> entries, Map<UUID, Item> itemById) {
        List<Economy.Weighted> out = new ArrayList<>(entries.size());
        for (CaseVersionItem e : entries) {
            Item i = itemById.get(e.getItemId());
            if (i != null) out.add(new Economy.Weighted(e.getWeight(), i.getPriceCents()));
        }
        return out;
    }

    static double round4(double v) {
        return Math.round(v * 10_000) / 10_000.0;
    }
}
