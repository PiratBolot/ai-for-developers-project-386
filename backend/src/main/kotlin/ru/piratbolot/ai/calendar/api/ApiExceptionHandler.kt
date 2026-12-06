package ru.piratbolot.ai.calendar.api

import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.servlet.resource.NoResourceFoundException

/**
 * Единый обработчик ошибок (ADR-0005): любой ответ с ошибкой уходит клиенту
 * одним конвертом { code, message, errors? } поверх application/json.
 */
@RestControllerAdvice
class ApiExceptionHandler {
    @ExceptionHandler(InvalidRequestException::class)
    fun handleInvalidRequest(exception: InvalidRequestException): ResponseEntity<ApiErrorResponse> =
        ResponseEntity
            .badRequest()
            .body(
                ApiErrorResponse(
                    exception.code,
                    exception.message ?: "",
                    exception.errors.ifEmpty { null },
                ),
            )

    @ExceptionHandler(HttpMessageNotReadableException::class)
    fun handleUnreadableBody(): ResponseEntity<ApiErrorResponse> =
        ResponseEntity
            .badRequest()
            .body(ApiErrorResponse("malformed_json", "Тело запроса — некорректный JSON"))

    @ExceptionHandler(NoResourceFoundException::class)
    fun handleNoResource(): ResponseEntity<ApiErrorResponse> =
        ResponseEntity
            .status(HttpStatus.NOT_FOUND)
            .body(ApiErrorResponse("not_found", "Ресурс не найден"))

    @ExceptionHandler(Exception::class)
    fun handleUnexpected(): ResponseEntity<ApiErrorResponse> =
        ResponseEntity
            .internalServerError()
            .body(ApiErrorResponse("internal_error", "Внутренняя ошибка сервиса"))
}
