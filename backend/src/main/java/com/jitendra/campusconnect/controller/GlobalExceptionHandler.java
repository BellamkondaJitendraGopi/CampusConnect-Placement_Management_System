package com.jitendra.campusconnect.controller;

import com.jitendra.campusconnect.service.AuthException;
import jakarta.validation.ConstraintViolationException;
import java.util.Map;
import java.util.NoSuchElementException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger logger =
            LoggerFactory.getLogger(GlobalExceptionHandler.class);

    private ResponseEntity response(
            HttpStatus status, String message) {

        String safeMessage = (message == null || message.isBlank())
                ? "An error occurred."
                : message;

        return ResponseEntity.status(status)
                .body(Map.of("message", safeMessage));
    }

    @ExceptionHandler(AuthException.class)
    public ResponseEntity handleAuthException(
            AuthException ex) {

        return response(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity handleAuthenticationException(
            AuthenticationException ex) {

        return response(
                HttpStatus.UNAUTHORIZED,
                "Authentication failed. Please check your credentials and try again."
        );
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity handleAccessDenied(
            AccessDeniedException ex) {

        return response(
                HttpStatus.FORBIDDEN,
                "You do not have permission to perform this action."
        );
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity handleValidation(
            MethodArgumentNotValidException ex) {

        String message = ex.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(error -> error.getField() + ": " + error.getDefaultMessage())
                .findFirst()
                .orElse("Validation failed.");

        return response(HttpStatus.BAD_REQUEST, message);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity handleConstraintViolation(
            ConstraintViolationException ex) {

        String message = ex.getConstraintViolations()
                .stream()
                .map(violation -> violation.getMessage())
                .filter(msg -> msg != null && !msg.isBlank())
                .findFirst()
                .orElse("One or more request values are invalid.");

        return response(HttpStatus.BAD_REQUEST, message);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity handleInvalidRequestBody(
            HttpMessageNotReadableException ex) {

        return response(
                HttpStatus.BAD_REQUEST,
                "Invalid or malformed request body."
        );
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity handleTypeMismatch(
            MethodArgumentTypeMismatchException ex) {

        return response(
                HttpStatus.BAD_REQUEST,
                "Invalid parameter value for '" + ex.getName() + "'."
        );
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity handleMissingParameter(
            MissingServletRequestParameterException ex) {

        return response(
                HttpStatus.BAD_REQUEST,
                "Required parameter '" + ex.getParameterName() + "' is missing."
        );
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity handleMethodNotSupported(
            HttpRequestMethodNotSupportedException ex) {

        return response(
                HttpStatus.METHOD_NOT_ALLOWED,
                "HTTP method '" + ex.getMethod() + "' is not supported for this endpoint."
        );
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity handleMaxUploadSize(
            MaxUploadSizeExceededException ex) {

        return response(
                HttpStatus.PAYLOAD_TOO_LARGE,
                "Uploaded file exceeds the maximum allowed size."
        );
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity handleIllegalArgument(
            IllegalArgumentException ex) {

        String message = ex.getMessage();

        if (message == null || message.isBlank()) {
            message = "The provided request data is invalid.";
        }

        return response(HttpStatus.BAD_REQUEST, message);
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity handleIllegalState(
            IllegalStateException ex) {

        String message = ex.getMessage();

        if (message == null || message.isBlank()) {
            message = "The requested operation cannot be completed.";
        }

        return response(HttpStatus.CONFLICT, message);
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity handleNotFound(
            NoSuchElementException ex) {

        String message = ex.getMessage();

        if (message == null || message.isBlank()) {
            message = "The requested resource was not found.";
        }

        return response(HttpStatus.NOT_FOUND, message);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity handleDataIntegrityViolation(
            DataIntegrityViolationException ex) {

        logger.warn("Database constraint violation", ex);

        return response(
                HttpStatus.CONFLICT,
                "The operation conflicts with existing data."
        );
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity handleUnexpectedException(
            Exception ex) {

        logger.error("Unexpected application error", ex);

        return response(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "An unexpected server error occurred. Please try again later."
        );
    }
}