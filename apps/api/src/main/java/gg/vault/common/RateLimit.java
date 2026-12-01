package gg.vault.common;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Fixed-window rate limit per user (or per IP for guests), enforced in Redis. */
@Target({ElementType.METHOD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
public @interface RateLimit {
    int limit();

    int windowSeconds() default 60;

    /** Optional bucket name to share limits across endpoints. */
    String key() default "";
}
