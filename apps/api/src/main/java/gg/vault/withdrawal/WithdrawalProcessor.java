package gg.vault.withdrawal;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Drives withdrawals through their state machine. ShedLock keeps a single active processor across instances. */
@Slf4j
@Component
@RequiredArgsConstructor
public class WithdrawalProcessor {

    private final WithdrawalService service;

    @Scheduled(fixedDelay = 2_000, initialDelay = 5_000)
    @SchedulerLock(name = "withdrawal-processor", lockAtMostFor = "PT1M")
    public void tick() {
        for (UUID id : service.dueIds()) {
            try {
                service.advance(id);
            } catch (Exception e) {
                log.error("Withdrawal {} step failed: {}", id, e.getMessage(), e);
            }
        }
    }
}
