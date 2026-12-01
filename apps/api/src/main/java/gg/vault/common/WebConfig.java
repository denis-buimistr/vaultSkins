package gg.vault.common;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.util.List;
import lombok.RequiredArgsConstructor;
import net.javacrumbs.shedlock.core.LockProvider;
import net.javacrumbs.shedlock.provider.redis.spring.RedisLockProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.MethodParameter;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.PathMatchConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
@RequiredArgsConstructor
public class WebConfig implements WebMvcConfigurer {

    private final StringRedisTemplate redis;
    private final VaultProperties props;

    /** All REST controllers in gg.vault live under /api. */
    @Override
    public void configurePathMatch(PathMatchConfigurer configurer) {
        configurer.addPathPrefix("/api", c -> c.isAnnotationPresent(RestController.class) && c.getPackageName().startsWith("gg.vault"));
    }

    @Override
    public void addArgumentResolvers(List<HandlerMethodArgumentResolver> resolvers) {
        resolvers.add(new AuthUserResolver());
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        if (!props.disableRateLimit()) registry.addInterceptor(new RateLimitInterceptor(redis)).addPathPatterns("/api/**");
    }

    @Bean
    LockProvider lockProvider(RedisConnectionFactory factory) {
        return new RedisLockProvider(factory, "vault");
    }

    public static AuthUser currentUserOrNull() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getPrincipal() instanceof AuthUser u ? u : null;
    }

    public static String clientIp(HttpServletRequest req) {
        return req.getRemoteAddr();
    }

    /** Resolves controller parameters of type AuthUser from the security context. */
    static class AuthUserResolver implements HandlerMethodArgumentResolver {
        @Override
        public boolean supportsParameter(MethodParameter parameter) {
            return parameter.getParameterType().equals(AuthUser.class);
        }

        @Override
        public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer mav, NativeWebRequest req, WebDataBinderFactory binder) {
            AuthUser user = currentUserOrNull();
            if (user == null && !parameter.isOptional()) {
                throw new ApiException("UNAUTHORIZED", "Sign in required", HttpStatus.UNAUTHORIZED);
            }
            return user;
        }
    }

    @RequiredArgsConstructor
    static class RateLimitInterceptor implements HandlerInterceptor {
        private static final int DEFAULT_LIMIT = 240;
        private final StringRedisTemplate redis;

        @Override
        public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
            if (!(handler instanceof HandlerMethod hm)) return true;
            RateLimit rl = hm.getMethodAnnotation(RateLimit.class);
            if (rl == null) rl = hm.getBeanType().getAnnotation(RateLimit.class);
            int limit = rl != null ? rl.limit() : DEFAULT_LIMIT;
            int window = rl != null ? rl.windowSeconds() : 60;
            String bucketName = rl != null && !rl.key().isEmpty() ? rl.key() : hm.getBeanType().getSimpleName() + "." + hm.getMethod().getName();
            AuthUser user = currentUserOrNull();
            String who = user != null ? user.id().toString() : "ip:" + clientIp(req);
            long slot = System.currentTimeMillis() / 1000 / window;
            String key = "vault:rl:" + bucketName + ":" + who + ":" + slot;
            Long count = redis.opsForValue().increment(key);
            if (count != null && count == 1) redis.expire(key, Duration.ofSeconds(window + 1L));
            if (count != null && count > limit) {
                throw new ApiException("RATE_LIMITED", "Too many requests, slow down", HttpStatus.TOO_MANY_REQUESTS);
            }
            return true;
        }
    }
}
