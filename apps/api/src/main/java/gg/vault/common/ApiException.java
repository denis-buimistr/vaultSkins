package gg.vault.common;

import java.util.Map;
import lombok.Getter;
import org.springframework.http.HttpStatus;

/** Business-rule error with a stable machine-readable code that the web app translates. */
@Getter
public class ApiException extends RuntimeException {

    private final String code;
    private final HttpStatus status;
    private final Map<String, Object> details;

    public ApiException(String code, String message, HttpStatus status, Map<String, Object> details) {
        super(message);
        this.code = code;
        this.status = status;
        this.details = details == null ? Map.of() : details;
    }

    public ApiException(String code, String message, HttpStatus status) {
        this(code, message, status, null);
    }

    public ApiException(String code, String message) {
        this(code, message, HttpStatus.BAD_REQUEST, null);
    }

    public static ApiException notFound(String what) {
        return new ApiException("NOT_FOUND", what + " not found", HttpStatus.NOT_FOUND);
    }

    public static ApiException insufficientFunds() {
        return new ApiException("INSUFFICIENT_FUNDS", "Insufficient balance", HttpStatus.PAYMENT_REQUIRED);
    }

    public static ApiException forbidden(String message) {
        return new ApiException("FORBIDDEN", message, HttpStatus.FORBIDDEN);
    }
}
