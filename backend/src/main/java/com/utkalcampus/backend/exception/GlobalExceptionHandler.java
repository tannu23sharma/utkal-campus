package com.utkalcampus.backend.exception;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.sql.SQLException;
import java.util.Map;
import java.util.UUID;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    public record ErrorBody(String code, String message) {}

    private static final Map<String, String> CATALOG = Map.of(
            "AUTH_INVALID", "Couldn't sign you in. Please try again.",
            "AUTH_REQUIRED", "Please sign in to continue.",
            "ACCESS_DENIED", "You don't have access to this.",
            "NOT_FOUND", "This item isn't available anymore.",
            "VALIDATION_FAILED", "Please check your input and try again.",
            "CONFLICT", "This action couldn't be completed right now.",
            "RATE_LIMITED", "Too many attempts. Please wait a moment.",
            "UNKNOWN", "Something went wrong. Please try again."
    );

    private static ResponseEntity<ErrorBody> respond(HttpStatus status, String code) {
        return ResponseEntity.status(status).body(new ErrorBody(code, CATALOG.getOrDefault(code, CATALOG.get("UNKNOWN"))));
    }

    private static ResponseEntity<ErrorBody> respond(HttpStatus status, String code, String safeMessage) {
        return ResponseEntity.status(status).body(new ErrorBody(code, safeMessage));
    }

    private static boolean isSafePlainMessage(String msg) {
        if (msg == null || msg.isBlank() || msg.length() > 160) return false;
        String lower = msg.toLowerCase();
        return !lower.contains("sql")
                && !lower.contains("exception")
                && !lower.contains("constraint")
                && !lower.contains("relation ")
                && !lower.contains("table ")
                && !lower.contains("column ")
                && !lower.contains("jdbc")
                && !lower.contains("hibernate")
                && !lower.contains("stack");
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ErrorBody> handleResponseStatus(ResponseStatusException ex) {
        int code = ex.getStatusCode().value();
        HttpStatus status = HttpStatus.resolve(code);
        if (status == null) status = HttpStatus.INTERNAL_SERVER_ERROR;

        if (status == HttpStatus.UNAUTHORIZED) {
            return respond(status, "AUTH_REQUIRED");
        }
        if (status == HttpStatus.FORBIDDEN) {
            return respond(status, "ACCESS_DENIED");
        }
        if (status == HttpStatus.NOT_FOUND) {
            return respond(status, "NOT_FOUND");
        }
        if (status == HttpStatus.CONFLICT) {
            String reason = ex.getReason();
            if (reason != null && reason.toLowerCase().contains("username")) {
                return respond(status, "CONFLICT", "That username is already taken.");
            }
            return respond(status, "CONFLICT");
        }
        if (status == HttpStatus.TOO_MANY_REQUESTS) {
            return respond(status, "RATE_LIMITED");
        }
        if (status.is4xxClientError()) {
            String reason = ex.getReason();
            if (isSafePlainMessage(reason)) {
                return respond(status, "VALIDATION_FAILED", reason);
            }
            return respond(status, "VALIDATION_FAILED");
        }

        String cid = UUID.randomUUID().toString().substring(0, 8);
        log.error("[cid={}] Server error status={}", cid, code, ex);
        return respond(HttpStatus.INTERNAL_SERVER_ERROR, "UNKNOWN");
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ErrorBody> handleAuth(AuthenticationException ex) {
        return respond(HttpStatus.UNAUTHORIZED, "AUTH_INVALID");
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorBody> handleAccessDenied(AccessDeniedException ex) {
        return respond(HttpStatus.FORBIDDEN, "ACCESS_DENIED");
    }

    @ExceptionHandler({
            IllegalArgumentException.class,
            MethodArgumentNotValidException.class,
            HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class,
            MissingServletRequestPartException.class
    })
    public ResponseEntity<ErrorBody> handleValidation(Exception ex) {
        return respond(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED");
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorBody> handleMaxUpload(MaxUploadSizeExceededException ex) {
        return respond(HttpStatus.PAYLOAD_TOO_LARGE, "VALIDATION_FAILED", "File is too large. Please choose a smaller file.");
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorBody> handleNotFound(NoResourceFoundException ex) {
        return respond(HttpStatus.NOT_FOUND, "NOT_FOUND");
    }

    @ExceptionHandler({DataIntegrityViolationException.class, DataAccessException.class, SQLException.class})
    public ResponseEntity<ErrorBody> handleDataError(Exception ex) {
        String cid = UUID.randomUUID().toString().substring(0, 8);
        log.error("[cid={}] Database error", cid, ex);
        return respond(HttpStatus.CONFLICT, "CONFLICT");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorBody> handleGeneric(Exception ex) {
        String cid = UUID.randomUUID().toString().substring(0, 8);
        log.error("[cid={}] Unhandled backend exception", cid, ex);
        return respond(HttpStatus.INTERNAL_SERVER_ERROR, "UNKNOWN");
    }
}
