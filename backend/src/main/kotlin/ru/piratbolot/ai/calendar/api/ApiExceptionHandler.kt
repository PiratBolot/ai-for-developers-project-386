package ru.piratbolot.ai.calendar.api

import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.web.bind.MissingServletRequestParameterException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException
import org.springframework.web.servlet.resource.NoResourceFoundException

/**
 * Единый обработчик ошибок (ADR-0005): любой ответ с ошибкой уходит клиенту
 * одним конвертом { code, message, errors? } поверх application/json.
 */
@RestControllerAdvice
class ApiExceptionHandler {
    private val logger = LoggerFactory.getLogger(ApiExceptionHandler::class.java)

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

    /** Ресурс не найден — 404 по конверту (ADR-0005): неизвестный Тип встречи. */
    @ExceptionHandler(NotFoundException::class)
    fun handleNotFound(exception: NotFoundException): ResponseEntity<ApiErrorResponse> =
        ResponseEntity
            .status(HttpStatus.NOT_FOUND)
            .body(ApiErrorResponse(exception.code, exception.message ?: ""))

    /** Перевалидация Слота на POST — 422 по конверту (ADR-0004, ADR-0005). */
    @ExceptionHandler(SlotRevalidationException::class)
    fun handleSlotRevalidation(exception: SlotRevalidationException): ResponseEntity<ApiErrorResponse> =
        ResponseEntity
            .status(HttpStatus.UNPROCESSABLE_ENTITY)
            .body(ApiErrorResponse(exception.code, exception.message ?: ""))

    /** Конфликт занятости — 409 slot_conflict без errors[] (ADR-0006). */
    @ExceptionHandler(SlotConflictException::class)
    fun handleSlotConflict(exception: SlotConflictException): ResponseEntity<ApiErrorResponse> =
        ResponseEntity
            .status(HttpStatus.CONFLICT)
            .body(ApiErrorResponse("slot_conflict", exception.message ?: ""))

    /** Кривое значение параметра пути или запроса — ошибка данных 400 (ADR-0005). */
    @ExceptionHandler(MethodArgumentTypeMismatchException::class)
    fun handleTypeMismatch(exception: MethodArgumentTypeMismatchException): ResponseEntity<ApiErrorResponse> =
        ResponseEntity
            .badRequest()
            .body(
                ApiErrorResponse(
                    "validation_failed",
                    "Параметр «${exception.name}» указан неверно",
                    listOf(
                        ApiFieldError(
                            exception.name,
                            "invalid",
                            "Значение параметра не соответствует формату",
                        ),
                    ),
                ),
            )

    /** Отсутствующий обязательный параметр запроса — ошибка данных 400 (ADR-0005). */
    @ExceptionHandler(MissingServletRequestParameterException::class)
    fun handleMissingParameter(exception: MissingServletRequestParameterException): ResponseEntity<ApiErrorResponse> =
        ResponseEntity
            .badRequest()
            .body(
                ApiErrorResponse(
                    "validation_failed",
                    "Параметр «${exception.parameterName}» обязателен",
                    listOf(ApiFieldError(exception.parameterName, "missing", "Параметр обязателен")),
                ),
            )

    @ExceptionHandler(NoResourceFoundException::class)
    fun handleNoResource(): ResponseEntity<ApiErrorResponse> =
        ResponseEntity
            .status(HttpStatus.NOT_FOUND)
            .body(ApiErrorResponse("not_found", "Ресурс не найден"))

    @ExceptionHandler(Exception::class)
    fun handleUnexpected(exception: Exception): ResponseEntity<ApiErrorResponse> {
        logger.error("Неожиданная ошибка сервиса", exception)
        return ResponseEntity
            .internalServerError()
            .body(ApiErrorResponse("internal_error", "Внутренняя ошибка сервиса"))
    }
}
