package gg.vault.common;

import java.io.Serializable;
import java.util.UUID;

/** Principal stored in the security context (and therefore in the Redis session). */
public record AuthUser(UUID id, String steamId, Role role) implements Serializable {

    public enum Role {
        USER,
        SUPPORT,
        ADMIN
    }

    public boolean isStaff() {
        return role == Role.ADMIN || role == Role.SUPPORT;
    }
}
