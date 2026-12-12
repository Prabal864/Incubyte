package com.eventbooking.web;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/**
 * Uniform error envelope: {@code {"error": {"code", "message", "details"?}}}.
 */
public record ErrorResponse(ErrorBody error) {

    public static ErrorResponse of(String code, String message) {
        return new ErrorResponse(new ErrorBody(code, message, null));
    }

    public static ErrorResponse of(String code, String message, List<FieldIssue> details) {
        return new ErrorResponse(new ErrorBody(code, message, details));
    }

    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    public record ErrorBody(String code, String message, List<FieldIssue> details) {}

    public record FieldIssue(String field, String message) {}
}
