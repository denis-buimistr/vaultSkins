package gg.vault;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

/** Verifies module boundaries (no dependency cycles between top-level packages). */
class ModularityTest {

    @Test
    void modulesAreAcyclic() {
        ApplicationModules.of(VaultApiApplication.class).verify();
    }
}
