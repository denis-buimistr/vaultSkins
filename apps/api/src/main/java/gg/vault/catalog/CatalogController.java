package gg.vault.catalog;

import gg.vault.catalog.CatalogDtos.CaseDetailDto;
import gg.vault.catalog.CatalogDtos.CaseSummaryDto;
import gg.vault.catalog.CatalogDtos.ItemDto;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class CatalogController {

    private final CatalogService catalog;

    @GetMapping("/cases")
    public List<CaseSummaryDto> cases() {
        return catalog.activeCases();
    }

    @GetMapping("/cases/{slug}")
    public CaseDetailDto caseDetail(@PathVariable String slug) {
        return catalog.caseDetail(slug, false);
    }

    /** Upgrade targets & admin case builder. */
    @GetMapping("/items")
    public List<ItemDto> items(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int minCents,
            @RequestParam(defaultValue = "100000000") int maxCents,
            @RequestParam(defaultValue = "60") int limit) {
        return catalog.searchItems(q, minCents, maxCents, limit);
    }
}
